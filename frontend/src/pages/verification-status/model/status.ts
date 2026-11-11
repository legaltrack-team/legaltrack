import { verificationStatus } from '@/shared/i18n/ru/statuses'

export type VerificationState = keyof typeof verificationStatus

export interface StatusView {
  label: string
  tone: (typeof verificationStatus)[VerificationState]['tone']
  hint: string
  reason?: string
}

export function statusView(status: VerificationState, reason?: string): StatusView {
  const text = verificationStatus[status]
  return {
    label: text.label,
    tone: text.tone,
    hint: text.hint ?? '',
    reason: status === 'REJECTED' ? reason : undefined,
  }
}
