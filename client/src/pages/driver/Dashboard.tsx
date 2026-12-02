import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { useAuth } from '@/auth/AuthProvider'
import { BarChart } from '@/components/BarChart'
import { LoadingButton } from '@/components/LoadingButton'
import { Panel } from '@/components/Panel'
import { Skeleton } from '@/components/ui/skeleton'
import { buttonVariants } from '@/components/ui/button'
import { api } from '@/lib/api'
import { km, shortDate } from '@/lib/format'
import { monthBars, type MonthPoint } from '@/lib/series'
import { cn } from '@/lib/utils'

interface DriverDashboard {
  month: { trips: number; distance: number }
  totalMileage: number
  monthly: MonthPoint[]
  recentTrips: {
    id: string
    date: string
    destination: string
    distance: number
    car: { name: string; plate: string }
  }[]
}

export default function Dashboard() {
  const { user } = useAuth()
  const { data, isPending, isError, refetch } = useQuery({
    queryKey: ['dashboard', 'driver'],
    queryFn: () => api<DriverDashboard>('/api/dashboard/driver'),
  })
  const firstName = user?.name.split(' ')[0] ?? ''

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <h1 className="text-2xl font-semibold">{`Hi, ${firstName}`}</h1>
        <Link to="/vehicles" className={cn(buttonVariants({ size: 'lg' }), 'h-12 w-full text-base sm:w-auto sm:px-8')}>
          Record journey
        </Link>
      </div>

      {isPending ? (
        <div role="status" aria-label="Loading" className="space-y-4">
          <Skeleton className="h-24" />
          <Skeleton className="h-64" />
        </div>
      ) : isError ? (
        <div role="alert" className="flex flex-wrap items-center gap-3 text-sm text-destructive">
          Could not load your trips.
          <LoadingButton variant="outline" onClick={() => refetch()}>
            Try again
          </LoadingButton>
        </div>
      ) : (
        <>
          <dl className="grid grid-cols-2 divide-x rounded-xl border bg-card">
            <div className="p-4 sm:p-5">
              <dt className="text-sm text-muted-foreground">This month</dt>
              <dd className="font-mono text-2xl font-medium tabular-nums">{km(data.month.distance)}</dd>
              <dd className="text-sm text-muted-foreground">
                {`${data.month.trips} ${data.month.trips === 1 ? 'trip' : 'trips'} this month`}
              </dd>
            </div>
            <div className="p-4 sm:p-5">
              <dt className="text-sm text-muted-foreground">All time</dt>
              <dd className="font-mono text-2xl font-medium tabular-nums">{km(data.totalMileage)}</dd>
              <dd className="text-sm text-muted-foreground">Total mileage</dd>
            </div>
          </dl>

          {data.monthly.some((m) => m.distance > 0) && (
            <Panel title="Your last 6 months">
              <BarChart title="Your distance by month" bars={monthBars(data.monthly)} unit="km" emphasis="last" className="pt-2" />
            </Panel>
          )}

          <Panel
            title="Recent trips"
            action={
              <Link to="/trips" className="text-sm text-primary underline-offset-4 hover:underline">
                All trips
              </Link>
            }
          >
            {data.recentTrips.length === 0 ? (
              <p className="py-6 text-sm text-muted-foreground">
                No journeys recorded yet. Choose Record journey to log your first one.
              </p>
            ) : (
              <ul className="divide-y">
                {data.recentTrips.map((t) => (
                  <li key={t.id} className="flex items-start justify-between gap-4 py-3">
                    <div className="min-w-0">
                      <p className="truncate font-medium">{t.destination}</p>
                      <p className="text-sm text-muted-foreground">
                        {t.car.name} <span className="font-mono">{t.car.plate}</span>
                      </p>
                    </div>
                    <div className="shrink-0 text-right">
                      <p className="font-mono tabular-nums">{km(t.distance)}</p>
                      <p className="text-sm text-muted-foreground">{shortDate(t.date)}</p>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </Panel>
        </>
      )}
    </div>
  )
}
