//path: backend/src/modules/stages/application/stages.service.ts
import {
  Injectable,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { UserRole } from '@prisma/client';
import { PrismaService } from '../../../database/prisma.service';
import { TransactionContext } from '../../../database/transaction.context';
import { AuditService } from '../../audit/audit.service';
import { NotificationsService } from '../../notifications/notifications.service';
import { CaseAccessPolicy } from '../../cases/domain/сase-access.policy';
import {
  assertCaseStagesEditable,
  computeStageActivationPlan,
  resolveStageDatesOnStatusChange,
  validateStagesOrderInput,
} from '../domain/case-stage.domain';
import {
  CreateCaseStageDto,
  UpdateCaseStageDto,
  ReorderCaseStagesDto,
} from '../dto/stage.dto';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { CaseStageActivatedEvent, DOMAIN_EVENTS } from '../../../common/events';

@Injectable()
export class StagesService {
  private readonly accessPolicy: CaseAccessPolicy;

  constructor(
    private readonly prisma: PrismaService,
    private readonly txContext: TransactionContext,
    private readonly audit: AuditService,
    private readonly notifications: NotificationsService,
    private readonly eventEmitter: EventEmitter2,
  ) {
    this.accessPolicy = new CaseAccessPolicy(this.prisma);
  }

  /**
   * Чтение этапов дела (CLIENT подтверждённый, ведущий юрист, контора, ADMIN)
   */
  async findAllByCase(caseId: string, userId: string, role: UserRole) {
    await this.assertCanReadCase(caseId, userId, role);

    return this.prisma.caseStage.findMany({
      where: { caseId },
      orderBy: { order: 'asc' },
    });
  }

  /**
   * Создание нового этапа (FR-40, FR-42)
   */
  async createStage(
    caseId: string,
    userId: string,
    role: UserRole,
    dto: CreateCaseStageDto,
  ) {
    const existingCase = await this.accessPolicy.findOwnedCaseOrThrow(caseId, userId, role);
    assertCaseStagesEditable(existingCase.status);

    const existingStages = await this.prisma.caseStage.findMany({
      where: { caseId },
      orderBy: { order: 'asc' },
    });

    const targetOrder =
      dto.order !== undefined
        ? Math.min(Math.max(1, dto.order), existingStages.length + 1)
        : existingStages.length + 1;

    const now = new Date();

    return this.txContext.run(this.prisma, async () => {
      // Сдвигаем этапы, начиная с targetOrder, если вставляем в середину
      if (targetOrder <= existingStages.length) {
        await this.prisma.caseStage.updateMany({
          where: {
            caseId,
            order: { gte: targetOrder },
          },
          data: {
            order: { increment: 1 },
          },
        });
      }

      const created = await this.prisma.caseStage.create({
        data: {
          caseId,
          order: targetOrder,
          title: dto.title.trim(),
          clientNote: dto.clientNote ?? '',
          plannedEnd: dto.plannedEnd ? new Date(dto.plannedEnd) : null,
          status: 'PENDING',
        },
      });

      await this.prisma.case.update({
        where: { id: caseId },
        data: { lastUpdatedAt: now },
      });

      await this.audit.record({
        action: 'CASE_STAGE_CREATED',
        entityType: 'CASE_STAGE',
        entityId: created.id,
        caseId,
        after: {
          order: created.order,
          title: created.title,
          plannedEnd: created.plannedEnd,
        },
      });

      return created;
    });
  }

  /**
   * Обновление этапа: название, пояснение, плановый срок, статус (кроме прямого перевода в ACTIVE — для этого есть /activate)
   */
  async updateStage(
    caseId: string,
    stageId: string,
    userId: string,
    role: UserRole,
    dto: UpdateCaseStageDto,
  ) {
    const existingCase = await this.accessPolicy.findOwnedCaseOrThrow(caseId, userId, role);
    assertCaseStagesEditable(existingCase.status);

    const stage = await this.prisma.caseStage.findFirst({
      where: { id: stageId, caseId },
    });
    if (!stage) {
      throw new NotFoundException('Этап дела не найден');
    }

    if (dto.status === 'ACTIVE' && stage.status !== 'ACTIVE') {
      throw new BadRequestException(
        'Для активации этапа используйте POST /cases/:id/stages/:stageId/activate',
      );
    }

    const now = new Date();
    const nextStatus = dto.status ?? stage.status;
    const resolvedDates = resolveStageDatesOnStatusChange(stage, nextStatus, now);

    const noteChanged =
      dto.clientNote !== undefined && dto.clientNote !== stage.clientNote;

    const updatedStage = await this.txContext.run(this.prisma, async () => {
      const updated = await this.prisma.caseStage.update({
        where: { id: stageId },
        data: {
          title: dto.title !== undefined ? dto.title.trim() : undefined,
          clientNote: dto.clientNote !== undefined ? dto.clientNote : undefined,
          plannedEnd:
            dto.plannedEnd !== undefined
              ? dto.plannedEnd
                ? new Date(dto.plannedEnd)
                : null
              : undefined,
          status: nextStatus,
          actualStart: resolvedDates.actualStart,
          actualEnd: resolvedDates.actualEnd,
        },
      });

      await this.prisma.case.update({
        where: { id: caseId },
        data: { lastUpdatedAt: now },
      });

      await this.audit.record({
        action: 'CASE_STAGE_UPDATED',
        entityType: 'CASE_STAGE',
        entityId: stageId,
        caseId,
        before: {
          title: stage.title,
          status: stage.status,
          plannedEnd: stage.plannedEnd,
          clientNote: stage.clientNote,
        },
        after: {
          title: updated.title,
          status: updated.status,
          plannedEnd: updated.plannedEnd,
          clientNote: updated.clientNote,
        },
      });

      return updated;
    });

    // FR-44: при изменении пояснения текущего (ACTIVE) этапа отправляем email клиенту
    if (updatedStage.status === 'ACTIVE' && noteChanged) {
      await this.notifyClientOnStageChange(existingCase, updatedStage, 'STAGE_NOTE_UPDATED');
    }

    return updatedStage;
  }

  /**
   * Удаление этапа и нормализация порядка оставшихся этапов (FR-42)
   */
  async deleteStage(
    caseId: string,
    stageId: string,
    userId: string,
    role: UserRole,
  ) {
    const existingCase = await this.accessPolicy.findOwnedCaseOrThrow(caseId, userId, role);
    assertCaseStagesEditable(existingCase.status);

    const stage = await this.prisma.caseStage.findFirst({
      where: { id: stageId, caseId },
    });
    if (!stage) {
      throw new NotFoundException('Этап дела не найден');
    }

    const now = new Date();

    return this.txContext.run(this.prisma, async () => {
      await this.prisma.caseStage.delete({
        where: { id: stageId },
      });

      // Сдвигаем order у последующих этапов, чтобы нумерация оставалась 1..N без дыр
      await this.prisma.caseStage.updateMany({
        where: {
          caseId,
          order: { gt: stage.order },
        },
        data: {
          order: { decrement: 1 },
        },
      });

      await this.prisma.case.update({
        where: { id: caseId },
        data: { lastUpdatedAt: now },
      });

      await this.audit.record({
        action: 'CASE_STAGE_DELETED',
        entityType: 'CASE_STAGE',
        entityId: stageId,
        caseId,
        before: {
          order: stage.order,
          title: stage.title,
          status: stage.status,
        },
      });

      return { success: true };
    });
  }

  /**
   * Активация текущего этапа (FR-41, FR-44)
   */
  async activateStage(
    caseId: string,
    stageId: string,
    userId: string,
    role: UserRole,
  ) {
    const existingCase = await this.accessPolicy.findOwnedCaseOrThrow(caseId, userId, role);
    assertCaseStagesEditable(existingCase.status);

    const stages = await this.prisma.caseStage.findMany({
      where: { caseId },
      orderBy: { order: 'asc' },
    });

    const target = stages.find((s) => s.id === stageId);
    if (!target) {
      throw new NotFoundException('Этап дела не найден');
    }

    const now = new Date();
    const plan = computeStageActivationPlan(stages, stageId, now);

    const allStages = await this.txContext.run(this.prisma, async () => {
      for (const item of plan) {
        await this.prisma.caseStage.update({
          where: { id: item.id },
          data: {
            status: item.status,
            actualStart: item.actualStart,
            actualEnd: item.actualEnd,
          },
        });
      }

      await this.prisma.case.update({
        where: { id: caseId },
        data: { lastUpdatedAt: now },
      });

      await this.audit.record({
        action: 'CASE_STAGE_ACTIVATED',
        entityType: 'CASE_STAGE',
        entityId: stageId,
        caseId,
        before: {
          previousActiveStageId: stages.find((s) => s.status === 'ACTIVE')?.id ?? null,
        },
        after: {
          activeStageId: stageId,
          updatedStagesCount: plan.length,
        },
      });

      return this.prisma.caseStage.findMany({
        where: { caseId },
        orderBy: { order: 'asc' },
      });
    });

    const activatedStage = allStages.find((s) => s.id === stageId);
    if (activatedStage && target.status !== 'ACTIVE') {
      this.eventEmitter.emit(
        DOMAIN_EVENTS.CASE_STAGE_ACTIVATED,
        new CaseStageActivatedEvent({
          caseId: existingCase.id,
          caseNumber: existingCase.number,
          caseTitle: existingCase.title,
          stageId: activatedStage.id,
          stageOrder: activatedStage.order,
          stageTitle: activatedStage.title,
          clientNote: activatedStage.clientNote,
          clientId: existingCase.clientId,
          clientLinkStatus: existingCase.clientLinkStatus,
          lawyerId: existingCase.lawyerId,
          firmId: existingCase.firmId,
          actorId: userId,
          occurredAt: now,
        }),
      );

      await this.notifyClientOnStageChange(existingCase, activatedStage, 'STAGE_ACTIVATED');
    }

    return allStages;
  }

  /**
   * Переупорядочивание этапов дела: PUT /cases/:id/stages/order (FR-42)
   */
  async reorderStages(
    caseId: string,
    userId: string,
    role: UserRole,
    dto: ReorderCaseStagesDto,
  ) {
    const existingCase = await this.accessPolicy.findOwnedCaseOrThrow(caseId, userId, role);
    assertCaseStagesEditable(existingCase.status);

    const stages = await this.prisma.caseStage.findMany({
      where: { caseId },
      orderBy: { order: 'asc' },
      select: { id: true, order: true },
    });

    validateStagesOrderInput(
      stages.map((s) => s.id),
      dto.stageIds,
    );

    const now = new Date();

    return this.txContext.run(this.prisma, async () => {
      for (let i = 0; i < dto.stageIds.length; i++) {
        await this.prisma.caseStage.update({
          where: { id: dto.stageIds[i] },
          data: { order: i + 1 },
        });
      }

      await this.prisma.case.update({
        where: { id: caseId },
        data: { lastUpdatedAt: now },
      });

      await this.audit.record({
        action: 'CASE_STAGES_REORDERED',
        entityType: 'CASE',
        entityId: caseId,
        caseId,
        before: { order: stages.map((s) => s.id) },
        after: { order: dto.stageIds },
      });

      return this.prisma.caseStage.findMany({
        where: { caseId },
        orderBy: { order: 'asc' },
      });
    });
  }

  private async assertCanReadCase(caseId: string, userId: string, role: UserRole) {
    const found = await this.prisma.case.findFirst({
      where: { id: caseId, deletedAt: null },
    });

    if (!found) {
      throw new NotFoundException('Дело не найдено');
    }

    if (role === 'CLIENT') {
      if (found.clientId !== userId || found.clientLinkStatus !== 'CONFIRMED') {
        throw new NotFoundException('Дело не найдено');
      }
      return found;
    }

    if (role === 'FIRM') {
      const firm = await this.prisma.firm.findUnique({ where: { ownerUserId: userId } });
      if (!firm || found.firmId !== firm.id) {
        throw new NotFoundException('Дело не найдено');
      }
      return found;
    }

    if (role === 'PRIVATE_LAWYER' || role === 'FIRM_LAWYER') {
      if (found.lawyerId !== userId) {
        throw new NotFoundException('Дело не найдено');
      }
      return found;
    }

    return found; // ADMIN
  }

  private async notifyClientOnStageChange(
    caseRecord: { id: string; number: string; title: string; clientId: string | null; clientLinkStatus: string },
    stage: { title: string; clientNote: string },
    reason: 'STAGE_ACTIVATED' | 'STAGE_NOTE_UPDATED',
  ) {
    if (!caseRecord.clientId || caseRecord.clientLinkStatus !== 'CONFIRMED') {
      return;
    }

    const client = await this.prisma.user.findUnique({
      where: { id: caseRecord.clientId },
      select: { email: true, status: true },
    });

    if (!client || client.status !== 'ACTIVE') {
      return;
    }

    await this.notifications.sendStageUpdated(client.email, {
      caseNumber: caseRecord.number,
      caseTitle: caseRecord.title,
      stageTitle: stage.title,
      clientNote: stage.clientNote,
      reason,
    });
  }
}
