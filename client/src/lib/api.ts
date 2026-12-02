export class ApiError extends Error {
  status: number
  code?: string

  constructor(status: number, message: string, code?: string) {
    super(message)
    this.status = status
    this.code = code
  }
}

interface ApiInit extends Omit<RequestInit, 'body'> {
  body?: unknown
}

export async function api<T = unknown>(path: string, init: ApiInit = {}): Promise<T> {
  const { body, headers, ...rest } = init
  const res = await fetch(path, {
    credentials: 'include',
    ...rest,
    headers: { ...(body !== undefined ? { 'Content-Type': body instanceof Blob ? body.type : 'application/json' } : {}), ...headers },
    // A File or Blob is sent as-is (photo uploads); anything else is JSON.
    body: body === undefined ? undefined : body instanceof Blob ? body : JSON.stringify(body),
  })
  const text = await res.text()
  const data = text ? JSON.parse(text) : null
  if (!res.ok) throw new ApiError(res.status, data?.error ?? 'Something went wrong', data?.code)
  return data as T
}

export interface Paginated<T> {
  items: T[]
  total: number
  page: number
  pageSize: number
}
