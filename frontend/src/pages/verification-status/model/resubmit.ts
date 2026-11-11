import type { VerificationState } from './status'

export interface DocumentDraft {
  documentType: string
  documentNumber: string
  registryNumber: string
  issuedBy: string
  issuedAt: string
  consultation: string
  hasScan: boolean
}

export function canResubmit(status: VerificationState): boolean {
  return status === 'REJECTED'
}

export function resubmitErrors(draft: DocumentDraft): Record<string, string> {
  const errors: Record<string, string> = {}
  const needsRegistry =
    draft.documentType === 'advocate' || draft.documentType === 'legal-services'

  if (!draft.documentType) errors.documentType = 'Выберите тип документа'
  if (!draft.documentNumber.trim()) errors.documentNumber = 'Укажите номер документа'
  if (needsRegistry && !/^\d{14}$/.test(draft.registryNumber.trim())) {
    errors.registryNumber = 'Номер в ЕРЛ — 14 цифр'
  }
  if (draft.documentType === 'advocate' && !draft.consultation.trim()) {
    errors.consultation = 'Укажите юридическую консультацию'
  }
  if (!draft.issuedBy.trim()) errors.issuedBy = 'Укажите, кем выдан документ'
  if (!draft.issuedAt.trim()) errors.issuedAt = 'Укажите дату выдачи'
  if (!draft.hasScan) errors.scan = 'Загрузите скан документа'

  return errors
}