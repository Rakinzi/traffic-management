import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { LayoutGrid, List, Search } from 'lucide-react'
import { type ReactNode, useEffect, useRef, useState } from 'react'
import { LoadingButton } from '@/components/LoadingButton'
import { RowMenu, type MenuAction } from '@/components/admin/RowMenu'
import { TableSkeleton } from '@/components/TableSkeleton'
import { Pagination } from '@/components/Pagination'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { api, type Paginated } from '@/lib/api'
import { usePhone } from '@/lib/useMediaQuery'
import { cn } from '@/lib/utils'

export interface Column<T> {
  header: string
  cell: (row: T) => ReactNode
  className?: string
  /** On phones, shown top right of the card instead of as a labelled line. */
  badge?: boolean
}

type StatusFilter = 'all' | 'active' | 'inactive'
const FILTERS: { value: StatusFilter; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'active', label: 'Active' },
  { value: 'inactive', label: 'Inactive' },
]
// The chosen chip or view reads as a raised white pill on the grey track; red stays for the page's main action.
const SELECTED = 'bg-background text-foreground shadow-sm hover:bg-background'
const PAGE_SIZE = 20

interface Props<T> {
  /** React Query key prefix; invalidate it to refetch the table. */
  queryKey: string
  endpoint: string
  columns: Column<T>[]
  rowKey: (row: T) => string
  actions?: (row: T) => ReactNode
  searchPlaceholder?: string
  toolbar?: ReactNode
  /** A phone row's content. With it, phones show a plain list with a ⋯ menu built from rowMenu instead of cards. */
  phoneRow?: (row: T) => ReactNode
  /** The row's actions as menu items, for the ⋯ menu on a phone. */
  rowMenu?: (row: T) => MenuAction[]
  /** The row's name, for the menu button's label. */
  rowName?: (row: T) => string
  /** What the rows are called, for the "Showing 11 of 11 cars" footer. */
  noun?: string
  /** Shown at the right of the footer, e.g. "Sorted by name, A to Z". */
  sortedBy?: string
  /** panel: everything in one bordered box. open: no box, underline tabs and plain headings (the Drivers look). */
  variant?: 'panel' | 'open'
  /** Called with the status counts whenever the server sends them (the page heading shows the total). */
  onCounts?: (counts: Counts) => void
  /** When given, a Grid/List switch appears and Grid shows one of these per row. The choice is remembered per list. */
  renderCard?: (row: T) => ReactNode
}

export interface Counts {
  all: number
  active: number
  inactive: number
}
type View = 'list' | 'grid'
const viewKey = (queryKey: string) => `fleet-logbook:view:${queryKey}`
// Storage can be blocked (private windows), so a failure just means the choice is not remembered.
const savedView = (queryKey: string): View => {
  try {
    return localStorage.getItem(viewKey(queryKey)) === 'grid' ? 'grid' : 'list'
  } catch {
    return 'list'
  }
}

export function EntityTable<T>({
  queryKey,
  endpoint,
  columns,
  rowKey,
  actions,
  searchPlaceholder,
  toolbar,
  renderCard,
  noun = 'rows',
  sortedBy,
  variant = 'panel',
  phoneRow,
  rowMenu,
  rowName,
  onCounts,
}: Props<T>) {
  const [page, setPage] = useState(1)
  const [status, setStatus] = useState<StatusFilter>('all')
  const [search, setSearch] = useState('')
  const [q, setQ] = useState('')
  const phone = usePhone()
  const [view, setView] = useState<View>(() => (renderCard ? savedView(queryKey) : 'list'))
  const chooseView = (v: View) => {
    setView(v)
    try {
      localStorage.setItem(viewKey(queryKey), v)
    } catch {
      /* not remembered */
    }
  }
  // On a phone the list is always plain rows (no grid, no outer box), so the grid switch is not offered there.
  const grid = !!renderCard && view === 'grid' && !phone
  const open = variant === 'open' || phone
  // Between the toolbar and what follows: a rule in the panel look; the open look already has one under its tabs.
  const sep = open ? '' : 'border-t'
  const searchRef = useRef<HTMLInputElement>(null)
  // Press / to jump to the search box, unless you are already typing somewhere.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement
      if (e.key !== '/' || e.metaKey || e.ctrlKey || e.altKey || t.closest('input, textarea, select, [contenteditable], [role="dialog"]'))
        return
      e.preventDefault()
      searchRef.current?.focus()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  useEffect(() => {
    const t = setTimeout(() => {
      setQ(search.trim())
      setPage(1)
    }, 300)
    return () => clearTimeout(t)
  }, [search])

  const query = useQuery({
    queryKey: [queryKey, { page, status, q }],
    queryFn: () => {
      const params = new URLSearchParams({ page: String(page), pageSize: String(PAGE_SIZE), status })
      if (q) params.set('q', q)
      return api<Paginated<T> & { counts?: Counts }>(`${endpoint}?${params}`)
    },
    placeholderData: keepPreviousData,
  })

  const counts = query.data?.counts
  useEffect(() => {
    if (counts && onCounts) onCounts(counts)
  }, [counts?.all, counts?.active, counts?.inactive]) // eslint-disable-line react-hooks/exhaustive-deps
  const items = query.data?.items ?? []
  const shown = (page - 1) * PAGE_SIZE + items.length

  const phoneList = phoneRow ? (
    <ul className={cn('divide-y border-b transition-opacity', query.isFetching && 'opacity-60')}>
      {items.length === 0 ? (
        <li className="py-10 text-center text-muted-foreground">Nothing matches these filters.</li>
      ) : (
        items.map((row) => (
          <li key={rowKey(row)} className="flex items-center gap-1 py-4">
            <div className="min-w-0 flex-1">{phoneRow(row)}</div>
            {rowMenu && <RowMenu name={rowName ? rowName(row) : 'row'} actions={rowMenu(row)} />}
          </li>
        ))
      )}
    </ul>
  ) : null

  const phoneCards = (
    <ul className={cn('space-y-3 p-3 transition-opacity', query.isFetching && 'opacity-60')}>
      {items.length === 0 ? (
        <li className="py-10 text-center text-muted-foreground">Nothing matches these filters.</li>
      ) : (
        items.map((row) => {
          const [title, ...rest] = columns
          const badge = rest.find((c) => c.badge)
          const details = rest.filter((c) => !c.badge)
          return (
            <li key={rowKey(row)} className="rounded-lg border bg-card p-4">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0 text-base">{title.cell(row)}</div>
                {badge && <div className="shrink-0">{badge.cell(row)}</div>}
              </div>
              {details.length > 0 && (
                <dl className="mt-2 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
                  {details.map((c) => (
                    <div key={c.header} className="contents">
                      <dt className="text-muted-foreground">{c.header}</dt>
                      <dd className="min-w-0 truncate text-right">{c.cell(row)}</dd>
                    </div>
                  ))}
                </dl>
              )}
              {actions && <div className="mt-3 border-t pt-3">{actions(row)}</div>}
            </li>
          )
        })
      )}
    </ul>
  )

  const head = open
    ? 'h-12 px-2 text-sm font-medium text-muted-foreground'
    : 'h-11 px-4 text-xs font-semibold uppercase tracking-wider text-muted-foreground'
  const cell = open ? 'px-2 py-4' : 'px-4 py-3'
  const table = (
    <div className={cn('transition-opacity', query.isFetching && 'opacity-60')}>
      <Table>
        <TableHeader className={open ? undefined : 'bg-muted/40'}>
          <TableRow className="hover:bg-transparent">
            {columns.map((c) => (
              <TableHead key={c.header} className={cn(head, c.className)}>
                {c.header}
              </TableHead>
            ))}
            {actions && <TableHead className={cn(head, 'text-right', open && 'sr-only')}>Actions</TableHead>}
          </TableRow>
        </TableHeader>
        <TableBody>
          {items.length === 0 ? (
            <TableRow>
              <TableCell colSpan={columns.length + (actions ? 1 : 0)} className="py-10 text-center text-muted-foreground">
                Nothing matches these filters.
              </TableCell>
            </TableRow>
          ) : (
            items.map((row) => (
              <TableRow key={rowKey(row)}>
                {columns.map((c) => (
                  <TableCell key={c.header} className={cn(cell, c.className)}>
                    {c.cell(row)}
                  </TableCell>
                ))}
                {actions && <TableCell className={cn(cell, 'text-right')}>{actions(row)}</TableCell>}
              </TableRow>
            ))
          )}
        </TableBody>
      </Table>
    </div>
  )

  return (
    <div className="space-y-4">
      <div className={open ? undefined : 'overflow-hidden rounded-xl border bg-card'}>
        <div className={open ? 'flex flex-wrap items-center gap-x-8 gap-y-3 border-b' : 'flex flex-wrap items-center gap-3 p-3 sm:p-4'}>
          <div className={cn('relative w-full md:max-w-sm md:flex-1', open && 'pb-3')}>
            <Search
              aria-hidden
              className={cn('pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground', open && '-mt-1.5')}
            />
            <Input
              ref={searchRef}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={searchPlaceholder ?? 'Search…'}
              aria-label="Search"
              className="h-10 pl-9 pr-9"
            />
            <kbd
              aria-hidden
              className={cn(
                'pointer-events-none absolute right-2.5 top-1/2 hidden -translate-y-1/2 rounded border bg-muted px-1.5 text-xs text-muted-foreground md:block',
                open && '-mt-1.5',
              )}
            >
              /
            </kbd>
          </div>
          {open ? (
            <div className="flex items-stretch gap-6 self-stretch" role="group" aria-label="Status filter">
              {FILTERS.map((f) => (
                <button
                  key={f.value}
                  type="button"
                  aria-pressed={status === f.value}
                  onClick={() => {
                    setStatus(f.value)
                    setPage(1)
                  }}
                  className={cn(
                    '-mb-px inline-flex items-center gap-2 border-b-2 px-0.5 text-sm font-medium outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring',
                    status === f.value
                      ? 'border-foreground text-foreground'
                      : 'border-transparent text-muted-foreground hover:text-foreground',
                  )}
                >
                  {f.label}
                  {counts && <span className="font-normal tabular-nums text-muted-foreground">{counts[f.value]}</span>}
                </button>
              ))}
            </div>
          ) : (
            <div
              className="grid flex-1 grid-cols-3 gap-1 rounded-lg bg-muted p-1 md:flex md:flex-none"
              role="group"
              aria-label="Status filter"
            >
              {FILTERS.map((f) => (
                <Button
                  key={f.value}
                  size="sm"
                  variant="ghost"
                  className={status === f.value ? SELECTED : 'text-muted-foreground'}
                  aria-pressed={status === f.value}
                  onClick={() => {
                    setStatus(f.value)
                    setPage(1)
                  }}
                >
                  {f.label}
                  {counts && (
                    <span
                      className={cn(
                        'rounded-full px-1.5 text-xs tabular-nums',
                        status === f.value ? 'bg-foreground text-background' : 'bg-background text-muted-foreground',
                      )}
                    >
                      {counts[f.value]}
                    </span>
                  )}
                </Button>
              ))}
            </div>
          )}
          {renderCard && !phone && (
            <div className="ml-auto flex gap-1 rounded-lg bg-muted p-1" role="group" aria-label="View">
              {(
                [
                  { value: 'grid', label: 'Grid', icon: LayoutGrid },
                  { value: 'list', label: 'List', icon: List },
                ] as const
              ).map(({ value, label, icon: Icon }) => (
                <Button
                  key={value}
                  size="icon-sm"
                  variant="ghost"
                  className={view === value ? SELECTED : 'text-muted-foreground'}
                  aria-pressed={view === value}
                  aria-label={label}
                  title={label}
                  onClick={() => chooseView(value)}
                >
                  <Icon aria-hidden="true" />
                </Button>
              ))}
            </div>
          )}
          {toolbar && <div className="w-full md:w-auto [&>*]:max-md:w-full">{toolbar}</div>}
        </div>

        {query.isPending && grid ? (
          <div role="status" aria-label="Loading" className={cn('grid gap-4 p-4 sm:grid-cols-2 xl:grid-cols-3', sep)}>
            {[0, 1, 2, 3, 4, 5].map((i) => (
              <Skeleton key={i} className="h-72" />
            ))}
          </div>
        ) : query.isPending ? (
          <div className={sep}>
            <TableSkeleton rows={6} cols={columns.length + (actions ? 1 : 0)} />
          </div>
        ) : query.isError ? (
          <div role="alert" className={cn('flex items-center gap-3 p-4 text-sm text-destructive', sep)}>
            Could not load this list.
            <LoadingButton size="sm" variant="outline" onClick={() => query.refetch()}>
              Try again
            </LoadingButton>
          </div>
        ) : grid ? (
          items.length === 0 ? (
            <p className={cn('py-10 text-center text-muted-foreground', sep)}>Nothing matches these filters.</p>
          ) : (
            <ul className={cn('grid gap-4 p-4 transition-opacity sm:grid-cols-2 xl:grid-cols-3', sep, query.isFetching && 'opacity-60')}>
              {items.map((row) => (
                <li key={rowKey(row)}>{renderCard!(row)}</li>
              ))}
            </ul>
          )
        ) : (
          <div className={sep}>{phone ? (phoneList ?? phoneCards) : table}</div>
        )}

        {query.data && (
          <div
            className={cn(
              'flex flex-wrap items-center justify-between gap-2 text-sm text-muted-foreground',
              open ? 'py-4' : 'border-t px-4 py-3',
            )}
          >
            {open ? (
              sortedBy && <span>{sortedBy}</span>
            ) : (
              <>
                <span>
                  Showing {shown.toLocaleString()} of {query.data.total.toLocaleString()} {noun}
                </span>
                {sortedBy && <span>{sortedBy}</span>}
              </>
            )}
          </div>
        )}
      </div>

      <Pagination page={page} total={query.data?.total ?? 0} pageSize={PAGE_SIZE} onPage={setPage} loading={query.isFetching} />
    </div>
  )
}
