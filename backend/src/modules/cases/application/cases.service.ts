// path: backend/src/modules/cases/application/cases.service.ts
import {
  Injectable,
  ForbiddenException,
  NotFoundException,
  BadRequestException,
  ConflictException,
} from '@nestjs/common';
import { PrismaService } from '../../../database/prisma.service';
import { CaseStatus, UserRole } from '@prisma/client';
import { TransactionContext } from '../../../database/transaction.context';
import { AuditService } from '../../audit/audit.service';
import { generateCaseNumber } from '../../../common/utils/case-number.util';
import { CreateCaseDto, ChangeCaseStatusDto } from '../dto/case.dto';
import { assertCaseStatusTransition } from '../domain/case-status.machine';


@Injectable()
export class CasesService {
  constructor(
    private prisma: PrismaService,
    private audit: AuditService,
    private txContext: TransactionContext
  ) {}

  async createCase(userId: string, role: UserRole, dto: CreateCaseDto) {
    // 1. Проверка верефицированной роли: PRIVATE_LAWYER, FIRM
    let lawyerId: string | null = null;
    let firmId: string | null = null;

    if (role === 'PRIVATE_LAWYER') {
      const profile = await this.prisma.lawyerProfile.findUnique({ where: { userId } });
      if (!profile || profile.verificationStatus !== 'APPROVED') {
        throw new ForbiddenException('Создавать дела могут только верифицированные юристы');
      }
      lawyerId = userId;
    } else if (role === 'FIRM') {
      const firm = await this.prisma.firm.findUnique({ where: { ownerUserId: userId } });
      if (!firm || firm.verificationStatus !== 'APPROVED') {
        throw new ForbiddenException('Создавать дела могут только верифицированные конторы');
      }
      firmId = userId;
    } else {
      throw new ForbiddenException('Недостаточно прав для создания дела');
    }

    // 2. Проверка шаблона и его доступа (системный, одобренный общий или свой)
    const template = await this.prisma.processTemplate.findFirst({
      where: {
        id: dto.templateId,
        caseTypeId: dto.caseTypeId,
        OR: [
          { authorType: 'SYSTEM' },
          { status: 'APPROVED', isPublic: true },
          { authorId: userId }
        ],
      },
      include: { stages: { orderBy: { order: 'asc' } } },
    });

    if (!template) {
      throw new BadRequestException('Шаблон не найден, не соответствует типу дела или недоступен');
    }

    // 3. Создание дела, копирования этапов и аудит
    return this.txContext.run(this.prisma, async () => {
      const created = await this.prisma.case.create({
        data: {
          number: generateCaseNumber(),
          caseTypeId: dto.caseTypeId,
          templateId: dto.templateId,
          title: dto.title,
          status: 'DRAFT',
          lawyerId,
          firmId,
          stages: {
            create: template.stages.map((stage) => ({
              order: stage.order,
              title: stage.title,
              clientNote: stage.clientDescription,
              status: 'PENDING',
            })),
          },
        },
        include: {
          stages: { orderBy: { order: 'asc' } },
        },
      });

      await this.audit.record({
        action: 'CASE_CREATED',
        entityType: 'CASE',
        entityId: created.id,
        caseId: created.id,
        after: { number: created.number, title: created.title, status: created.status },
      });

      return created;
    });
  }

  async changeStatus(caseId: string, userId: string, role: UserRole, dto: ChangeCaseStatusDto) {
    const existing = await this.findOwnedCaseOrThrow(caseId, userId, role);

    assertCaseStatusTransition(existing.status, dto.status);

    const now = new Date();
    return this.txContext.run(this.prisma, async () => {
      const updated = await this.prisma.case.update({
        where: { id: caseId },
        data: {
          status: dto.status,
          lastUpdatedAt: now,
          completedAt: dto.status === 'COMPLETED' ? now : undefined,
          cancelledAt: dto.status === 'CANCELLED' ? now : undefined,
        },
      });

      await this.audit.record({
        action: 'CASE_STATUS_CHANGED',
        entityType: 'CASE',
        entityId: updated.id,
        caseId: updated.id,
        before: { status: existing.status },
        after: { status: updated.status },
      });

      return updated;
    });
  }

  async deleteDraft(caseId: string, userId: string, role: UserRole) {
    const existing = await this.findOwnedCaseOrThrow(caseId, userId, role);

    if (existing.status !== 'DRAFT') {
      throw new ConflictException('Удалить можно только дело в статусе DRAFT');
    }

    return this.txContext.run(this.prisma, async () => {
      await this.prisma.case.update({
        where: { id: caseId },
        data: { deletedAt: new Date() },
      });

      await this.audit.record({
        action: 'CASE_DELETED',
        entityType: 'CASE',
        entityId: caseId,
        caseId,
        before: { status: existing.status },
      });

      return { success: true };
    });
  }

  // Проверка владения: чужое дело → 404
  private async findOwnedCaseOrThrow(caseId: string, userId: string, role: UserRole) {
    const firm = role === 'FIRM'
      ? await this.prisma.firm.findUnique({ where: { ownerUserId: userId } })
      : null;

    const found = await this.prisma.case.findFirst({
      where: {
        id: caseId,
        deletedAt: null,
        ...(role === 'FIRM' ? { firmId: firm?.id } : { lawyerId: userId }),
      },
    });

    if (!found) {
      throw new NotFoundException('Дело не найдено');
    }

    return found;
  }
}
