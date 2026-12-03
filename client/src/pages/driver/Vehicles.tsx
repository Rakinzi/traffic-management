import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { Search } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { CarCard, type CarWithUsage } from '@/components/CarCard'
import { Pagination } from '@/components/Pagination'
import { PageHeader } from '@/components/PageHeader'
import { RetryMessage } from '@/components/RetryMessage'
import { PlateChip } from '@/components/PlateChip'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import { api, type Paginated } from '@/lib/api'
import { relativeDay } from '@/lib/format'
import { usePhone } from '@/lib/useMediaQuery'

const PAGE_SIZE = 10

export default function Vehicles() {
  const phone = usePhone()
  const [page, setPage] = useState(1)
  const [q, setQ] = useState('')
  const { data, isPending, isFetching, isError, refetch } = useQuery({
    queryKey: ['cars-available', { page, q }],
    queryFn: () =>
      api<Paginated<CarWithUsage>>(`/api/cars/available?${new URLSearchParams({ page: String(page), pageSize: String(PAGE_SIZE), q })}`),
    placeholderData: keepPreviousData,
  })

  return (
    <div className="space-y-6">
      <PageHeader title="Select a vehicle">Pick the car you are using to record a journey.</PageHeader>

      <div className="relative max-w-sm">
        <Search aria-hidden className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          type="search"
          aria-label="Search vehicles"
          placeholder="Search by name or plate"
          className="pl-9"
          value={q}
          onChange={(e) => {
            setQ(e.target.value)
            setPage(1)
          }}
        />
      </div>

      {isPending ? (
        <div role="status" aria-label="Loading" className="grid grid-cols-1 gap-3 sm:grid-cols-2 md:grid-cols-3 md:gap-4 lg:grid-cols-4">
          {Array.from({ length: 8 }, (_, i) => (
            <Skeleton key={i} className="h-28 sm:h-72" />
          ))}
        </div>
      ) : isError ? (
        <RetryMessage onRetry={refetch}>Could not load vehicles.</RetryMessage>
      ) : data.items.length === 0 ? (
        <p className="text-muted-foreground">{q ? 'No vehicles match that search.' : 'No vehicles are available right now.'}</p>
      ) : phone ? (
        <>
          <ul className="divide-y border-b">
            {data.items.map((c) => (
              <li key={c._id} className="relative flex items-center gap-4 py-4">
                <PlateChip plate={c.plate} spaced className="shrink-0 px-3 py-1 text-base" />
                <div className="min-w-0 flex-1">
                  <Link to={`/trips/new?car=${c._id}`} className="block truncate text-lg font-semibold after:absolute after:inset-0">
                    {c.name}
                  </Link>
                  <p className="text-muted-foreground">{c.lastTripAt ? `Driven ${relativeDay(c.lastTripAt)}` : 'Not driven yet'}</p>
                  <p className="font-medium tabular-nums">
                    {c.currentMileage.toLocaleString()} <span className="text-sm font-normal text-muted-foreground">km</span>
                  </p>
                </div>
                <Link
                  to={`/vehicles/${c._id}`}
                  aria-label={`Details for ${c.name}`}
                  className="relative z-10 -mr-2 px-2 py-3 font-medium text-muted-foreground"
                >
                  Details
                </Link>
              </li>
            ))}
          </ul>
          <p className="text-muted-foreground">Tap a car to record a journey with it.</p>
        </>
      ) : (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 md:grid-cols-3 md:gap-4 lg:grid-cols-4">
          {data.items.map((c) => (
            <CarCard key={c._id} car={c} to={`/trips/new?car=${c._id}`} detailsTo={`/vehicles/${c._id}`} />
          ))}
        </div>
      )}

      <Pagination page={page} total={data?.total ?? 0} pageSize={PAGE_SIZE} onPage={setPage} loading={isFetching} />
    </div>
  )
}
