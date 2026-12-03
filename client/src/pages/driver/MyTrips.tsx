import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { TripDetail, type Trip } from '@/components/TripDetail'
import { Pagination } from '@/components/Pagination'
import { PageHeader } from '@/components/PageHeader'
import { RetryMessage } from '@/components/RetryMessage'
import { TripRow, carLabel } from '@/components/TripRow'
import { Skeleton } from '@/components/ui/skeleton'
import { api, type Paginated } from '@/lib/api'

type TripsPage = Paginated<Trip> & { totalMileage: number }

const PAGE_SIZE = 20

export default function MyTrips() {
  const [page, setPage] = useState(1)
  const [selected, setSelected] = useState<Trip | null>(null)
  const { data, isPending, isFetching, isError, refetch } = useQuery({
    queryKey: ['trips-mine', page],
    placeholderData: keepPreviousData,
    queryFn: () => api<TripsPage>(`/api/trips/mine?page=${page}&pageSize=${PAGE_SIZE}`),
  })

  return (
    <div className="space-y-6">
      <TripDetail trip={selected} onClose={() => setSelected(null)} />
      <PageHeader title="My trips">
        {data && (
          <>
            Total mileage travelled: <span className="font-mono font-medium text-foreground">{data.totalMileage.toLocaleString()} km</span>
          </>
        )}
      </PageHeader>

      {isPending ? (
        <div role="status" aria-label="Loading" className="space-y-3">
          {[0, 1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-24 w-full" />
          ))}
        </div>
      ) : isError ? (
        <RetryMessage onRetry={refetch}>Could not load your trips.</RetryMessage>
      ) : data.items.length === 0 ? (
        <p className="text-muted-foreground">You have not recorded any trips yet.</p>
      ) : (
        <>
          <ul className="space-y-3">
            {data.items.map((t) => (
              <li key={t._id}>
                <TripRow trip={t} detail={carLabel(t.car)} onOpen={setSelected} />
              </li>
            ))}
          </ul>
          <Pagination page={page} total={data?.total ?? 0} pageSize={PAGE_SIZE} onPage={setPage} loading={isFetching} />
        </>
      )}
    </div>
  )
}
