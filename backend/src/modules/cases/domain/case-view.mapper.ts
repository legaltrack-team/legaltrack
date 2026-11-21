// path: backend/src/modules/cases/domain/case-view.mapper.ts
import { CaseStageStatus } from '@prisma/client';

export interface StageForProgress {
  id: string;
  order: number;
  status: CaseStageStatus;
}

export function buildStageProgress(stages: StageForProgress[]) {
  const total = stages.length;
  const activeIndex = stages.findIndex((s) => s.status === 'ACTIVE');
  const currentStep = activeIndex >= 0 ? activeIndex + 1 : 0;

  return {
    currentStageNumber: currentStep,
    totalStages: total,
    currentStageLabel: `${currentStep} из ${total}`,
  };
}

export function resolveCaseUpdatedAt(caseRecord: {
  lastUpdatedAt?: Date | null;
  openedAt: Date;
}): Date {
  return caseRecord.lastUpdatedAt ?? caseRecord.openedAt;
}

