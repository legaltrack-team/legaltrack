import { describe, expect, it } from 'vitest'

import { canRole, readRoleFromAccessToken } from './role'

function tokenWith(payload: unknown): string {
  const json = JSON.stringify(payload)
  const bytes = new TextEncoder().encode(json)
  const binary = Array.from(bytes, (byte) => String.fromCharCode(byte)).join('')
  const body = btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
  return `header.${body}.sig`
}

describe('readRoleFromAccessToken', () => {
  it('читает роль из середины токена', () => {
    expect(readRoleFromAccessToken(tokenWith({ role: 'CLIENT' }))).toBe('CLIENT')
    expect(readRoleFromAccessToken(tokenWith({ role: 'FIRM_LAWYER' }))).toBe('FIRM_LAWYER')
  })

  it('не принимает пустой токен и неизвестную роль', () => {
    expect(readRoleFromAccessToken(null)).toBeNull()
    expect(readRoleFromAccessToken('not-a-jwt')).toBeNull()
    expect(readRoleFromAccessToken(tokenWith({ role: 'GUEST' }))).toBeNull()
  })
})

describe('canRole', () => {
  it('пускает роль из списка', () => {
    expect(canRole('FIRM', ['PRIVATE_LAWYER', 'FIRM'])).toBe(true)
    expect(canRole('CLIENT', 'CLIENT')).toBe(true)
  })

  it('прячет гостя и чужую роль', () => {
    expect(canRole(null, ['CLIENT'])).toBe(false)
    expect(canRole('CLIENT', ['PRIVATE_LAWYER', 'FIRM'])).toBe(false)
  })
})
