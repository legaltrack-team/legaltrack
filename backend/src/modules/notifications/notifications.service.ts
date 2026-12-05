// path: backend/src/modules/notifications/notifications.service.ts
import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as nodemailer from 'nodemailer';

@Injectable()
export class NotificationsService {
  private transporter: nodemailer.Transporter;
  private readonly logger = new Logger(NotificationsService.name);

  constructor(private configService: ConfigService) {
    this.transporter = nodemailer.createTransport({
      host: this.configService.get<string>('SMTP_HOST') || '127.0.0.1',
      port: this.configService.get<number>('SMTP_PORT') || 1025,
      ignoreTLS: true, // Для локального Mailpit
    });
  }

  async sendEmailConfirmation(email: string, code: string) {
    const frontendUrl = this.configService.get<string>('FRONTEND_URL') || 'http://localhost:5173';
    const link = `${frontendUrl}/verify-email?email=${encodeURIComponent(email)}&code=${code}`;

    await this.sendMail({
      to: email,
      subject: 'Подтверждение Email - LegalTrack',
      html: `
        <h2>Добро пожаловать в LegalTrack!</h2>
        <p>Ваш код подтверждения: <b>${code}</b></p>
        <p>Или перейдите по ссылке: <a href="${link}">${link}</a></p>
      `,
    });
  }

  async sendPasswordReset(email: string, token: string) {
    const frontendUrl = this.configService.get<string>('FRONTEND_URL') || 'http://localhost:5173';
    const link = `${frontendUrl}/reset-password?token=${token}`;

    await this.sendMail({
      to: email,
      subject: 'Сброс пароля - LegalTrack',
      html: `
        <h2>Сброс пароля</h2>
        <p>Вы запросили сброс пароля. Перейдите по ссылке ниже, чтобы установить новый:</p>
        <p><a href="${link}">${link}</a></p>
        <p><small>Ссылка действительна 1 час.</small></p>
      `,
    });
  }

  async sendPasswordSetup(email: string, token: string) {
    const frontendUrl = this.configService.get<string>('FRONTEND_URL') || 'http://localhost:5173';
    const link = `${frontendUrl}/set-password?token=${token}`;

    await this.sendMail({
      to: email,
      subject: 'Установка пароля - LegalTrack',
      html: `
        <h2>Добро пожаловать в LegalTrack!</h2>
        <p>Для вас был создан аккаунт. Перейдите по ссылке для установки пароля:</p>
        <p><a href="${link}">${link}</a></p>
      `,
    });
  }

  async sendVerificationDecision(email: string, isApproved: boolean, reason?: string) {
    const status = isApproved ? 'одобрен' : 'отклонен';
    let html = `<h2>Статус профиля</h2><p>Ваш профиль в LegalTrack был <b>${status}</b>.</p>`;

    if (!isApproved && reason) {
      html += `<p>Причина: ${reason}</p>`;
    }

    await this.sendMail({
      to: email,
      subject: `Статус верификации профиля - LegalTrack`,
      html,
    });
  }

  async sendStageUpdated(
    email: string,
    params: {
      caseNumber: string;
      caseTitle: string;
      stageTitle: string;
      clientNote?: string | null;
      reason: 'STAGE_ACTIVATED' | 'STAGE_NOTE_UPDATED';
    },
  ) {
    const subject =
      params.reason === 'STAGE_ACTIVATED'
        ? `Новый текущий этап по делу ${params.caseNumber} - LegalTrack`
        : `Обновлено пояснение по этапу дела ${params.caseNumber} - LegalTrack`;

    const noteBlock = params.clientNote?.trim()
      ? `<p><b>Пояснение юриста:</b><br/>${params.clientNote.trim()}</p>`
      : '';

    await this.sendMail({
      to: email,
      subject,
      html: `
        <h2>Обновление по делу «${params.caseTitle}» (${params.caseNumber})</h2>
        <p>Текущий этап: <b>${params.stageTitle}</b></p>
        ${noteBlock}
      `,
    });
  }

  async sendDocumentPendingReview(email: string) {
    await this.sendMail({
      to: email,
      subject: 'Новый документ на рассмотрении — LegalTrack',
      text: 'Клиент загрузил документ. Откройте список документов дела в LegalTrack, чтобы принять решение.',
    });
  }

  private async sendMail(options: nodemailer.SendMailOptions) {
    try {
      const from = this.configService.get<string>('SMTP_FROM') || '"LegalTrack" <noreply@legaltrack.com>';
      await this.transporter.sendMail({ from, ...options });
      this.logger.log(`Письмо успешно отправлено на ${options.to} (Тема: ${options.subject})`);
    } catch (error) {
      this.logger.error(`Ошибка при отправке письма на ${options.to}`, error);
    }
  }
}
