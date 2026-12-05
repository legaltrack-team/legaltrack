import { Injectable, OnModuleDestroy } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createTransport } from 'nodemailer';
import { PrismaService } from '../../database/prisma.service';
import {
  emailSubjects,
  optionalCategories,
  renderEmail,
  type EmailTemplate,
} from './email-templates';
import { NotificationsService } from './notifications.service';

@Injectable()
export class EmailDeliveryService implements OnModuleDestroy {
  private readonly transport;

  constructor(
    private readonly config: ConfigService,
    private readonly prisma: PrismaService,
    private readonly notifications: NotificationsService,
  ) {
    const port = Number(config.get('SMTP_PORT') || 1025);
    const user = config.get<string>('SMTP_USER');
    this.transport = createTransport({
      host: config.get<string>('SMTP_HOST') || '127.0.0.1',
      port,
      secure: port === 465,
      auth: user
        ? { user, pass: config.get<string>('SMTP_PASSWORD') || '' }
        : undefined,
      connectionTimeout: 10_000,
      greetingTimeout: 10_000,
      socketTimeout: 30_000,
    });
  }

  onModuleDestroy() {
    this.transport.close();
  }

  async deliver(id: string, lastAttempt: boolean) {
    const notification = await this.prisma.notification.findUnique({
      where: { id },
      include: {
        user: { select: { id: true, email: true, role: true, status: true } },
      },
    });
    if (!notification || notification.status !== 'PENDING') return;

    try {
      const expired =
        notification.expiresAt && notification.expiresAt <= new Date();
      if (expired || !notification.payload) return await this.skip(id);
      const template = notification.template as EmailTemplate;
      if (!Object.hasOwn(emailSubjects, template))
        throw new Error('Unknown notification template');
      const { email, data, clientCaseId } = this.notifications.open(
        notification.payload,
      );
      const user = notification.user;
      if (user && user.status !== 'ACTIVE') return await this.skip(id);
      if (
        clientCaseId &&
        (!user ||
          !(await this.prisma.case.findFirst({
            where: {
              id: clientCaseId,
              clientId: user.id,
              clientLinkStatus: 'CONFIRMED',
              deletedAt: null,
            },
            select: { id: true },
          })))
      )
        return await this.skip(id);

      if (
        user?.role === 'CLIENT' &&
        optionalCategories.some((category) => category === template)
      ) {
        const preference = await this.prisma.notificationPreference.findUnique({
          where: { userId_category: { userId: user.id, category: template } },
        });
        if (preference?.enabled === false) return await this.skip(id);
      }
      const to = user?.email ?? email;
      if (!to) return await this.skip(id);
      const mail = renderEmail(
        template,
        data ?? {},
        to,
        this.config.get('FRONTEND_URL') || 'http://localhost:5173',
      );
      await this.transport.sendMail({
        from:
          this.config.get<string>('SMTP_FROM') ||
          'LegalTrack <noreply@legaltrack.com>',
        to,
        messageId: `<${id}@legaltrack>`,
        ...mail,
      });
      await this.prisma.notification.update({
        where: { id },
        data: { status: 'SENT', sentAt: new Date(), payload: null },
      });
    } catch (error) {
      if (lastAttempt) {
        await this.prisma.notification.updateMany({
          where: { id, status: 'PENDING' },
          data: { status: 'FAILED' },
        });
      }
      const code =
        error instanceof Error &&
        'code' in error &&
        typeof error.code === 'string' &&
        /^[A-Z0-9_]{1,30}$/.test(error.code)
          ? ` (${error.code})`
          : '';
      throw new Error(`Email notification delivery failed${code}`);
    }
  }

  private skip(id: string) {
    return this.prisma.notification.update({
      where: { id },
      data: { status: 'SKIPPED', payload: null },
    });
  }
}
