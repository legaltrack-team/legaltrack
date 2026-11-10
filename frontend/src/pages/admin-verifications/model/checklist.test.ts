import { describe, expect, it } from 'vitest'

import { checkItems } from './checklist'
import { sampleQueue } from './queue'

const now = Date.parse('2026-11-10T12:00:00.000Z')

describe('checkItems', () => {
  const items = sampleQueue(now)

  it('конторе показывает четыре пункта макета', () => {
    const labels = checkItems(items.find((item) => item.id === 'firm-1')!).map((item) => item.label)
    expect(labels).toEqual([
      'В ЕГР субъект действует',
      'Статус лицензии — «Действующая»',
      'Вид деятельности — «Оказание юридических услуг»',
      'Лицензиат совпадает с заявителем',
    ])
  })

  it('адвокату заменяет ЕГР на адвокатскую деятельность', () => {
    const labels = checkItems(items.find((item) => item.id === 'lawyer-1')!).map((item) => item.label)
    expect(labels).toEqual([
      'Статус лицензии — «Действующая»',
      'Вид деятельности — «Адвокатская деятельность»',
      'Лицензиат совпадает с заявителем',
    ])
  })

  it('свидетельству об аттестации оставляет проверку скана', () => {
    expect(checkItems(items.find((item) => item.id === 'member-1')!)).toEqual([
      { id: 'scan', label: 'Скан свидетельства читается и совпадает с заявкой' },
    ])
  })
})