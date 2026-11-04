import { defineStore } from 'pinia'
import { ref } from 'vue'

export const useAuthStore = defineStore('auth', () => {
  const accessToken = ref<string | null>(null)
  const refreshToken = ref<string | null>(null)
  const user = ref<unknown>(null)

  async function login(email: string, password: string) {
    if (email.length === 0 || password.length === 0) {
      throw new Error('Укажите email и пароль')
    }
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