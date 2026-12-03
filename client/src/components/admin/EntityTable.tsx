import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { LayoutGrid, List } from 'lucide-react'
import { type ReactNode, useEffect, useState } from 'react'
import { LoadingButton } from '@/components/LoadingButton'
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
  /** When given, a Grid/List switch appears and Grid shows one of these per row. The choice is remembered per list. */
  renderCard?: (row: T) => ReactNode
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

export function EntityTable<T>({ queryKey, endpoint, columns, rowKey, actions, searchPlaceholder, toolbar, renderCard }: Props<T>) {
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
  const grid = !!renderCard && view === 'grid'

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
      return api<Paginated<T>>(`${endpoint}?${params}`)
    },
    placeholderData: keepPreviousData,
  })

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <Input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder={searchPlaceholder ?? 'Search…'}
          aria-label="Search"
          className="w-full md:max-w-xs"
        />
        <div className="grid flex-1 grid-cols-3 gap-1 rounded-lg bg-muted p-1 md:flex md:flex-none" role="group" aria-label="Status filter">
          {FILTERS.map((f) => (
            <Button
              key={f.value}
              size="sm"
              variant={status === f.value ? 'default' : 'ghost'}
              aria-pressed={status === f.value}
              onClick={() => {
                setStatus(f.value)
                setPage(1)
              }}
            >
              {f.label}
            </Button>
          ))}
        </div>
        {renderCard && (
          <div className="flex gap-1 rounded-lg bg-muted p-1" role="group" aria-label="View">
            {(
              [
                { value: 'grid', label: 'Grid', icon: LayoutGrid },
                { value: 'list', label: 'List', icon: List },
              ] as const
            ).map(({ value, label, icon: Icon }) => (
              <Button
                key={value}
                size="sm"
                variant={view === value ? 'default' : 'ghost'}
                aria-pressed={view === value}
                onClick={() => chooseView(value)}
              >
                <Icon aria-hidden="true" /> {label}
              </Button>
            ))}
          </div>
        )}
        <div className="w-full md:ml-auto md:w-auto [&>*]:max-md:w-full">{toolbar}</div>
      </div>

      {query.isPending && grid ? (
        <div role="status" aria-label="Loading" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <Skeleton key={i} className="h-72" />
          ))}
        </div>
      ) : query.isPending ? (
        <TableSkeleton rows={6} cols={columns.length + (actions ? 1 : 0)} />
      ) : query.isError ? (
        <div role="alert" className="flex items-center gap-3 rounded-lg border border-destructive/30 p-4 text-sm text-destructive">
          Could not load this list.
          <LoadingButton size="sm" variant="outline" onClick={() => query.refetch()}>
            Try again
          </LoadingButton>
        </div>
      ) : grid ? (
        query.data.items.length === 0 ? (
          <p className="rounded-lg border bg-card py-10 text-center text-muted-foreground">Nothing matches these filters.</p>
        ) : (
          <ul className={cn('grid gap-4 sm:grid-cols-2 xl:grid-cols-3 transition-opacity', query.isFetching && 'opacity-60')}>
            {query.data.items.map((row) => (
              <li key={rowKey(row)}>{renderCard!(row)}</li>
            ))}
          </ul>
        )
      ) : phone ? (
        <ul className={cn('space-y-3 transition-opacity', query.isFetching && 'opacity-60')}>
          {query.data.items.length === 0 ? (
            <li className="rounded-lg border bg-card py-10 text-center text-muted-foreground">Nothing matches these filters.</li>
          ) : (
            query.data.items.map((row) => {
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
      ) : (
        <div className={cn('rounded-lg border bg-card transition-opacity', query.isFetching && 'opacity-60')}>
          <Table>
            <TableHeader>
              <TableRow>
                {columns.map((c) => (
                  <TableHead key={c.header} className={c.className}>
                    {c.header}
                  </TableHead>
                ))}
                {actions && <TableHead className="text-right">Actions</TableHead>}
              </TableRow>
            </TableHeader>
            <TableBody>
              {query.data.items.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={columns.length + (actions ? 1 : 0)} className="py-10 text-center text-muted-foreground">
                    Nothing matches these filters.
                  </TableCell>
                </TableRow>
              ) : (
                query.data.items.map((row) => (
                  <TableRow key={rowKey(row)}>
                    {columns.map((c) => (
                      <TableCell key={c.header} className={c.className}>
                        {c.cell(row)}
                      </TableCell>
                    ))}
                    {actions && <TableCell className="text-right">{actions(row)}</TableCell>}
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </div>
      )}

      <Pagination page={page} total={query.data?.total ?? 0} pageSize={PAGE_SIZE} onPage={setPage} loading={query.isFetching} />
    </div>
  )
}
