import { describe, expect, it } from 'vitest'

import { decideAccess } from './access'

describe('decideAccess', () => {
  it('пускает гостя на открытую страницу', () => {
    expect(
      decideAccess({
        isPublic: true,
        isAuthenticated: false,
        role: null,
        fullPath: '/',
      }),
    ).toBe(true)
  })

  it('уводит гостя с закрытой страницы на вход и запоминает адрес', () => {
    expect(
      decideAccess({
        isPublic: false,
        isAuthenticated: false,
        role: null,
        fullPath: '/cases',
      }),
    ).toEqual({ name: 'login', query: { redirect: '/cases' } })
  })

  it('пускает клиента на страницу его роли', () => {
    expect(
      decideAccess({
        isPublic: false,
        roles: ['CLIENT'],
        isAuthenticated: true,
        role: 'CLIENT',
        fullPath: '/cases',
      }),
    ).toBe(true)
  })

  it('возвращает чужую роль в каталог', () => {
    expect(
      decideAccess({
        isPublic: false,
        roles: ['FIRM'],
        isAuthenticated: true,
        role: 'CLIENT',
        fullPath: '/firm',
      }),
    ).toEqual({ name: 'home' })
  })
})