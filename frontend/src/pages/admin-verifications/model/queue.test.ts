import { describe, expect, it } from 'vitest'

import { filterQueue, isOverdue, sampleQueue, waitLabel } from './queue'

const now = Date.parse('2026-11-10T12:00:00.000Z')

describe('waitLabel', () => {
  it('пишет часы и дни', () => {
    const fiveHours = new Date(now - 5 * 60 * 60 * 1000).toISOString()
    const oneDay = new Date(now - 24 * 60 * 60 * 1000).toISOString()
    expect(waitLabel(fiveHours, now)).toBe('5 часов')
    expect(waitLabel(oneDay, now)).toBe('1 день')
  })
})

describe('isOverdue', () => {
  it('выделяет ожидание дольше двух суток', () => {
    const almost = new Date(now - 48 * 60 * 60 * 1000).toISOString()
    const late = new Date(now - 49 * 60 * 60 * 1000).toISOString()
    expect(isOverdue(almost, now)).toBe(false)
    expect(isOverdue(late, now)).toBe(true)
  })
})

describe('filterQueue', () => {
  const items = sampleQueue(now)

  it('по умолчанию оставляет заявки на проверке', () => {
    expect(filterQueue(items, 'ALL', 'PENDING').every((item) => item.status === 'PENDING')).toBe(true)
  })

  it('сужает список по типу заявителя', () => {
    const firms = filterQueue(items, 'FIRM', 'PENDING')
    expect(firms.every((item) => item.kind === 'FIRM')).toBe(true)
    expect(firms.length).toBe(1)
  })
})