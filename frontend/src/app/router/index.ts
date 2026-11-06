import { createRouter, createWebHistory } from 'vue-router'

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes: [
    {
      path: '/',
      name: 'home',
      component: () => import('@/pages/catalog'),
    },
    {
      path: '/login',
      name: 'login',
      component: () => import('@/pages/auth').then((module) => module.LoginPage), 
    },
    {
      path: '/register/client',
      name: 'register-client',
      component: () => import('@/pages/auth').then((module) => module.RegisterClientPage),
    },
    {
      path: '/register/lawyer',
      name: 'register-lawyer',
      component: () => import('@/pages/auth').then((module) => module.RegisterLawyerPage),
    },
    {
      path: '/register/firm',
      name: 'register-firm',
      component: () => import('@/pages/auth').then((module) => module.RegisterFirmPage),
    },
    {
      path: '/terms',
      name: 'terms',
      component: () => import('@/pages/legal').then((module) => module.TermsPage),
    },
    {
      path: '/privacy',
      name: 'privacy',
      component: () => import('@/pages/legal').then((module) => module.PrivacyPage),
    },
    {
      path: '/verify-email',
      name: 'verify-email',
      component: () => import('@/pages/auth').then((module) => module.VerifyEmailPage),
    },
    {
      path: '/forgot-password',
      name: 'forgot-password',
      component: () => import('@/pages/auth').then((module) => module.ForgotPasswordPage),
    },
    {
      path: '/reset-password',
      name: 'reset-password',
      component: () => import('@/pages/auth').then((module) => module.ResetPasswordPage),
    },
    {
      path: '/set-password',
      name: 'set-password',
      component: () => import('@/pages/auth').then((module) => module.SetPasswordPage),
    },
  ],
})

export default router