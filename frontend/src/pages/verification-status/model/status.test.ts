import { describe, expect, it } from 'vitest'

import { statusView } from './status'

describe('statusView', () => {
  it('показывает четыре состояния из макета', () => {
    expect(statusView('PENDING')).toMatchObject({
      label: 'На проверке',
      tone: 'warning',
      hint: 'До 2 рабочих дней, в каталоге не виден',
    })
    expect(statusView('APPROVED')).toMatchObject({
      label: 'Лицензия проверена',
      tone: 'primary',
    })
    expect(statusView('REJECTED', 'Лицензия в ЕРЛ прекращена')).toMatchObject({
      label: 'Отклонено',
      tone: 'danger',
      reason: 'Лицензия в ЕРЛ прекращена',
    })
    expect(statusView('SUSPENDED')).toMatchObject({
      label: 'Приостановлено',
      tone: 'muted',
    })
  })

  it('не показывает причину, если заявка не отклонена', () => {
    expect(statusView('PENDING', 'лишняя причина').reason).toBeUndefined()
  })
})
