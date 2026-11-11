export type VerificationState = 'PENDING' | 'APPROVED' | 'REJECTED' | 'SUSPENDED'

export function unavailableActions(
  status: VerificationState,
  role: 'PRIVATE_LAWYER' | 'FIRM' | 'FIRM_LAWYER',
): readonly string[] {
  if (status === 'APPROVED') return []
  if (role === 'FIRM_LAWYER') return ['Назначение на дело']
  return ['Создать дело', 'Привязать клиента', 'Карточка в каталоге']
}

export const blockedHint =
  'Эти действия откроются, когда статус станет «Лицензия проверена».'

export function demoVerificationStatus(
  role: string | null,
): { status: VerificationState; kind: 'PRIVATE_LAWYER' | 'FIRM' | 'FIRM_LAWYER' } | null {
  if (role === 'PRIVATE_LAWYER') return { status: 'PENDING', kind: role }
  if (role === 'FIRM') return { status: 'REJECTED', kind: role }
  if (role === 'FIRM_LAWYER') return { status: 'SUSPENDED', kind: role }
  return null
}
