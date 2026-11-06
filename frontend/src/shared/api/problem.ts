import axios from 'axios'

export type ProblemDetails = {
  type?: string
  title?: string
  status?: number
  detail?: string
  code?: string
  requestId?: string
  errors?: { field?: string; message?: string }[] | Record<string, string | string[]>
}

export type ParsedProblem = {
  detail: string
  fields: Record<string, string>
}

const fallback = 'Не удалось выполнить запрос'

export function readProblem(error: unknown): ParsedProblem {
  if (axios.isAxiosError(error)) {
    const data = error.response?.data
    if (isProblem(data)) {
      return {
        detail: data.detail || data.title || fallback,
        fields: readFields(data.errors),
      }
    }
    return { detail: fallback, fields: {} }
  }

  if (error instanceof Error && error.message) {
    return { detail: error.message, fields: {} }
  }

  return { detail: fallback, fields: {} }
}

function isProblem(data: unknown): data is ProblemDetails {
  return typeof data === 'object' && data !== null
}

function readFields(errors: ProblemDetails['errors']): Record<string, string> {
  const fields: Record<string, string> = {}
  if (!errors) return fields

  if (Array.isArray(errors)) {
    for (const item of errors) {
      if (item.field && item.message) fields[item.field] = item.message
    }
    return fields
  }

  for (const [field, message] of Object.entries(errors)) {
    fields[field] = Array.isArray(message) ? message[0] ?? '' : message
  }
  return fields
}