// path: backend/src/common/events/case.events.ts
import { CaseStatus, UserRole } from '@prisma/client';

export const DOMAIN_EVENTS = {
  CASE_STATUS_CHANGED: 'case.status.changed',
  CASE_COMPLETED: 'case.completed',
  CASE_STAGE_ACTIVATED: 'case.stage.activated',
  CASE_STAGE_NOTE_UPDATED: 'case.stage.note-updated',
} as const;

export class CaseStatusChangedEvent {
  constructor(
    public readonly payload: {
      caseId: string;
      caseNumber: string;
      caseTitle: string;
      previousStatus: CaseStatus;
      newStatus: CaseStatus;
      clientId: string | null;
      clientLinkStatus: string;
      lawyerId: string | null;
      firmId: string | null;
      actorId: string;
      actorRole: UserRole;
      occurredAt: Date;
    },
  ) {}
}

export class CaseCompletedEvent {
  constructor(
    public readonly payload: {
      caseId: string;
      caseNumber: string;
      caseTitle: string;
      clientId: string | null;
      clientLinkStatus: string;
      lawyerId: string | null;
      firmId: string | null;
      completedAt: Date;
      occurredAt: Date;
    },
  ) {}
}

export class CaseStageActivatedEvent {
  constructor(
    public readonly payload: {
      caseId: string;
      caseNumber: string;
      caseTitle: string;
      stageId: string;
      stageOrder: number;
      stageTitle: string;
      clientNote: string;
      plannedEnd: Date | null;
      clientId: string | null;
      clientLinkStatus: string;
      lawyerId: string | null;
      firmId: string | null;
      actorId: string;
      occurredAt: Date;
    },
  ) {}
}
