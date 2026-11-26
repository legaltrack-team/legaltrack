// path: backend/src/modules/cases/application/cases.service.ts
import {
  Injectable,
  ForbiddenException,
  NotFoundException,
  BadRequestException,
  ConflictException,
} from '@nestjs/common';
import { PrismaService } from '../../../database/prisma.service';
import { UserRole } from '@prisma/client';
import { TransactionContext } from '../../../database/transaction.context';
import { AuditService } from '../../audit/audit.service';
import { generateCaseNumber } from '../../../common/utils/case-number.util';
import { CreateCaseDto, ChangeCaseStatusDto } from '../dto/case.dto';
import { assertCaseStatusTransition } from '../domain/case-status.machine';
import { CaseAccessPolicy } from '../domain/сase-access.policy';
import { GetCasesQueryDto } from '../dto/case-query.dto';
import { buildStageProgress, resolveCaseUpdatedAt } from '../domain/case-view.mapper';
import { EventEmitter2 } from '@nestjs/event-emitter';
import {
  CaseCompletedEvent,
  CaseStatusChangedEvent,
  DOMAIN_EVENTS,
} from '../../../common/events';

@Injectable()
export class CasesService {
  private readonly accessPolicy: CaseAccessPolicy;
  constructor(
    private prisma: PrismaService,
    private audit: AuditService,
    private txContext: TransactionContext,
    private eventEmitter: EventEmitter2,
  ) { this.accessPolicy = new CaseAccessPolicy(this.prisma); }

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
      firmId = firm.id;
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
    const existing = await this.accessPolicy.findOwnedCaseOrThrow(caseId, userId, role);

    assertCaseStatusTransition(existing.status, dto.status);

    const now = new Date();
    const updated = await this.txContext.run(this.prisma, async () => {
      const record = await this.prisma.case.update({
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
        entityId: record.id,
        caseId: record.id,
        before: { status: existing.status },
        after: { status: record.status },
      });

      return record;
    });

    const basePayload = {
      caseId: updated.id,
      caseNumber: updated.number,
      caseTitle: updated.title,
      clientId: updated.clientId,
      clientLinkStatus: updated.clientLinkStatus,
      lawyerId: updated.lawyerId,
      firmId: updated.firmId,
      occurredAt: now,
    };

    this.eventEmitter.emit(
      DOMAIN_EVENTS.CASE_STATUS_CHANGED,
      new CaseStatusChangedEvent({
        ...basePayload,
        previousStatus: existing.status,
        newStatus: updated.status,
        actorId: userId,
        actorRole: role,
      }),
    );

    if (updated.status === 'COMPLETED') {
      this.eventEmitter.emit(
        DOMAIN_EVENTS.CASE_COMPLETED,
        new CaseCompletedEvent({
          ...basePayload,
          completedAt: updated.completedAt ?? now,
        }),
      );
    }

    return updated;
  }

  async deleteDraft(caseId: string, userId: string, role: UserRole) {
    const existing = await this.accessPolicy.findOwnedCaseOrThrow(caseId, userId, role);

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

  async findAll(userId: string, role: UserRole, query: GetCasesQueryDto) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const skip = (page - 1) * limit;

    const where: any = {
      deletedAt: null,
    };

    // 1. Область видимости по роли
    if (role === "CLIENT") {
      where.clientId = userId;
      where.clientLinkStatus = "CONFIRMED";

      if (query.scope === "archived") {
        where.status = { in: ['COMPLETED', 'CANCELLED'] };
      } else {
        where.status = query.status ?? { notIn: ['COMPLETED', 'CANCELLED'] };
      }
    } else if (role === "FIRM") {
      const firm = await this.prisma.firm.findUnique({ where: { ownerUserId: userId } });
      if (!firm) {
        return {
          items: [],
          meta: { page, limit, total: 0, totalPages: 0 },
        };
      }
      where.firmId = firm.id;

      if (query.unassigned) {
        where.lawyerId = null;
      } else if (query.lawyerId) {
        where.lawyerId = query.lawyerId;
      }

      // FR-36: scope=archived для конторы
      if (query.scope === "archived") {
        where.status = { in: ['COMPLETED', 'CANCELLED'] };
      } else if (query.scope === "active") {
        where.status = { notIn: ['COMPLETED', 'CANCELLED'] };
      }
    } else if (role === "PRIVATE_LAWYER" || role === "FIRM_LAWYER") {
      where.lawyerId = userId;

      // FR-36: scope=archived для юриста
      if (query.scope === "archived") {
        where.status = { in: ['COMPLETED', 'CANCELLED'] };
      } else if (query.scope === "active") {
        where.status = { notIn: ['COMPLETED', 'CANCELLED'] };
      }
    } else if (role === "ADMIN") {
      if (query.lawyerId) {
        where.lawyerId = query.lawyerId;
      }
    } else {
      throw new ForbiddenException('Недостаточно прав для просмотра списка дел');
    }

    // 2. Общие фильтры
    if (role !== 'CLIENT' && query.status) {
      where.status = query.status;
    }
    if (query.caseTypeId) {
      where.caseTypeId = query.caseTypeId;
    }
    if (role !== 'CLIENT' && query.clientId) {
      where.clientId = query.clientId;
    }

    // FR-36: staleOnly — без обновлений > 14 дней
    if (query.staleOnly) {
      const fourteenDaysAgo = new Date(Date.now() - 14 * 24 * 60 * 60 * 1000);
      where.lastUpdatedAt = { lt: fourteenDaysAgo };
    }

    // FR-36: поиск по номеру, названию и email клиента (для юриста/конторы)
    if (query.q?.trim()) {
      const search = query.q.trim();

      // Для ролей с доступом к делам (не клиент) ищем ещё по email клиента
      if (role !== 'CLIENT') {
        const clientUsers = await this.prisma.user.findMany({
          where: {
            role: 'CLIENT',
            OR: [
              { email: { contains: search, mode: 'insensitive' } },
              { fullName: { contains: search, mode: 'insensitive' } },
            ],
          },
          select: { id: true },
        });

        const matchingClientIds = clientUsers.map((u) => u.id);

        where.OR = [
          { number: { contains: search, mode: 'insensitive' } },
          { title: { contains: search, mode: 'insensitive' } },
          ...(matchingClientIds.length > 0
            ? [{ clientId: { in: matchingClientIds } }]
            : []),
        ];

        // Trigram-search для number и title, если contains недостаточно
        if (search.length >= 3) {
          try {
            const fuzzyRows = await this.prisma.$queryRaw<{ id: string }[]>`
              SELECT c.id
              FROM cases c
              WHERE c.deleted_at IS NULL
                AND (
                  similarity(c.number, ${search}) >= 0.3
                  OR similarity(c.title, ${search}) >= 0.3
                )
            `;
            const fuzzyIds = fuzzyRows.map((r) => r.id);
            if (fuzzyIds.length > 0) {
              where.OR.push({ id: { in: fuzzyIds } });
            }
          } catch {
            // trigram extension may not be available, fallback to ILIKE
          }
        }
      } else {
        where.OR = [
          { number: { contains: search, mode: 'insensitive' } },
          { title: { contains: search, mode: 'insensitive' } },
        ];
      }
    }

    const [total, rows] = await Promise.all([
      this.prisma.case.count({ where }),
      this.prisma.case.findMany({
        where,
        skip,
        take: limit,
        orderBy: { lastUpdatedAt: 'desc' },
        include: {
          caseType: {
            select: { id: true, code: true, title: true },
          },
          stages: {
            select: { id: true, order: true, status: true, title: true },
            orderBy: { order: 'asc' },
          },
        },
      }),
    ]);

    const items = rows.map((row) => {
      const progress = buildStageProgress(row.stages);
      const activeStage = row.stages.find((s) => s.status === 'ACTIVE') ?? null;

      return {
        id: row.id,
        number: row.number,
        title: row.title,
        status: row.status,
        clientLinkStatus: row.clientLinkStatus,
        caseType: row.caseType,
        clientId: row.clientId,
        lawyerId: row.lawyerId,
        firmId: row.firmId,
        openedAt: row.openedAt,
        updatedAt: resolveCaseUpdatedAt(row),
        completedAt: row.completedAt,
        cancelledAt: row.cancelledAt,
        ...progress,
        activeStage,
      };
    });

    return {
      items,
      meta: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  async findOne( caseId: string, userId: string, role: UserRole) {
    const found = await this.prisma.case.findFirst({
      where: { id: caseId, deletedAt: null },
      include: {
        caseType: {
          select: { id: true, code: true, title: true },
        },
        stages: {
          orderBy: { order: 'asc' },
        },
      },
    });

    if (!found) {
      throw new NotFoundException('Дело не найдено');
    }

    // Проверка прав и владения: чужое дело или неподтверждённое для клиента → 404
    if (role === 'CLIENT') {
      if (found.clientId !== userId || found.clientLinkStatus !== 'CONFIRMED') {
        throw new NotFoundException('Дело не найдено');
      }
    } else if (role === 'FIRM') {
      const firm = await this.prisma.firm.findUnique({ where: { ownerUserId: userId } });
      if (!firm || found.firmId !== firm.id) {
        throw new NotFoundException('Дело не найдено');
      }
    } else if (role === 'PRIVATE_LAWYER' || role === 'FIRM_LAWYER') {
      if (found.lawyerId !== userId) {
        throw new NotFoundException('Дело не найдено');
      }
    }

    const progress = buildStageProgress(found.stages);
    const activeStage = found.stages.find((s) => s.status === 'ACTIVE') ?? null;

    return {
      id: found.id,
      number: found.number,
      title: found.title,
      status: found.status,
      clientLinkStatus: found.clientLinkStatus,
      caseType: found.caseType,
      templateId: found.templateId,
      clientId: found.clientId,
      lawyerId: found.lawyerId,
      firmId: found.firmId,
      openedAt: found.openedAt,
      updatedAt: resolveCaseUpdatedAt(found),
      completedAt: found.completedAt,
      cancelledAt: found.cancelledAt,
      ...progress,
      activeStage,
      stages: found.stages,
    };
  }
}
