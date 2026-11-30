import {
  BadRequestException,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { isIP } from 'node:net';
import { PrismaService } from '../../../database/prisma.service';
import {
  DocumentAccessService,
  type DocumentActor,
} from './document-access.service';

@Injectable()
export class SpecialDataConsentService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly access: DocumentAccessService,
  ) {}

  grant(
    actor: DocumentActor,
    accepted: unknown,
    ip: string | undefined,
    userAgent: string | undefined,
  ) {
    this.assertClient(actor);
    if (accepted !== true)
      throw new BadRequestException('Нужно явно подтвердить согласие');

    return this.prisma.$transaction(async (tx) => {
      await this.access.lockActor(tx, actor);
      const existing = await this.access.activeConsent(tx, actor.sub);
      if (existing) return this.metadata(existing);

      const consent = await tx.userConsent.create({
        data: {
          userId: actor.sub,
          type: 'SPECIAL_DATA',
          textVersion: '1.0',
          ip: ip && isIP(ip) ? ip : 'unknown',
          userAgent: userAgent || 'unknown',
        },
      });
      await this.access.auditAction(tx, actor, {
        action: 'SPECIAL_DATA_CONSENT_GRANTED',
        entityType: 'USER_CONSENT',
        entityId: consent.id,
      });
      return this.metadata(consent);
    });
  }

  async revoke(actor: DocumentActor) {
    this.assertClient(actor);
    await this.prisma.$transaction(async (tx) => {
      await this.access.lockActor(tx, actor);
      const active = await tx.userConsent.findMany({
        where: { userId: actor.sub, type: 'SPECIAL_DATA', revokedAt: null },
        select: { id: true },
      });
      if (!active.length) return;

      await tx.userConsent.updateMany({
        where: { id: { in: active.map(({ id }) => id) } },
        data: { revokedAt: new Date() },
      });
      for (const consent of active) {
        await this.access.auditAction(tx, actor, {
          action: 'SPECIAL_DATA_CONSENT_REVOKED',
          entityType: 'USER_CONSENT',
          entityId: consent.id,
        });
      }
    });
  }

  private assertClient(actor: DocumentActor) {
    if (actor.role !== 'CLIENT')
      throw new ForbiddenException('Согласие доступно только клиенту');
  }

  private metadata(consent: {
    id: string;
    textVersion: string;
    givenAt: Date;
  }) {
    const { id, textVersion, givenAt } = consent;
    return { id, type: 'SPECIAL_DATA', textVersion, givenAt };
  }
}
