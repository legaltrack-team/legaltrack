// path: backend/src/modules/cases/application/client-link-request.service.ts
import * as crypto from 'crypto';
import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ConflictException,
  HttpException,
  HttpStatus,
} from '@nestjs/common';
import { UserRole } from '@prisma/client';
import { PrismaService } from '../../../database/prisma.service';
import { TransactionContext } from '../../../database/transaction.context';
import { AuditService } from '../../audit/audit.service';
import { NotificationsService } from '../../notifications/notifications.service';
import { CreateClientLinkRequestDto } from '../dto/client-link.dto';
import { CaseAccessPolicy } from '../domain/сase-access.policy';

@Injectable()
export class ClientLinkRequestService {
  private readonly accessPolicy: CaseAccessPolicy;

  constructor(
    private readonly prisma: PrismaService,
    private readonly txContext: TransactionContext,
    private readonly audit: AuditService,
    private readonly notifications: NotificationsService,
  ) {
    this.accessPolicy = new CaseAccessPolicy(this.prisma);
  }

  async createLinkRequest(
    caseId: string,
    userId: string,
    role: UserRole,
    dto: CreateClientLinkRequestDto,
  ) {
    if (!dto.clientCode && !dto.email) {
      throw new BadRequestException('Укажите код клиента или email');
    }

    const caseRecord = await this.accessPolicy.findOwnedCaseOrThrow(caseId, userId, role);
    await this.accessPolicy.assertVerifiedCreator(userId, role);

    // Лимит: не более 5 запросов в сутки на одно дело (FR-32)
    const dayAgo = new Date(Date.now() - 24 * 60 * 60 * 1000);
    const requestsLast24h = await this.prisma.clientLinkRequest.count({
      where: {
        caseId,
        createdAt: { gte: dayAgo },
      },
    });

    if (requestsLast24h >= 5) {
      throw new HttpException(
        {
          code: 'DAILY_LINK_REQUEST_LIMIT_EXCEEDED',
          message: 'Превышен лимит: не более 5 запросов на привязку в сутки на одно дело',
        },
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }

    let targetClientId: string | null = null;
    let targetEmail: string | null = null;
    let tokenHash: string | null = null;

    if (dto.clientCode) {
      const client = await this.prisma.user.findUnique({
        where: { clientCode: dto.clientCode.trim() },
      });
      if (!client || client.role !== 'CLIENT' || client.status !== 'ACTIVE') {
        throw new NotFoundException('Клиент с таким кодом не найден');
      }
      targetClientId = client.id;
      targetEmail = client.email;
    } else if (dto.email) {
      const normalizedEmail = dto.email.trim().toLowerCase();
      const existingUser = await this.prisma.user.findUnique({
        where: { email: normalizedEmail },
      });

      if (existingUser) {
        if (existingUser.role !== 'CLIENT' || existingUser.status !== 'ACTIVE') {
          throw new BadRequestException('Указанный email не принадлежит активному клиенту');
        }
        targetClientId = existingUser.id;
        targetEmail = existingUser.email;
      } else {
        // Незарегистрированный email: приглашение с TTL 72 часа
        targetEmail = normalizedEmail;
        const rawToken = crypto.randomBytes(32).toString('hex');
        tokenHash = crypto.createHash('sha256').update(rawToken).digest('hex');
      }
    }

    const expiresAt = new Date(Date.now() + 72 * 60 * 60 * 1000);

    return this.txContext.run(this.prisma, async () => {
      const linkRequest = await this.prisma.clientLinkRequest.create({
        data: {
          caseId,
          clientId: targetClientId,
          email: targetEmail,
          tokenHash,
          status: 'PENDING',
          expiresAt,
          createdBy: userId,
        },
      });

      if (targetClientId && !caseRecord.clientId) {
        await this.prisma.case.update({
          where: { id: caseId },
          data: {
            clientId: targetClientId,
            clientLinkStatus: 'PENDING',
            lastUpdatedAt: new Date(),
          },
        });
      }

      await this.audit.record({
        action: 'CLIENT_LINK_REQUEST_CREATED',
        entityType: 'CLIENT_LINK_REQUEST',
        entityId: linkRequest.id,
        caseId,
        after: {
          clientId: targetClientId,
          email: targetEmail,
          expiresAt,
        },
      });

      await this.notifications.enqueue({
        template: 'CLIENT_LINK_REQUEST',
        userId: targetClientId ?? undefined,
        email: targetEmail ?? undefined,
        data: targetClientId ? { caseNumber: caseRecord.number } : {},
        expiresAt,
      });
      return linkRequest;
    });
  }

  async getMyLinkRequests(clientId: string, clientEmail?: string) {
    return this.prisma.clientLinkRequest.findMany({
      where: {
        status: 'PENDING',
        expiresAt: { gt: new Date() },
        OR: [
          { clientId },
          ...(clientEmail ? [{ email: clientEmail.toLowerCase() }] : []),
        ],
      },
      include: {
        case: {
          select: {
            id: true,
            number: true,
            title: true,
            status: true,
            caseType: true,
          },
        },
        creator: {
          select: {
            id: true,
            fullName: true,
            role: true,
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async acceptLinkRequest(requestId: string, clientId: string) {
    const reqRecord = await this.findClientLinkRequestOrThrow(requestId, clientId);

    if (reqRecord.status !== 'PENDING') {
      throw new ConflictException('Запрос уже обработан');
    }
    if (new Date() > reqRecord.expiresAt) {
      throw new BadRequestException('Срок действия запроса истёк');
    }

    const caseRecord = await this.prisma.case.findFirst({
      where: { id: reqRecord.caseId, deletedAt: null },
    });
    if (!caseRecord) {
      throw new NotFoundException('Дело не найдено');
    }

    const nextStatus =
      caseRecord.firmId && !caseRecord.lawyerId
        ? 'AWAITING_ASSIGNMENT'
        : 'IN_PROGRESS';

    const now = new Date();

    return this.txContext.run(this.prisma, async () => {
      const updatedRequest = await this.prisma.clientLinkRequest.update({
        where: { id: requestId },
        data: {
          status: 'ACCEPTED',
          clientId,
        },
      });

      await this.prisma.case.update({
        where: { id: caseRecord.id },
        data: {
          clientId,
          clientLinkStatus: 'CONFIRMED',
          status: caseRecord.status === 'DRAFT' ? nextStatus : caseRecord.status,
          lastUpdatedAt: now,
        },
      });

      await this.audit.record({
        action: 'CLIENT_LINK_ACCEPTED',
        entityType: 'CLIENT_LINK_REQUEST',
        entityId: requestId,
        caseId: caseRecord.id,
        after: { clientId, nextStatus },
      });

      await this.notifications.enqueue({
        template: 'CLIENT_LINK_ACCEPTED', userId: reqRecord.createdBy,
        data: { caseNumber: caseRecord.number },
      });
      if (caseRecord.status === 'DRAFT' && nextStatus === 'AWAITING_ASSIGNMENT' && caseRecord.firmId) {
        const firm = await this.prisma.firm.findUnique({ where: { id: caseRecord.firmId }, select: { ownerUserId: true } });
        if (firm) await this.notifications.enqueue({
          template: 'CASE_AWAITING_ASSIGNMENT', userId: firm.ownerUserId,
          data: { caseNumber: caseRecord.number },
        });
      }
      return updatedRequest;
    });
  }

  async declineLinkRequest(requestId: string, clientId: string) {
    const reqRecord = await this.findClientLinkRequestOrThrow(requestId, clientId);

    if (reqRecord.status !== 'PENDING') {
      throw new ConflictException('Запрос уже обработан');
    }

    const caseRecord = await this.prisma.case.findFirst({
      where: { id: reqRecord.caseId, deletedAt: null },
    });
    if (!caseRecord) {
      throw new NotFoundException('Дело не найдено');
    }

    const now = new Date();

    return this.txContext.run(this.prisma, async () => {
      const updatedRequest = await this.prisma.clientLinkRequest.update({
        where: { id: requestId },
        data: {
          status: 'DECLINED',
          clientId,
        },
      });

      await this.prisma.case.update({
        where: { id: caseRecord.id },
        data: {
          clientLinkStatus: 'DECLINED',
          status: 'CANCELLED',
          cancelledAt: now,
          lastUpdatedAt: now,
        },
      });

      await this.audit.record({
        action: 'CLIENT_LINK_DECLINED',
        entityType: 'CLIENT_LINK_REQUEST',
        entityId: requestId,
        caseId: caseRecord.id,
        after: { clientId, status: 'CANCELLED' },
      });

      await this.notifications.enqueue({
        template: 'CLIENT_LINK_DECLINED', userId: reqRecord.createdBy,
        data: { caseNumber: caseRecord.number },
      });
      return updatedRequest;
    });
  }

  private async findClientLinkRequestOrThrow(requestId: string, clientId: string) {
    const user = await this.prisma.user.findUnique({ where: { id: clientId } });
    const record = await this.prisma.clientLinkRequest.findFirst({
      where: {
        id: requestId,
        OR: [
          { clientId },
          ...(user?.email ? [{ email: user.email.toLowerCase() }] : []),
        ],
      },
    });

    if (!record) {
      throw new NotFoundException('Запрос на привязку не найден');
    }

    return record;
  }
}
