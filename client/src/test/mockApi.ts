import { vi } from 'vitest'

export interface MockCall {
  method: string
  path: string
  search: URLSearchParams
  body: unknown
}
export type MockResult = { status: number; body: unknown }
export type MockHandler = (call: MockCall) => MockResult | Promise<MockResult>

/** Stubs fetch with handlers keyed by "METHOD /path" (query string ignored for matching). */
export function mockApi(routes: Record<string, MockHandler>) {
  const calls: MockCall[] = []
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string, init?: RequestInit) => {
      const u = new URL(url, 'http://localhost')
      const method = init?.method ?? 'GET'
      const call: MockCall = {
        method,
        path: u.pathname,
        search: u.searchParams,
        body: init?.body instanceof Blob ? init.body : init?.body ? JSON.parse(String(init.body)) : undefined,
      }
      calls.push(call)
      const handler = routes[`${method} ${u.pathname}`]
      if (!handler) throw new Error(`unmocked ${method} ${u.pathname}`)
      const { status, body } = await handler(call)
      return new Response(status === 204 ? null : JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })
    }),
  )
  return calls
}
