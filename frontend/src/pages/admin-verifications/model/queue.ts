export type ApplicantKind = 'PRIVATE_LAWYER' | 'FIRM' | 'FIRM_LAWYER'
export type QueueStatus = 'PENDING' | 'APPROVED' | 'REJECTED' | 'SUSPENDED'

export interface VerificationRequest {
  id: string
  name: string
  kind: ApplicantKind
  document: string
  status: QueueStatus
  submittedAt: string
  unp?: string
  registryNumber?: string
  documentNumber?: string
  issuedBy?: string
  contact?: string
  reason?: string
}

const HOUR = 60 * 60 * 1000
const DAY = 24 * HOUR

export const kindLabel: Record<ApplicantKind, string> = {
  PRIVATE_LAWYER: 'Частный юрист',
  FIRM: 'Контора',
  FIRM_LAWYER: 'Работник конторы',
}

export const statusLabel: Record<QueueStatus, string> = {
  PENDING: 'На проверке',
  REJECTED: 'Отклонено',
  SUSPENDED: 'Приостановлено',
  APPROVED: 'Одобрено',
}

function plural(count: number, one: string, few: string, many: string): string {
  const mod10 = count % 10
  const mod100 = count % 100
  if (mod10 === 1 && mod100 !== 11) return one
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return few
  return many
}

export function waitLabel(submittedAt: string, now: number): string {
  const elapsed = Math.max(0, now - Date.parse(submittedAt))
  if (elapsed < HOUR) {
    const minutes = Math.max(1, Math.floor(elapsed / 60000))
    return `${minutes} ${plural(minutes, 'минута', 'минуты', 'минут')}`
  }
  if (elapsed < DAY) {
    const hours = Math.floor(elapsed / HOUR)
    return `${hours} ${plural(hours, 'час', 'часа', 'часов')}`
  }
  const days = Math.floor(elapsed / DAY)
  return `${days} ${plural(days, 'день', 'дня', 'дней')}`
}

export function isOverdue(submittedAt: string, now: number): boolean {
  return now - Date.parse(submittedAt) > 2 * DAY
}

export function filterQueue(
  items: readonly VerificationRequest[],
  kind: ApplicantKind | 'ALL',
  status: QueueStatus,
): VerificationRequest[] {
  return items.filter((item) => {
    const kindMatches = kind === 'ALL' || item.kind === kind
    return kindMatches && item.status === status
  })
}

export function submittedLabel(submittedAt: string): string {
  return new Date(submittedAt).toLocaleDateString('ru-RU')
}

export function sampleQueue(now = Date.now()): VerificationRequest[] {
    const at = (hours: number) => new Date(now - hours * HOUR).toISOString()
    return [
      {
        id: 'firm-1',
        name: '[Название конторы]',
        kind: 'FIRM',
        document: 'Лицензия на юридические услуги',
        status: 'PENDING',
        submittedAt: at(24),
        unp: '[000000000]',
        registryNumber: '[00000000000000]',
        documentNumber: '[00000/00]',
        issuedBy: 'Министерство юстиции',
        contact: '[ФИО] · [email]',
      },
      {
        id: 'lawyer-1',
        name: '[ФИО]',
        kind: 'PRIVATE_LAWYER',
        document: 'Адвокатская лицензия',
        status: 'PENDING',
        submittedAt: at(49),
        registryNumber: '[00000000000000]',
        documentNumber: '[00000]',
        issuedBy: 'Министерство юстиции',
        contact: '[ФИО] · [email]',
      },
      {
        id: 'member-1',
        name: '[ФИО]',
        kind: 'FIRM_LAWYER',
        document: 'Свидетельство об аттестации',
        status: 'PENDING',
        submittedAt: at(5),
        documentNumber: '[00000]',
        issuedBy: 'Министерство юстиции',
        contact: '[ФИО] · [email]',
      },
      {
        id: 'lawyer-2',
        name: '[ФИО]',
        kind: 'PRIVATE_LAWYER',
        document: 'Лицензия ИП + свидетельство',
        status: 'PENDING',
        submittedAt: at(3),
        registryNumber: '[00000000000000]',
        documentNumber: '[00000/00]',
        issuedBy: 'Министерство юстиции',
        contact: '[ФИО] · [email]',
      },
      {
        id: 'firm-2',
        name: '[Название конторы]',
        kind: 'FIRM',
        document: 'Лицензия на юридические услуги',
        status: 'REJECTED',
        submittedAt: at(30),
        unp: '[000000000]',
        registryNumber: '[00000000000000]',
        documentNumber: '[00000/00]',
        issuedBy: 'Министерство юстиции',
        contact: '[ФИО] · [email]',
      },
      {
        id: 'lawyer-3',
        name: '[ФИО]',
        kind: 'PRIVATE_LAWYER',
        document: 'Адвокатская лицензия',
        status: 'SUSPENDED',
        submittedAt: at(12),
        registryNumber: '[00000000000000]',
        documentNumber: '[00000]',
        issuedBy: 'Министерство юстиции',
        contact: '[ФИО] · [email]',
      },
    ]
  }