const ROLES = ['CLIENT', 'PRIVATE_LAWYER', 'FIRM', 'FIRM_LAWYER', 'ADMIN'] as const

export type UserRole = (typeof ROLES)[number]

function isUserRole(value: unknown): value is UserRole {
  return typeof value === 'string' && (ROLES as readonly string[]).includes(value)
}

function decodeBase64Url(value: string): string {
  const base64 = value.replace(/-/g, '+').replace(/_/g, '/')
  const padded = base64.padEnd(base64.length + ((4 - (base64.length % 4)) % 4), '=')
  const binary = atob(padded)
  const bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0))
  return new TextDecoder().decode(bytes)
}

export function readRoleFromAccessToken(token: string | null): UserRole | null {
  if (!token) {
    return null
  }

  const payload = token.split('.')[1]
  if (!payload) {
    return null
  }

  try {
    const data = JSON.parse(decodeBase64Url(payload)) as { role?: unknown }
    return isUserRole(data.role) ? data.role : null
  } catch {
    return null
  }
  
}

export function canRole(
  role: UserRole | null,
  allowed: UserRole | readonly UserRole[],
): boolean {
  if (role === null) {
    return false
  }

  const list = typeof allowed === 'string' ? [allowed] : allowed
  return list.includes(role)
}