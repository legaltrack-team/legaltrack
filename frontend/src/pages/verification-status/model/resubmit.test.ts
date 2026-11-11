import { describe, expect, it } from 'vitest'

import { canResubmit, resubmitErrors } from './resubmit'

const ready = {
  documentType: 'legal-services',
  documentNumber: '00000/00',
  registryNumber: '12345678901234',
  issuedBy: 'Министерство юстиции',
  issuedAt: '01.01.2024',
  consultation: '',
  hasScan: true,
}

describe('resubmit', () => {
  it('разрешает повторную отправку только после отказа', () => {
    expect(canResubmit('REJECTED')).toBe(true)
    expect(canResubmit('PENDING')).toBe(false)
    expect(canResubmit('APPROVED')).toBe(false)
    expect(canResubmit('SUSPENDED')).toBe(false)
  })

  it('принимает заполненный документ лицензии', () => {
    expect(resubmitErrors(ready)).toEqual({})
  })

  it('требует 14 цифр номера в ЕРЛ и новый скан', () => {
    expect(
      resubmitErrors({ ...ready, registryNumber: '123', hasScan: false }),
    ).toMatchObject({
      registryNumber: 'Номер в ЕРЛ — 14 цифр',
      scan: 'Загрузите скан документа',
    })
  })
})