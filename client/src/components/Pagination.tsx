import { Button } from '@/components/ui/button'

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
}: {
  page: number
  total: number
  pageSize: number
  onPage: (page: number) => void
}) {
  const pages = Math.max(1, Math.ceil(total / pageSize))
  if (pages <= 1) return null
  return (
    <nav aria-label="Pagination" className="flex flex-wrap items-center justify-between gap-3 text-sm text-muted-foreground">
      <span>{total.toLocaleString()} total</span>
      <div className="flex flex-wrap items-center gap-1">
        <Button size="sm" variant="outline" disabled={page <= 1} onClick={() => onPage(page - 1)}>
          Previous
        </Button>
        {pageItems(page, pages).map((item, i) =>
          item === '…' ? (
            <span key={`gap-${i}`} aria-hidden className="px-1">
              …
            </span>
          ) : (
            <Button
              key={item}
              size="sm"
              variant={item === page ? 'default' : 'outline'}
              aria-label={`Page ${item}`}
              aria-current={item === page ? 'page' : undefined}
              className="hidden min-w-8 font-mono tabular-nums sm:inline-flex"
              onClick={() => onPage(item)}
            >
              {item}
            </Button>
          ),
        )}
        <span className="px-2 sm:hidden">
          Page {page} of {pages}
        </span>
        <Button size="sm" variant="outline" disabled={page >= pages} onClick={() => onPage(page + 1)}>
          Next
        </Button>
      </div>
    </nav>
  )
}
