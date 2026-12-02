import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { Search } from 'lucide-react'
import { useState } from 'react'
import { Pagination } from '@/components/Pagination'
import { TripDetail, type Trip } from '@/components/TripDetail'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import { api, type Paginated } from '@/lib/api'

type TripsPage = Paginated<Trip> & { totalMileage: number }
const PAGE_SIZE = 20

export default function Trips() {
  const [page, setPage] = useState(1)
  const [q, setQ] = useState('')
  const [selected, setSelected] = useState<Trip | null>(null)
  const { data, isPending, isError, refetch } = useQuery({
    queryKey: ['trips-all', { page, q }],
    queryFn: () => api<TripsPage>(`/api/trips?${new URLSearchParams({ page: String(page), pageSize: String(PAGE_SIZE), q })}`),
    placeholderData: keepPreviousData,
  })

  return (
    <div className="space-y-6">
      <TripDetail trip={selected} onClose={() => setSelected(null)} />
      <div>
        <h1 className="text-2xl font-semibold">Trips</h1>
        {data && (
          <p className="text-sm text-muted-foreground">
            {q ? 'Matching trips cover' : 'All drivers have covered'}{' '}
            <span className="font-mono font-medium text-foreground">{data.totalMileage.toLocaleString()} km</span>
          </p>
        )}
      </div>

      <div className="relative max-w-sm">
        <Search aria-hidden className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          type="search"
          aria-label="Search trips"
          placeholder="Search by destination"
          className="pl-9"
          value={q}
          onChange={(e) => {
            setQ(e.target.value)
            setPage(1)
          }}
        />
      </div>

      {isPending ? (
        <div role="status" aria-label="Loading" className="space-y-3">
          {[0, 1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-24 w-full" />
          ))}
        </div>
      ) : isError ? (
        <p role="alert" className="text-sm text-destructive">
          Could not load trips.{' '}
          <Button variant="link" onClick={() => refetch()}>
            Try again
          </Button>
        </p>
      ) : data.items.length === 0 ? (
        <p className="text-muted-foreground">{q ? 'No trips match that search.' : 'No trips have been recorded yet.'}</p>
      ) : (
        <ul className="space-y-3">
          {data.items.map((t) => (
            <li key={t._id}>
              <button
                type="button"
                onClick={() => setSelected(t)}
                className="block w-full rounded-xl text-left outline-none transition-shadow hover:shadow-md focus-visible:ring-2 focus-visible:ring-ring"
              >
                <Card>
                  <CardContent className="grid gap-1 text-sm sm:grid-cols-[8rem_1fr_auto] sm:items-center sm:gap-4">
                    <p className="font-mono font-semibold">{t.date.slice(0, 10)}</p>
                    <div className="min-w-0">
                      <p className="truncate font-medium">{t.destination}</p>
                      <p className="truncate text-muted-foreground">
                        {t.driver?.name ?? 'Unknown driver'}, {t.car ? `${t.car.name} ${t.car.plate}` : 'Unknown car'}
                      </p>
                    </div>
                    <p className="font-mono sm:text-right">{(t.endMileage - t.startMileage).toLocaleString()} km</p>
                  </CardContent>
                </Card>
              </button>
            </li>
          ))}
        </ul>
      )}

      <Pagination page={page} total={data?.total ?? 0} pageSize={PAGE_SIZE} onPage={setPage} />
    </div>
  )
}
