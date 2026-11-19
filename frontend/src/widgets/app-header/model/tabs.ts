import type { UserRole } from '@/entities/auth'

export interface AppTab {
  label: string
  to: string
  roles?: readonly UserRole[]
}

const signedIn: readonly UserRole[] = ['CLIENT', 'PRIVATE_LAWYER', 'FIRM', 'FIRM_LAWYER']
const lawyers: readonly UserRole[] = ['PRIVATE_LAWYER', 'FIRM', 'FIRM_LAWYER']

export const userTabs: readonly AppTab[] = [
  { label: 'Юристы', to: '/' },
  { label: 'Дела', to: '/cases', roles: signedIn },
  { label: 'Чат', to: '/chats', roles: signedIn },
  { label: 'Клиенты', to: '/clients', roles: lawyers },
  { label: 'Профиль', to: '/profile', roles: ['CLIENT', 'PRIVATE_LAWYER', 'FIRM_LAWYER'] },
  { label: 'Личный кабинет', to: '/firm', roles: ['FIRM'] },
]

export const adminTabs: readonly AppTab[] = [
  { label: 'Верификация', to: '/admin/verifications' },
  { label: 'Перепроверки', to: '/admin/rechecks' },
  { label: 'Шаблоны', to: '/admin/templates' },
  { label: 'Отзывы', to: '/admin/reviews' },
  { label: 'Пользователи', to: '/admin/users' },
  { label: 'Справочники', to: '/admin/dictionaries' },
  { label: 'Аудит', to: '/admin/audit' },
]

export function tabsForRole(role: UserRole | null): readonly AppTab[] {
  if (role === 'ADMIN') {
    return adminTabs
  }

  return userTabs.filter((tab) => !tab.roles || (role !== null && tab.roles.includes(role)))
}

export function isTabActive(tabPath: string, currentPath: string): boolean {
  if (tabPath === '/') {
    return currentPath === '/' || currentPath.startsWith('/lawyers') || currentPath.startsWith('/firms')
  }

  return currentPath === tabPath || currentPath.startsWith(`${tabPath}/`)
}