import { BadRequestException, ConflictException } from '@nestjs/common';
import { CaseStageStatus, CaseStatus } from '@prisma/client';

export interface StageStateSnapshot {
  id: string;
  order: number;
  status: CaseStageStatus;
  actualStart: Date | null;
  actualEnd: Date | null;
}

export function assertCaseStagesEditable(caseStatus: CaseStatus): void {
  if (caseStatus === 'COMPLETED' || caseStatus === 'CANCELLED') {
    throw new ConflictException({
      code: 'CASE_FINALIZED',
      message: `Нельзя изменять этапы дела в финальном статусе ${caseStatus}`,
    });
  }
}

/**
 * Рассчитывает автоматические фактические даты при переходе статуса этапа (FR-40).
 */
export function resolveStageDatesOnStatusChange(
  current: Pick<StageStateSnapshot, 'status' | 'actualStart' | 'actualEnd'>,
  nextStatus: CaseStageStatus,
  now: Date,
): { actualStart: Date | null; actualEnd: Date | null } {
  if (current.status === nextStatus) {
    return {
      actualStart: current.actualStart,
      actualEnd: current.actualEnd,
    };
  }

  if (nextStatus === 'ACTIVE') {
    return {
      actualStart: current.actualStart ?? now,
      actualEnd: null,
    };
  }

  if (nextStatus === 'DONE') {
    return {
      actualStart: current.actualStart ?? now,
      actualEnd: current.actualEnd ?? now,
    };
  }

  if (nextStatus === 'SKIPPED') {
    return {
      actualStart: current.actualStart,
      actualEnd: current.actualEnd ?? now,
    };
  }

  // Возврат в PENDING
  return {
    actualStart: null,
    actualEnd: null,
  };
}

/**
 * Правило FR-41:
 * Выбранный этап -> ACTIVE.
 * Все предыдущие (order < target.order) -> DONE, если не SKIPPED.
 * Все последующие (order > target.order) -> PENDING, если были ACTIVE (и сбрасываем фактические даты).
 * Одновременно активен только один этап.
 */
export function computeStageActivationPlan(
  stages: StageStateSnapshot[],
  targetStageId: string,
  now: Date,
): Array<{
  id: string;
  status: CaseStageStatus;
  actualStart: Date | null;
  actualEnd: Date | null;
}> {
  const sorted = [...stages].sort((a, b) => a.order - b.order);
  const target = sorted.find((s) => s.id === targetStageId);

  if (!target) {
    throw new BadRequestException('Целевой этап не найден в деле');
  }

  if (target.status === 'SKIPPED') {
    throw new ConflictException({
      code: 'STAGE_IS_SKIPPED',
      message: 'Нельзя активировать пропущенный этап (SKIPPED). Сначала верните его в PENDING.',
    });
  }

  const updates: Array<{
    id: string;
    status: CaseStageStatus;
    actualStart: Date | null;
    actualEnd: Date | null;
  }> = [];

  for (const stage of sorted) {
    let nextStatus: CaseStageStatus = stage.status;

    if (stage.id === target.id) {
      nextStatus = 'ACTIVE';
    } else if (stage.order < target.order) {
      if (stage.status !== 'SKIPPED') {
        nextStatus = 'DONE';
      }
    } else {
      // Этапы после выбранного не могут оставаться ACTIVE
      if (stage.status === 'ACTIVE') {
        nextStatus = 'PENDING';
      }
    }

    const dates = resolveStageDatesOnStatusChange(stage, nextStatus, now);

    const isChanged =
      nextStatus !== stage.status ||
      dates.actualStart?.getTime() !== stage.actualStart?.getTime() ||
      dates.actualEnd?.getTime() !== stage.actualEnd?.getTime();

    if (isChanged) {
      updates.push({
        id: stage.id,
        status: nextStatus,
        actualStart: dates.actualStart,
        actualEnd: dates.actualEnd,
      });
    }
  }

  return updates;
}

/**
 * Валидация нового порядка этапов: должны быть переданы ровно все ID этапов дела без дублей.
 */
export function validateStagesOrderInput(
  existingStageIds: string[],
  orderedStageIds: string[],
): void {
  if (existingStageIds.length !== orderedStageIds.length) {
    throw new BadRequestException(
      'Список stageIds должен содержать все этапы дела без пропусков',
    );
  }

  const uniqueIncoming = new Set(orderedStageIds);
  if (uniqueIncoming.size !== orderedStageIds.length) {
    throw new BadRequestException('В списке stageIds есть дублирующиеся идентификаторы');
  }

  const existingSet = new Set(existingStageIds);
  for (const id of orderedStageIds) {
    if (!existingSet.has(id)) {
      throw new BadRequestException(`Этап ${id} не принадлежит данному делу`);
    }
  }
}
