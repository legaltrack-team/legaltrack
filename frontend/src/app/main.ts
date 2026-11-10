import { createApp } from 'vue'
import { createPinia } from 'pinia'
import { VueQueryPlugin } from '@tanstack/vue-query'
import { canDirective } from './directives/can'

import { configureAuth } from '@/shared/api'
import { useAuthStore } from '@/entities/auth'

import App from './App.vue'
import router from './router'
import './styles/main.css'

const app = createApp(App)
const pinia = createPinia()

app.use(pinia)
app.use(router)
app.use(VueQueryPlugin)
app.directive('can', canDirective)

configureAuth({
  getAccessToken: () => useAuthStore().accessToken,
  refreshAccessToken: () => useAuthStore().refresh(),
  onSessionExpired: () => {
    useAuthStore().logout()
    if (router.currentRoute.value.path !== '/login') {
      void router.push('/login')
    }
  },
})

app.mount('#app')