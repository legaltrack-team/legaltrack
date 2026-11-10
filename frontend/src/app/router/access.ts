import type { RouteLocationRaw } from 'vue-router'

import type { UserRole } from '@/entities/auth'

export interface AccessRequest {
  isPublic: boolean
  roles?: readonly UserRole[]
  isAuthenticated: boolean
  role: UserRole | null
  fullPath: string
}

export function decideAccess(request: AccessRequest): true | RouteLocationRaw {
  if (!request.isPublic && !request.isAuthenticated) {
    return { name: 'login', query: { redirect: request.fullPath } }
  }

  if (request.roles && request.roles.length > 0) {
    const allowed = request.role !== null && request.roles.includes(request.role)
    if (!allowed) {
      if (!request.isAuthenticated) {
        return { name: 'login', query: { redirect: request.fullPath } }
      }
      return { name: 'home' }
    }
  }

  return true
}