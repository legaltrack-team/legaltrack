import { AxiosError, type AxiosResponse, type InternalAxiosRequestConfig } from 'axios'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { configureAuth, http, resolveBaseUrl } from '../http'

const originalAdapter = http.defaults.adapter

function mockResponse(config: InternalAxiosRequestConfig, status: number, data: unknown = {}) {
  return {
    data,
    status,
    statusText: String(status),
    headers: {},
    config,
  } as AxiosResponse
}

function reply(config: InternalAxiosRequestConfig, status: number, data?: unknown) {
  const response = mockResponse(config, status, data)
  if (status >= 200 && status < 300) {
    return Promise.resolve(response)
  }

  return Promise.reject(
    new AxiosError(
      `Request failed with status code ${status}`,
      AxiosError.ERR_BAD_REQUEST,
      config,
      null,
      response,
    ),
  )
}

afterEach(() => {
  configureAuth({
    getAccessToken: () => null,
    refreshAccessToken: async () => null,
  })
  http.defaults.adapter = originalAdapter
})

describe('http', () => {
  it('берёт origin из VITE_API_URL и не дублирует /api/v1', () => {
    expect(resolveBaseUrl('')).toBe('http://localhost:3000')
    expect(resolveBaseUrl('http://localhost:3000/api/v1')).toBe('http://localhost:3000')
    expect(resolveBaseUrl('https://api.example.com/')).toBe('https://api.example.com')
    expect(http.defaults.baseURL).toBe(resolveBaseUrl())
  })

  it('на 401 один раз обновляет токен и повторяет запрос', async () => {
    const refreshAccessToken = vi.fn(async () => 'new-token')
    configureAuth({
      getAccessToken: () => 'old-token',
      refreshAccessToken,
    })

    let calls = 0
    http.defaults.adapter = async (config) => {
      calls += 1
      if (calls === 1) {
        return reply(config, 401)
      }
      return reply(config, 200, { ok: true })
    }

    const result = await http.get('/api/v1/cases')

    expect(refreshAccessToken).toHaveBeenCalledOnce()
    expect(calls).toBe(2)
    expect(result.status).toBe(200)
    expect(result.config.headers.get('Authorization')).toBe('Bearer new-token')
  })

  it('не повторяет запрос, если refresh не вернул токен', async () => {
    const refreshAccessToken = vi.fn(async () => null)
    configureAuth({
      getAccessToken: () => 'old-token',
      refreshAccessToken,
    })

    let calls = 0
    http.defaults.adapter = async (config) => {
      calls += 1
      return reply(config, 401)
    }

    await expect(http.get('/api/v1/cases')).rejects.toMatchObject({
      response: { status: 401 },
    })
    expect(refreshAccessToken).toHaveBeenCalledOnce()
    expect(calls).toBe(1)
  })

  it('не зацикливает refresh, если повтор тоже вернул 401', async () => {
    const refreshAccessToken = vi.fn(async () => 'new-token')
    configureAuth({
      getAccessToken: () => 'old-token',
      refreshAccessToken,
    })

    let calls = 0
    http.defaults.adapter = async (config) => {
      calls += 1
      return reply(config, 401)
    }

    await expect(http.get('/api/v1/cases')).rejects.toMatchObject({
      response: { status: 401 },
    })
    expect(refreshAccessToken).toHaveBeenCalledOnce()
    expect(calls).toBe(2)
  })
})
