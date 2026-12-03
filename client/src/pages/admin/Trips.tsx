import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { Search } from 'lucide-react'
import { useState } from 'react'
import { CarFilter } from '@/components/CarFilter'
import { PageHeader } from '@/components/PageHeader'
import { Pagination } from '@/components/Pagination'
import { RetryMessage } from '@/components/RetryMessage'
import { TripList } from '@/components/TripList'
import { TripDetail, type Trip } from '@/components/TripDetail'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import { api, type Paginated } from '@/lib/api'

type TripsPage = Paginated<Trip> & { totalMileage: number }
const PAGE_SIZE = 10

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
            {data.total} {data.total === 1 ? 'trip' : 'trips'} {q || carId ? 'match' : 'recorded'}, {data.totalMileage.toLocaleString()} km
            in total.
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
        <TripList
          trips={data.items}
          detail={(t) => `${t.driver?.name ?? 'Unknown driver'}, ${t.car?.name ?? 'Unknown car'}`}
          onOpen={setSelected}
        />
      )}

      <Pagination page={page} total={data?.total ?? 0} pageSize={PAGE_SIZE} onPage={setPage} loading={isFetching} />
    </div>
  )
}
