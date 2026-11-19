import { describe, expect, it } from 'vitest'

import {
  catalogExtra,
  filterCatalog,
  findCatalogEntry,
  initials,
  licenseBadge,
  pageCount,
  pageOf,
  profileSubtitle,
  sampleCatalog,
  siteLabel,
} from './catalog'


const items = sampleCatalog()

describe('filterCatalog', () => {
  it('ищет по части имени без учёта регистра', () => {
    const found = filterCatalog(items, 'иван', ['PRIVATE_LAWYER', 'FIRM'], [], 'rating')
    expect(found.map((item) => item.id)).toEqual(['l1'])
  })

  it('оставляет только выбранный тип и сферу', () => {
    const found = filterCatalog(items, '', ['FIRM'], ['Жилищное'], 'rating')
    expect(found.map((item) => item.id)).toEqual(['f3'])
  })

  it('сортирует по числу завершённых дел', () => {
    const found = filterCatalog(items, '', ['PRIVATE_LAWYER', 'FIRM'], [], 'completed')
    expect(found[0]?.id).toBe('f1')
  })

  it('даёт пустой список, если тип не выбран', () => {
    expect(filterCatalog(items, '', [], [], 'rating')).toEqual([])
  })
})

describe('pageOf', () => {
  it('режет список по 6 карточек', () => {
    expect(pageOf(items, 1)).toHaveLength(6)
    expect(pageOf(items, 2)).toHaveLength(2)
    expect(pageCount(items.length)).toBe(2)
  })
})

describe('profileSubtitle', () => {
  it('собирает шапку юриста и конторы', () => {
    const lawyer = findCatalogEntry('l1')!
    const firm = findCatalogEntry('f1')!
    expect(profileSubtitle(lawyer)).toBe(
      'Частный юрист · Юридическая консультация: Оформление документов · Практикует с 2016',
    )
    expect(profileSubtitle(firm)).toBe('Контора · Юристов: 4')
    expect(initials(lawyer.name)).toBe('ИИ')
    expect(lawyer.description).toContain('наследственные')
    expect(lawyer.email).toBe('ivanov@example.com')
    expect(siteLabel(lawyer.site)).toBe('example.com')
  })
})

describe('карточка', () => {
  it('пишет бейдж лицензии и строку про практику', () => {
    const lawyer = items.find((item) => item.id === 'l1')!
    const firm = items.find((item) => item.id === 'f1')!
    expect(licenseBadge(lawyer.license)).toBe('Лицензия проверена · Адвокат')
    expect(licenseBadge(firm.license)).toBe('Лицензия проверена · Юридические услуги')
    expect(catalogExtra(lawyer)).toBe('Практикует с 2016')
    expect(catalogExtra(firm)).toBe('Юристов: 4')
  })
})