import { defineStore } from 'pinia'
import { ref } from 'vue'
import { http } from '@/shared/api'

export const useAuthStore = defineStore('auth', () => {
  const accessToken = ref<string | null>(null)
  const refreshToken = ref<string | null>(null)
  const user = ref<unknown>(null)

  async function login(email: string, password: string) {
    const { data } = await http.post<{ accessToken?: string; refreshToken?: string }>(
      '/api/v1/auth/login',
      { email, password },
    )
    accessToken.value = data.accessToken ?? null
    refreshToken.value = data.refreshToken ?? null
  }

  async function refresh() {
    // Логика обновления токена через refreshToken
  }

  function logout() {
    accessToken.value = null
    refreshToken.value = null
    user.value = null
  }

  return { accessToken, refreshToken, user, login, refresh, logout }
})