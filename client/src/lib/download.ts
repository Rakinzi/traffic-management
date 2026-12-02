import { ApiError } from '@/lib/api'

/** Fetches a file with the session cookie and saves it through the browser's download flow. */
export async function downloadFile(path: string, fallbackName: string): Promise<void> {
  const res = await fetch(path, { credentials: 'include' })
  if (!res.ok) {
    const body = await res.json().catch(() => null)
    throw new ApiError(res.status, body?.error ?? 'Download failed')
  }
  const blob = await res.blob()
  const named = /filename="([^"]+)"/.exec(res.headers.get('Content-Disposition') ?? '')?.[1]
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = named ?? fallbackName
  document.body.append(a)
  a.click()
  a.remove()
  URL.revokeObjectURL(url)
}
