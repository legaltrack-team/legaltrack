import axios from 'axios'
import { defineStore } from 'pinia'
import { computed, ref } from 'vue'

import { http, resolveBaseUrl } from '@/shared/api'

import { readRoleFromAccessToken } from './role'

const ACCESS_KEY = 'legaltrack.accessToken'
const REFRESH_KEY = 'legaltrack.refreshToken'

type TokenBody = {
  accessToken?: string
  refreshToken?: string
  twoFactorRequired?: boolean
  challengeToken?: string
  code?: string
}

export type LoginResult =
  | { status: 'authenticated' }
  | { status: 'twoFactor'; challengeToken: string }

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

function readTwoFactor(data: unknown): { challengeToken: string } | null {
  if (!data || typeof data !== 'object') {
    return null
  }

  const body = data as TokenBody
  if (body.twoFactorRequired || body.code === 'TWO_FACTOR_REQUIRED') {
    return { challengeToken: body.challengeToken ?? '' }
  }

  return null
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

  async function login(email: string, password: string): Promise<LoginResult> {
    try {
      const { data } = await http.post<TokenBody>('/api/v1/auth/login', { email, password })
      const twoFactor = readTwoFactor(data)
      if (twoFactor) {
        return { status: 'twoFactor', challengeToken: twoFactor.challengeToken }
      }

      saveSession(data.accessToken ?? null, data.refreshToken ?? null)
      return { status: 'authenticated' }
    } catch (error) {
      if (axios.isAxiosError(error)) {
        const twoFactor = readTwoFactor(error.response?.data)
        if (twoFactor) {
          return { status: 'twoFactor', challengeToken: twoFactor.challengeToken }
        }
      }
      throw error
    }
  }

  async function verifyTotp(challengeToken: string, code: string) {
    const { data } = await http.post<TokenBody>('/api/v1/auth/2fa/verify', {
      challengeToken,
      code,
    })
    saveSession(data.accessToken ?? null, data.refreshToken ?? null)
  }

  async function refresh(): Promise<string | null> {
    if (!refreshToken.value) {
      return null
    }

    try {
      const { data } = await axios.post<TokenBody>(`${resolveBaseUrl()}/api/v1/auth/refresh`, {
        refreshToken: refreshToken.value,
      })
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

  return { accessToken, refreshToken, user, role, login, verifyTotp, refresh, logout }
})