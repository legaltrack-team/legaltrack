import { Injectable } from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter';
import { PrismaService } from '../../database/prisma.service';
import {
  CaseCompletedEvent,
  CaseStageActivatedEvent,
  CaseStatusChangedEvent,
  DOMAIN_EVENTS,
} from '../../common/events';
import { type Delivery, NotificationsService } from './notifications.service';

export const NOTIFICATION_REQUESTED = 'notification.email.requested';

const caseStatusLabels = {
  DRAFT: 'Черновик',
  AWAITING_ASSIGNMENT: 'Ожидает назначения юриста',
  IN_PROGRESS: 'В работе',
  WAITING: 'Ожидание',
  SUSPENDED: 'Приостановлено',
  COMPLETED: 'Завершено',
  CANCELLED: 'Отменено',
} as const;

@Injectable()
export class NotificationEvents {
  constructor(
    private readonly notifications: NotificationsService,
    private readonly prisma: PrismaService,
  ) {}

  @OnEvent(NOTIFICATION_REQUESTED)
  async requested(delivery: Delivery) {
    await this.notifications.enqueue(delivery);
  }

  @OnEvent(DOMAIN_EVENTS.CASE_STAGE_ACTIVATED)
  async stageActivated(event: CaseStageActivatedEvent) {
    await this.stage(event, 'CASE_STAGE_ACTIVATED');
  }

  @OnEvent(DOMAIN_EVENTS.CASE_STAGE_NOTE_UPDATED)
  async stageNoteUpdated(event: CaseStageActivatedEvent) {
    await this.stage(event, 'CASE_STAGE_NOTE_UPDATED');
  }

  @OnEvent(DOMAIN_EVENTS.CASE_STATUS_CHANGED)
  async caseStatusChanged({ payload }: CaseStatusChangedEvent) {
    if (payload.clientLinkStatus === 'CONFIRMED' && payload.clientId) {
      await this.notifications.enqueue({
        template: 'CASE_STATUS_CHANGED',
        userId: payload.clientId,
        clientCaseId: payload.caseId,
        data: {
          caseNumber: payload.caseNumber,
          detail: `Новый статус: ${caseStatusLabels[payload.newStatus]}`,
        },
      });
    }
    if (payload.newStatus === 'AWAITING_ASSIGNMENT' && payload.firmId) {
      const firm = await this.prisma.firm.findUnique({
        where: { id: payload.firmId },
        select: { ownerUserId: true },
      });
      if (firm) {
        await this.notifications.enqueue({
          template: 'CASE_AWAITING_ASSIGNMENT',
          userId: firm.ownerUserId,
          data: { caseNumber: payload.caseNumber },
        });
      }
    }
  }

  @OnEvent(DOMAIN_EVENTS.CASE_COMPLETED)
  async caseCompleted({ payload }: CaseCompletedEvent) {
    if (payload.clientLinkStatus !== 'CONFIRMED' || !payload.clientId) return;
    await this.notifications.enqueue({
      template: 'CASE_REVIEW_INVITATION',
      userId: payload.clientId,
      clientCaseId: payload.caseId,
      data: { caseNumber: payload.caseNumber },
    });
  }

  private async stage(
    { payload }: CaseStageActivatedEvent,
    template: 'CASE_STAGE_ACTIVATED' | 'CASE_STAGE_NOTE_UPDATED',
  ) {
    if (payload.clientLinkStatus !== 'CONFIRMED' || !payload.clientId) return;
    await this.notifications.enqueue({
      template,
      userId: payload.clientId,
      clientCaseId: payload.caseId,
      data: {
        caseNumber: payload.caseNumber,
        stageTitle: payload.stageTitle,
        clientNote: payload.clientNote,
        plannedEnd: payload.plannedEnd?.toISOString(),
      },
    });
  }
}
