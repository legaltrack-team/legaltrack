// path: backend/src/modules/cases/domain/case-status.machine.ts
import { ConflictException } from "@nestjs/common";
import { CaseStatus } from "@prisma/client";

const ALLOWED_TRANSITIONS: Record<CaseStatus, CaseStatus[]> = {
  DRAFT: ['AWAITING_ASSIGNMENT', 'IN_PROGRESS', 'CANCELLED'],
  AWAITING_ASSIGNMENT: ['IN_PROGRESS', 'CANCELLED'],
  IN_PROGRESS: ['WAITING', 'SUSPENDED', 'COMPLETED'],
  WAITING: ['IN_PROGRESS'],
  SUSPENDED: ['IN_PROGRESS'],
  COMPLETED: [],
  CANCELLED: [],
};

export function assertCaseStatusTransition(from: CaseStatus, to: CaseStatus): void {
  const allowed = ALLOWED_TRANSITIONS[from] ?? [];
  if (!allowed.includes(to)) {
    throw new ConflictException({
      code: 'INVALID_STATUS_TRANSITION',
      message: `Недопустимый переход статуса дела: ${from} → ${to}`,
    });
  }
}
