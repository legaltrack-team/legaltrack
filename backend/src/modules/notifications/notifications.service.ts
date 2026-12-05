import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Prisma } from '@prisma/client';
import {
  createCipheriv,
  createDecipheriv,
  createHash,
  randomBytes,
} from 'node:crypto';
import { PrismaService } from '../../database/prisma.service';
import type { EmailData, EmailTemplate } from './email-templates';

export interface Delivery {
  template: EmailTemplate;
  userId?: string;
  email?: string;
  data?: EmailData;
  clientCaseId?: string;
  deduplicationKey?: string;
  expiresAt?: Date;
}

type Payload = Pick<Delivery, 'email' | 'data' | 'clientCaseId'>;

@Injectable()
export class NotificationsService {
  constructor(
    private readonly config: ConfigService,
    private readonly prisma: PrismaService,
  ) {}

  async enqueue(
    delivery: Delivery,
    tx: Prisma.TransactionClient = this.prisma,
  ) {
    const {
      template,
      userId,
      email,
      clientCaseId,
      data,
      deduplicationKey,
      expiresAt,
    } = delivery;
    const record = {
      template,
      userId,
      deduplicationKey,
      expiresAt,
      payload: this.seal({ email, data, clientCaseId }),
    };
    if (deduplicationKey) {
      await tx.notification.createMany({
        data: [record],
        skipDuplicates: true,
      });
    } else {
      await tx.notification.create({ data: record });
    }
  }

  sendEmailConfirmation(email: string, code: string, userId?: string) {
    return this.enqueue({
      template: 'EMAIL_CONFIRMATION',
      email,
      userId,
      data: { code },
      expiresAt: this.hourFromNow(),
    });
  }

  sendPasswordReset(email: string, token: string, userId?: string) {
    return this.enqueue({
      template: 'PASSWORD_RESET',
      email,
      userId,
      data: { token },
      expiresAt: this.hourFromNow(),
    });
  }

  sendPasswordSetup(email: string, token: string, userId?: string) {
    return this.enqueue({
      template: 'PASSWORD_SETUP',
      email,
      userId,
      data: { token },
      expiresAt: new Date(Date.now() + 72 * 60 * 60_000),
    });
  }

  sendVerificationDecision(
    email: string,
    isApproved: boolean,
    reason?: string,
    userId?: string,
    tx?: Prisma.TransactionClient,
  ) {
    const status = isApproved ? 'Профиль одобрен.' : 'Профиль отклонён.';
    const detail =
      !isApproved && reason ? `${status}\nПричина: ${reason}` : status;
    return this.enqueue(
      { template: 'VERIFICATION_DECIDED', email, userId, data: { detail } },
      tx,
    );
  }

  sendDocumentPendingReview(
    email: string,
    tx?: Prisma.TransactionClient,
    userId?: string,
  ) {
    return this.enqueue(
      { template: 'DOCUMENT_PENDING_REVIEW', email, userId },
      tx,
    );
  }

  open(payload: string): Payload {
    const [iv, tag, content] = payload.split('.');
    const decipher = createDecipheriv(
      'aes-256-gcm',
      this.key(),
      Buffer.from(iv, 'base64url'),
    );
    decipher.setAuthTag(Buffer.from(tag, 'base64url'));
    return JSON.parse(
      Buffer.concat([
        decipher.update(Buffer.from(content, 'base64url')),
        decipher.final(),
      ]).toString('utf8'),
    ) as Payload;
  }

  private seal(payload: Payload) {
    const iv = randomBytes(12);
    const cipher = createCipheriv('aes-256-gcm', this.key(), iv);
    const content = Buffer.concat([
      cipher.update(JSON.stringify(payload)),
      cipher.final(),
    ]);
    return [iv, cipher.getAuthTag(), content]
      .map((buffer) => buffer.toString('base64url'))
      .join('.');
  }

  private key() {
    const secret = this.config.getOrThrow<string>('JWT_SECRET');
    return createHash('sha256')
      .update('legaltrack-notification-payload\0')
      .update(secret)
      .digest();
  }

  private hourFromNow() {
    return new Date(Date.now() + 60 * 60_000);
  }
}
