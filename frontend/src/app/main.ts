import { createApp } from 'vue'
import { createPinia } from 'pinia'
import { VueQueryPlugin } from '@tanstack/vue-query'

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

configureAuth({
  getAccessToken: () => useAuthStore().accessToken,
  refreshAccessToken: async () => {
    await useAuthStore().refresh()
    return useAuthStore().accessToken
  },
})

app.mount('#app')