import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { Search } from 'lucide-react'
import { useState } from 'react'
import { CarFilter } from '@/components/CarFilter'
import { PageHeader } from '@/components/PageHeader'
import { Pagination } from '@/components/Pagination'
import { RetryMessage } from '@/components/RetryMessage'
import { TripRow } from '@/components/TripRow'
import { TripDetail, type Trip } from '@/components/TripDetail'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import { api, type Paginated } from '@/lib/api'

type TripsPage = Paginated<Trip> & { totalMileage: number }
const PAGE_SIZE = 20

export default function Trips() {
  const [page, setPage] = useState(1)
  const [q, setQ] = useState('')
  const [carId, setCarId] = useState('')
  const [selected, setSelected] = useState<Trip | null>(null)
  const { data, isPending, isFetching, isError, refetch } = useQuery({
    queryKey: ['trips-all', { page, q, carId }],
    queryFn: () => api<TripsPage>(`/api/trips?${new URLSearchParams({ page: String(page), pageSize: String(PAGE_SIZE), q, carId })}`),
    placeholderData: keepPreviousData,
  })

  return (
    <div className="space-y-6">
      <TripDetail trip={selected} onClose={() => setSelected(null)} />
      <PageHeader title="Trips">
        {data && (
          <>
            {q || carId ? 'Matching trips cover' : 'All drivers have covered'}{' '}
            <span className="font-mono font-medium text-foreground">{data.totalMileage.toLocaleString()} km</span>
          </>
        )}
      </PageHeader>

      <div className="flex flex-col gap-3 sm:flex-row">
        <div className="relative w-full sm:max-w-sm">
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
        <CarFilter
          endpoint="/api/trips/cars"
          value={carId}
          onChange={(id) => {
            setCarId(id)
            setPage(1)
          }}
          className="sm:max-w-xs"
        />
      </div>

      {isPending ? (
        <div role="status" aria-label="Loading" className="space-y-3">
          {[0, 1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-24 w-full" />
          ))}
        </div>
      ) : isError ? (
        <RetryMessage onRetry={refetch}>Could not load trips.</RetryMessage>
      ) : data.items.length === 0 ? (
        <p className="text-muted-foreground">{q || carId ? 'No trips match that search.' : 'No trips have been recorded yet.'}</p>
      ) : (
        <ul className="space-y-3">
          {data.items.map((t) => (
            <li key={t._id}>
              <TripRow
                trip={t}
                detail={`${t.driver?.name ?? 'Unknown driver'}, ${t.car ? `${t.car.name} ${t.car.plate}` : 'Unknown car'}`}
                onOpen={setSelected}
              />
            </li>
          ))}
        </ul>
      )}

      <Pagination page={page} total={data?.total ?? 0} pageSize={PAGE_SIZE} onPage={setPage} loading={isFetching} />
    </div>
  )
}
