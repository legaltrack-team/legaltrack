import { describe, expect, it } from 'vitest'

import { isTabActive, tabsForRole } from './tabs'

function labels(role: Parameters<typeof tabsForRole>[0]): string[] {
  return tabsForRole(role).map((tab) => tab.label)
}

describe('tabsForRole', () => {
  it('гости видит только каталог', () => {
    expect(labels(null)).toEqual(['Юристы'])
  })

  it('клиенту не показывает клиентов и кабинет конторы', () => {
    expect(labels('CLIENT')).toEqual(['Юристы', 'Дела', 'Чат', 'Профиль'])
  })

  it('конторе показывает личный кабинет вместо профиля', () => {
    expect(labels('FIRM')).toEqual(['Юристы', 'Дела', 'Чат', 'Клиенты', 'Личный кабинет'])
  })

  it('админу показывает разделы админки', () => {
    expect(labels('ADMIN')[0]).toBe('Верификация')
    expect(labels('ADMIN')).toContain('Аудит')
  })
})

describe('isTabActive', () => {
  it('подсвечивает каталог только на каталоге', () => {
    expect(isTabActive('/', '/')).toBe(true)
    expect(isTabActive('/', '/lawyers/l1')).toBe(true)
    expect(isTabActive('/', '/firms/f1')).toBe(true)
    expect(isTabActive('/', '/cases')).toBe(false)
  })

  it('подсвечивает раздел и вложенный адрес', () => {
    expect(isTabActive('/cases', '/cases')).toBe(true)
    expect(isTabActive('/cases', '/cases/12')).toBe(true)
    expect(isTabActive('/cases', '/clients')).toBe(false)
  })
})