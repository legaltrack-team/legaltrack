import type { QueueStatus, VerificationRequest } from './queue'

export type Decision = 'approve' | 'reject' | 'suspend'

const nextStatus: Record<Decision, QueueStatus> = {
  approve: 'APPROVED',
  reject: 'REJECTED',
  suspend: 'SUSPENDED',
}

export function decisionError(decision: Decision, reason: string): string | null {
  if (decision !== 'approve' && reason.trim().length === 0) return 'Укажите причину'
  return null
}

export function applyDecision(
  item: VerificationRequest,
  decision: Decision,
  reason: string,
): VerificationRequest {
  if (decisionError(decision, reason)) return item
  return {
    ...item,
    status: nextStatus[decision],
    reason: decision === 'approve' ? undefined : reason.trim(),
  }
}