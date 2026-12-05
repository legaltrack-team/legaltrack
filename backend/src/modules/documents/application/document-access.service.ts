import {
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma, type UserRole } from '@prisma/client';
import { randomUUID } from 'node:crypto';
import { RequestContext } from '../../../common/context/request.context';
import { AuditService } from '../../audit/audit.service';

export const DOCUMENT_ROLES = [
  'CLIENT',
  'PRIVATE_LAWYER',
  'FIRM',
  'FIRM_LAWYER',
] as const;
export const DOCUMENT_REVIEWER_ROLES = [
  'PRIVATE_LAWYER',
  'FIRM',
  'FIRM_LAWYER',
] as const;
export type DocumentActor = { sub: string; role: UserRole };

@Injectable()
export class DocumentAccessService {
  constructor(
    private readonly audit: AuditService,
    private readonly request: RequestContext,
  ) {}

  caseScope(id: string, actor: DocumentActor): Prisma.CaseWhereInput {
    const scope = { id, deletedAt: null };
    switch (actor.role) {
      case 'CLIENT':
        return { ...scope, clientId: actor.sub, clientLinkStatus: 'CONFIRMED' };
      case 'FIRM':
        return { ...scope, firm: { ownerUserId: actor.sub } };
      case 'PRIVATE_LAWYER':
      case 'FIRM_LAWYER':
        return { ...scope, lawyerId: actor.sub };
      case 'ADMIN':
        return scope;
      default:
        throw new ForbiddenException(
          'Недостаточно прав для работы с документами',
        );
    }
  }

  async assertWritableCase(
    tx: Prisma.TransactionClient,
    id: string,
    actor: DocumentActor,
  ) {
    const record = await tx.case.findFirst({
      where: this.caseScope(id, actor),
      select: { status: true, lastUpdatedAt: true },
    });
    if (!record) throw new NotFoundException('Дело не найдено');
    if (record.status === 'COMPLETED' || record.status === 'CANCELLED') {
      throw new ConflictException(
        'Загрузка в завершённое или отменённое дело недоступна',
      );
    }
    return record;
  }

  async lockActor(tx: Prisma.TransactionClient, actor: DocumentActor) {
    await this.lockUser(tx, actor.sub);
    return this.requireActiveActor(tx, actor);
  }

  async requireActiveActor(tx: Prisma.TransactionClient, actor: DocumentActor) {
    const user = await tx.user.findUnique({
      where: { id: actor.sub, role: actor.role, status: 'ACTIVE' },
      select: { fullName: true },
    });
    if (!user)
      throw new ForbiddenException(
        'Недостаточно прав для работы с документами',
      );
    return user;
  }

  async lockUser(tx: Prisma.TransactionClient, userId: string) {
    await tx.$queryRaw`SELECT id FROM users WHERE id = ${userId}::uuid FOR NO KEY UPDATE`;
  }

  activeConsent(tx: Prisma.TransactionClient, userId: string) {
    return tx.userConsent.findFirst({
      where: { userId, type: 'SPECIAL_DATA', revokedAt: null },
      orderBy: [{ givenAt: 'desc' }, { id: 'desc' }],
    });
  }

  async requireConsent(tx: Prisma.TransactionClient, actor: DocumentActor) {
    if (actor.role !== 'CLIENT') return null;
    const consent = await this.activeConsent(tx, actor.sub);
    if (!consent)
      throw new ForbiddenException(
        'Нужно согласие на обработку специальных персональных данных',
      );
    return consent;
  }

  auditAction(
    tx: Prisma.TransactionClient,
    actor: DocumentActor,
    data: Parameters<AuditService['record']>[0],
  ) {
    return this.request.run(
      {
        ...this.request.current,
        requestId: this.request.current?.requestId ?? randomUUID(),
        actorId: actor.sub,
        actorType: 'USER',
      },
      () => this.audit.record(data, tx),
    );
  }
}
