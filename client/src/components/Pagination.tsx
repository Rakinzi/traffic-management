import { useEffect, useState } from 'react'
import { LoadingButton } from '@/components/LoadingButton'

/** Page numbers to show: first, last, and a window around the current page, with … for gaps. */
export function pageItems(page: number, pages: number): (number | '…')[] {
  if (pages <= 7) return Array.from({ length: pages }, (_, i) => i + 1)
  const keep = new Set([1, pages, page - 1, page, page + 1])
  if (page <= 2) [2, 3].forEach((n) => keep.add(n))
  if (page >= pages - 1) [pages - 2, pages - 1].forEach((n) => keep.add(n))
  const sorted = [...keep].filter((n) => n >= 1 && n <= pages).sort((a, b) => a - b)
  return sorted.flatMap((n, i) => (i > 0 && n - sorted[i - 1] > 1 ? (['…', n] as const) : [n]))
}

export function Pagination({
  page,
  total,
  pageSize,
  onPage,
  loading = false,
}: {
  page: number
  total: number
  pageSize: number
  onPage: (page: number) => void
  /** True while the next page is being fetched; the button that was clicked shows the spinner. */
  loading?: boolean
}) {
  const pages = Math.max(1, Math.ceil(total / pageSize))
  const [target, setTarget] = useState<number | null>(null)
  useEffect(() => {
    if (!loading) setTarget(null)
  }, [loading])
  const go = (n: number) => {
    setTarget(n)
    onPage(n)
  }
  if (pages <= 1) return null
  return (
    <nav aria-label="Pagination" className="flex flex-wrap items-center justify-between gap-3 text-sm text-muted-foreground">
      <span>{total.toLocaleString()} total</span>
      <div className="flex flex-wrap items-center gap-1">
        <LoadingButton size="sm" variant="outline" disabled={page <= 1} loading={loading && target === page - 1} onClick={() => go(page - 1)}>
          Previous
        </LoadingButton>
        {pageItems(page, pages).map((item, i) =>
          item === '…' ? (
            <span key={`gap-${i}`} aria-hidden className="px-1">
              …
            </span>
          ) : (
            <LoadingButton
              key={item}
              size="sm"
              variant={item === page ? 'default' : 'outline'}
              aria-label={`Page ${item}`}
              aria-current={item === page ? 'page' : undefined}
              className="hidden min-w-8 font-mono tabular-nums sm:inline-flex"
              loading={loading && target === item}
              onClick={() => go(item)}
            >
              {item}
            </LoadingButton>
          ),
        )}
        <span className="px-2 sm:hidden">
          Page {page} of {pages}
        </span>
        <LoadingButton size="sm" variant="outline" disabled={page >= pages} loading={loading && target === page + 1} onClick={() => go(page + 1)}>
          Next
        </LoadingButton>
      </div>
    </nav>
  )
}
