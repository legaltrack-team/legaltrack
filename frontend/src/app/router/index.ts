import { createRouter, createWebHistory } from 'vue-router'

import type { UserRole } from '@/entities/auth'
import { useAuthStore } from '@/entities/auth'

import { decideAccess } from './access'

const section = () => import('@/pages/section').then((module) => module.SectionPage)

declare module 'vue-router' {
  interface RouteMeta {
    public?: boolean
    roles?: UserRole[]
    title?: string
  }
}

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes: [
    {
      path: '/',
      name: 'home',
      meta: { public: true },
      component: () => import('@/pages/catalog'),
    },
    {
      path: '/lawyers/:id',
      name: 'lawyer-profile',
      meta: { public: true, title: 'Профиль юриста' },
      component: () => import('@/pages/catalog').then((module) => module.CatalogProfilePage),
    },
    {
      path: '/firms/:id',
      name: 'firm-profile',
      meta: { public: true, title: 'Профиль конторы' },
      component: () => import('@/pages/catalog').then((module) => module.CatalogProfilePage),
    },
    {
      path: '/login',
      name: 'login',
      meta: { public: true },
      component: () => import('@/pages/auth').then((module) => module.LoginPage),
    },
    {
      path: '/register/client',
      name: 'register-client',
      meta: { public: true },
      component: () => import('@/pages/auth').then((module) => module.RegisterClientPage),
    },
    {
      path: '/register/lawyer',
      name: 'register-lawyer',
      meta: { public: true },
      component: () => import('@/pages/auth').then((module) => module.RegisterLawyerPage),
    },
    {
      path: '/register/firm',
      name: 'register-firm',
      meta: { public: true },
      component: () => import('@/pages/auth').then((module) => module.RegisterFirmPage),
    },
    {
      path: '/terms',
      name: 'terms',
      meta: { public: true },
      component: () => import('@/pages/legal').then((module) => module.TermsPage),
    },
    {
      path: '/privacy',
      name: 'privacy',
      meta: { public: true },
      component: () => import('@/pages/legal').then((module) => module.PrivacyPage),
    },
    {
      path: '/verify-email',
      name: 'verify-email',
      meta: { public: true },
      component: () => import('@/pages/auth').then((module) => module.VerifyEmailPage),
    },
    {
      path: '/forgot-password',
      name: 'forgot-password',
      meta: { public: true },
      component: () => import('@/pages/auth').then((module) => module.ForgotPasswordPage),
    },
    {
      path: '/reset-password',
      name: 'reset-password',
      meta: { public: true },
      component: () => import('@/pages/auth').then((module) => module.ResetPasswordPage),
    },
    {
      path: '/set-password',
      name: 'set-password',
      meta: { public: true },
      component: () => import('@/pages/auth').then((module) => module.SetPasswordPage),
    },
    {
      path: '/cases',
      name: 'cases',
      meta: { title: 'Дела', roles: ['CLIENT', 'PRIVATE_LAWYER', 'FIRM', 'FIRM_LAWYER'] },
      component: section,
    },
    {
      path: '/chats',
      name: 'chats',
      meta: { title: 'Чат', roles: ['CLIENT', 'PRIVATE_LAWYER', 'FIRM', 'FIRM_LAWYER'] },
      component: section,
    },
    {
      path: '/clients',
      name: 'clients',
      meta: { title: 'Клиенты', roles: ['PRIVATE_LAWYER', 'FIRM', 'FIRM_LAWYER'] },
      component: section,
    },
    {
      path: '/profile',
      name: 'profile',
      meta: { title: 'Профиль', roles: ['CLIENT', 'PRIVATE_LAWYER', 'FIRM_LAWYER'] },
      component: () =>
        import('@/pages/verification-status').then((module) => module.VerificationStatusPage),
    },
    {
      path: '/firm',
      name: 'firm',
      meta: { title: 'Личный кабинет', roles: ['FIRM'] },
      component: () =>
        import('@/pages/verification-status').then((module) => module.VerificationStatusPage),
    },
    {
      path: '/admin/verifications',
      name: 'admin-verifications',
      meta: { title: 'Верификация', roles: ['ADMIN'] },
      component: () =>
        import('@/pages/admin-verifications').then((module) => module.VerificationQueuePage),
    },
    {
      path: '/admin/rechecks',
      name: 'admin-rechecks',
      meta: { title: 'Перепроверки', roles: ['ADMIN'] },
      component: section,
    },
    {
      path: '/admin/templates',
      name: 'admin-templates',
      meta: { title: 'Шаблоны', roles: ['ADMIN'] },
      component: section,
    },
    {
      path: '/admin/reviews',
      name: 'admin-reviews',
      meta: { title: 'Отзывы', roles: ['ADMIN'] },
      component: section,
    },
    {
      path: '/admin/users',
      name: 'admin-users',
      meta: { title: 'Пользователи', roles: ['ADMIN'] },
      component: section,
    },
    {
      path: '/admin/dictionaries',
      name: 'admin-dictionaries',
      meta: { title: 'Справочники', roles: ['ADMIN'] },
      component: section,
    },
    {
      path: '/admin/audit',
      name: 'admin-audit',
      meta: { title: 'Аудит', roles: ['ADMIN'] },
      component: section,
    },
  ],
})

router.beforeEach((to) => {
  const auth = useAuthStore()
  return decideAccess({
    isPublic: to.matched.some((record) => record.meta.public === true),
    roles: to.meta.roles,
    isAuthenticated: Boolean(auth.accessToken),
    role: auth.role,
    fullPath: to.fullPath,
  })
})

export default router