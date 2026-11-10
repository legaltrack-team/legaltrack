import axios, { type AxiosError, type InternalAxiosRequestConfig } from 'axios'

/** Origin API. Пути из openapi.json уже содержат /api/v1. */
export function resolveBaseUrl(raw = import.meta.env.VITE_API_URL): string {
  const value = (raw || 'http://localhost:3000').replace(/\/$/, '')
  return value.replace(/\/api\/v1$/, '')
}

export const http = axios.create({
  baseURL: resolveBaseUrl(),
})

export interface AuthHandlers {
  getAccessToken: () => string | null
  refreshAccessToken: () => Promise<string | null>
  onSessionExpired: () => void
}

let getAccessToken: AuthHandlers['getAccessToken'] = () => null
let refreshAccessToken: AuthHandlers['refreshAccessToken'] = async () => null
let onSessionExpired: AuthHandlers['onSessionExpired'] = () => {}

/** Регистрируется из app: shared не импортирует entities. */
export function configureAuth(handlers: AuthHandlers) {
  getAccessToken = handlers.getAccessToken
  refreshAccessToken = handlers.refreshAccessToken
  onSessionExpired = handlers.onSessionExpired
}

type RequestConfig = InternalAxiosRequestConfig & {
  _retry?: boolean
  _skipAuthRefresh?: boolean
}

http.interceptors.request.use((config) => {
  const requestConfig = config as RequestConfig
  if (requestConfig._retry || requestConfig._skipAuthRefresh) {
    return config
  }

  const token = getAccessToken()
  if (token) {
    config.headers.set('Authorization', `Bearer ${token}`)
  }
  return config
})

let refreshing = false
let queue: Array<(token: string | null) => void> = []

function waitForRefresh(): Promise<string | null> {
  return new Promise((resolve) => {
    queue.push(resolve)
  })
}

async function refreshOnce(): Promise<string | null> {
  if (refreshing) {
    return waitForRefresh()
  }

  refreshing = true
  let token: string | null = null
  try {
    token = await refreshAccessToken()
  } catch {
    token = null
  }

  if (!token) {
    onSessionExpired()
  }

  const pending = queue
  queue = []
  refreshing = false
  pending.forEach((resolve) => resolve(token))
  return token
}

function isAuthCall(url: string | undefined): boolean {
  if (!url) {
    return false
  }
  return (
    url.includes('/auth/login') ||
    url.includes('/auth/refresh') ||
    url.includes('/auth/logout') ||
    url.includes('/auth/2fa')
  )
}

http.interceptors.response.use(
  (response) => response,
  async (error: AxiosError) => {
    const original = error.config as RequestConfig | undefined

    if (
      error.response?.status !== 401 ||
      !original ||
      original._retry ||
      original._skipAuthRefresh ||  
      isAuthCall(original.url)
    ) {
      return Promise.reject(error)
    }

    original._retry = true

    const newToken = await refreshOnce()
    if (!newToken) {
      return Promise.reject(error)
    }

    original.headers.set('Authorization', `Bearer ${newToken}`)
    return http.request(original)
  },
)