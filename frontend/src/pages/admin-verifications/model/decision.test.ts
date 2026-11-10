import { describe, expect, it } from 'vitest'

import { applyDecision, decisionError } from './decision'
import { sampleQueue } from './queue'

const now = Date.parse('2026-11-10T12:00:00.000Z')
const firm = sampleQueue(now).find((item) => item.id === 'firm-1')!

describe('decision', () => {
  it('одобряет без причины', () => {
    expect(decisionError('approve', '')).toBeNull()
    expect(applyDecision(firm, 'approve', '').status).toBe('APPROVED')
  })

  it('не отклоняет и не приостанавливает без причины', () => {
    expect(decisionError('reject', '   ')).toBe('Укажите причину')
    expect(decisionError('suspend', '')).toBe('Укажите причину')
    expect(applyDecision(firm, 'reject', ' ').status).toBe('PENDING')
  })

  it('сохраняет причину при отклонении и приостановке', () => {
    const rejected = applyDecision(firm, 'reject', '  лицензия прекращена  ')
    expect(rejected.status).toBe('REJECTED')
    expect(rejected.reason).toBe('лицензия прекращена')

    const suspended = applyDecision(firm, 'suspend', 'истёк срок')
    expect(suspended.status).toBe('SUSPENDED')
    expect(suspended.reason).toBe('истёк срок')
  })
})