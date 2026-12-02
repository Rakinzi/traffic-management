import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { api, type Paginated } from '@/lib/api'

interface Trip {
  _id: string
  date: string
  destination: string
  startMileage: number
  endMileage: number
  legs?: { start: string; end: string }[]
  car?: { name: string; plate: string; isActive: boolean } | null
  client?: { name: string } | null
}
type TripsPage = Paginated<Trip> & { totalMileage: number }

const PAGE_SIZE = 20

export default function MyTrips() {
  const [page, setPage] = useState(1)
  const { data, isPending, isError, refetch } = useQuery({
    queryKey: ['trips-mine', page],
    queryFn: () => api<TripsPage>(`/api/trips/mine?page=${page}&pageSize=${PAGE_SIZE}`),
  })
  const totalPages = Math.max(1, Math.ceil((data?.total ?? 0) / PAGE_SIZE))

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold">My trips</h1>
        {data && (
          <p className="text-sm text-muted-foreground">
            Total mileage travelled: <span className="font-mono font-medium text-foreground">{data.totalMileage.toLocaleString()} km</span>
          </p>
        )}
      </div>

      {isPending ? (
        <div role="status" aria-label="Loading" className="space-y-3">
          {[0, 1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-24 w-full" />
          ))}
        </div>
      ) : isError ? (
        <p role="alert" className="text-sm text-destructive">
          Could not load your trips.{' '}
          <Button variant="link" onClick={() => refetch()}>
            Try again
          </Button>
        </p>
      ) : data.items.length === 0 ? (
        <p className="text-muted-foreground">You have not recorded any trips yet.</p>
      ) : (
        <>
          <ul className="space-y-3">
            {data.items.map((t) => (
              <li key={t._id}>
                <Card>
                  <CardContent className="grid gap-1 text-sm sm:grid-cols-2">
                    <p className="font-mono font-semibold">{t.date.slice(0, 10)}</p>
                    <p className="sm:text-right">
                      {t.car ? `${t.car.name} ${t.car.plate}` : 'Unknown car'}{' '}
                      {t.car && !t.car.isActive && <Badge variant="secondary">Inactive car</Badge>}
                    </p>
                    <p>{t.destination}</p>
                    <p className="text-muted-foreground sm:text-right">
                      {t.legs?.map((l) => `${l.start}–${l.end}`).join(', ')}
                    </p>
                    <p className="font-mono text-muted-foreground">Closing mileage {t.endMileage.toLocaleString()}</p>
                    <p className="font-mono sm:text-right">{(t.endMileage - t.startMileage).toLocaleString()} km</p>
                  </CardContent>
                </Card>
              </li>
            ))}
          </ul>
          <div className="flex items-center justify-between text-sm text-muted-foreground">
            <span>
              Page {page} of {totalPages}
            </span>
            <div className="flex gap-2">
              <Button size="sm" variant="outline" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
                Previous
              </Button>
              <Button size="sm" variant="outline" disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)}>
                Next
              </Button>
            </div>
          </div>
        </>
      )}
    </div>
  )
}
