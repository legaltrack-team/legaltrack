import axios from 'axios'
import { defineStore } from 'pinia'
import { computed, ref } from 'vue'

import { http, resolveBaseUrl } from '@/shared/api'

import { readRoleFromAccessToken } from './role'

const ACCESS_KEY = 'legaltrack.accessToken'
const REFRESH_KEY = 'legaltrack.refreshToken'

function readStored(key: string): string | null {
  return localStorage.getItem(key)
}

function writeStored(key: string, value: string | null) {
  if (value) {
    localStorage.setItem(key, value)
  } else {
    localStorage.removeItem(key)
  }
}

export const useAuthStore = defineStore('auth', () => {
  const accessToken = ref<string | null>(readStored(ACCESS_KEY))
  const refreshToken = ref<string | null>(readStored(REFRESH_KEY))
  const user = ref<unknown>(null)
  const role = computed(() => readRoleFromAccessToken(accessToken.value))

  function saveSession(access: string | null, refresh: string | null) {
    accessToken.value = access
    refreshToken.value = refresh
    writeStored(ACCESS_KEY, access)
    writeStored(REFRESH_KEY, refresh)
  }

  async function login(email: string, password: string) {
    const { data } = await http.post<{ accessToken?: string; refreshToken?: string }>(
      '/api/v1/auth/login',
      { email, password },
    )
    saveSession(data.accessToken ?? null, data.refreshToken ?? null)
  }

  async function refresh(): Promise<string | null> {
    if (!refreshToken.value) {
      return null
    }

    try {
      const { data } = await axios.post<{ accessToken?: string; refreshToken?: string }>(
        `${resolveBaseUrl()}/api/v1/auth/refresh`,
        { refreshToken: refreshToken.value },
      )
      if (!data.accessToken) {
        return null
      }
      saveSession(data.accessToken, data.refreshToken ?? refreshToken.value)
      return data.accessToken
    } catch {
      return null
    }
  }

  function logout() {
    saveSession(null, null)
    user.value = null
  }

  return { accessToken, refreshToken, user, role, login, refresh, logout }
})