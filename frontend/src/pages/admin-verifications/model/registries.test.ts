import { describe, expect, it } from 'vitest'

import { sampleQueue } from './queue'
import { registryActions } from './registries'

const now = Date.parse('2026-11-10T12:00:00.000Z')

describe('registryActions', () => {
  const items = sampleQueue(now)

  it('конторе открывает ЕГР с УНП и ЕРЛ с номером', () => {
    const actions = registryActions(items.find((item) => item.id === 'firm-1')!)
    expect(actions.map((action) => action.label)).toEqual([
      'Открыть ЕГР · скопировать УНП',
      'Открыть ЕРЛ · скопировать номер',
    ])
    expect(actions[0]?.copyText).toBe('[000000000]')
    expect(actions[1]?.copyText).toBe('[00000000000000]')
  })

  it('адвокату копирует ФИО и не открывает ЕГР', () => {
    const actions = registryActions(items.find((item) => item.id === 'lawyer-1')!)
    expect(actions).toHaveLength(1)
    expect(actions[0]?.label).toBe('Открыть ЕРЛ · скопировать ФИО')
    expect(actions[0]?.copyText).toBe('[ФИО]')
  })

  it('свидетельству об аттестации не даёт кнопок реестра', () => {
    const actions = registryActions(items.find((item) => item.id === 'member-1')!)
    expect(actions).toEqual([])
  })
})