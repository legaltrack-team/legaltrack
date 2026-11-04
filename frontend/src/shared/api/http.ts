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
}

let getAccessToken: AuthHandlers['getAccessToken'] = () => null
let refreshAccessToken: AuthHandlers['refreshAccessToken'] = async () => null

/** Регистрируется из app: shared не импортирует entities. */
export function configureAuth(handlers: AuthHandlers) {
  getAccessToken = handlers.getAccessToken
  refreshAccessToken = handlers.refreshAccessToken
}

http.interceptors.request.use((config) => {
  const requestConfig = config as InternalAxiosRequestConfig & { _retry?: boolean }
  if (requestConfig._retry) {
    return config
  }

  const token = getAccessToken()
  if (token) {
    config.headers.set('Authorization', `Bearer ${token}`)
  }
  return config
})

http.interceptors.response.use(
  (response) => response,
  async (error: AxiosError) => {
    const original = error.config as
      | (InternalAxiosRequestConfig & { _retry?: boolean })
      | undefined

    if (error.response?.status !== 401 || !original || original._retry) {
      return Promise.reject(error)
    }

    original._retry = true

    try {
      const newToken = await refreshAccessToken()
      if (!newToken) {
        return Promise.reject(error)
      }

      original.headers.set('Authorization', `Bearer ${newToken}`)
      return http.request(original)
    } catch (refreshError) {
      return Promise.reject(refreshError)
    }
  },
)
