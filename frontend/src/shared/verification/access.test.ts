import { describe, expect, it } from 'vitest'

import { unavailableActions } from './access'

describe('unavailableActions', () => {
  it('после проверки ничего не блокирует', () => {
    expect(unavailableActions('APPROVED', 'PRIVATE_LAWYER')).toEqual([])
    expect(unavailableActions('APPROVED', 'FIRM')).toEqual([])
  })

  it('до проверки прячет дела, клиентов и каталог', () => {
    expect(unavailableActions('PENDING', 'PRIVATE_LAWYER')).toEqual([
      'Создать дело',
      'Привязать клиента',
      'Карточка в каталоге',
    ])
    expect(unavailableActions('REJECTED', 'FIRM')).toEqual([
      'Создать дело',
      'Привязать клиента',
      'Карточка в каталоге',
    ])
  })

  it('работнику конторы запрещает назначение на дело', () => {
    expect(unavailableActions('SUSPENDED', 'FIRM_LAWYER')).toEqual(['Назначение на дело'])
  })
})