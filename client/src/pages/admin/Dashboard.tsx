import { useQuery } from '@tanstack/react-query'
import { Power, PowerOff } from 'lucide-react'
import { Link } from 'react-router-dom'
import { BarChart } from '@/components/BarChart'
import { LoadingButton } from '@/components/LoadingButton'
import { Panel } from '@/components/Panel'
import { Skeleton } from '@/components/ui/skeleton'
import { api } from '@/lib/api'
import { dayBars, monthBars, type DayPoint, type MonthPoint } from '@/lib/series'
import { changeLabel, dateTime, km, shortDate } from '@/lib/format'

interface TripRow {
  id: string
  date: string
  destination: string
  distance: number
  driver: { name: string }
  car: { name: string; plate: string; isActive: boolean }
}
interface AdminDashboard {
  cars: { active: number; inactive: number }
  drivers: { active: number; inactive: number }
  month: { trips: number; distance: number; previousDistance: number }
  daily: DayPoint[]
  monthly: MonthPoint[]
  topCars: { id: string; name: string; plate: string; isActive: boolean; trips: number; distance: number }[]
  recentTrips: TripRow[]
  recentChanges: {
    id: string
    entityType: 'car' | 'user'
    entityName: string
    active: boolean
    reason: string | null
    at: string
    changedBy: { name: string }
  }[]
}

const monthName = new Date().toLocaleDateString('en-GB', { month: 'long', year: 'numeric' })

function Stat({ label, value, children }: { label: string; value: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-1 p-4 sm:p-5">
      <dt className="text-sm text-muted-foreground">{label}</dt>
      <dd className="font-mono text-2xl font-medium tabular-nums">{value}</dd>
      <dd className="text-sm text-muted-foreground">{children}</dd>
    </div>
  )
}

export default function Dashboard() {
  const { data, isPending, isError, refetch } = useQuery({
    queryKey: ['dashboard', 'admin'],
    queryFn: () => api<AdminDashboard>('/api/dashboard/admin'),
  })

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold">Dashboard</h1>
        <p className="text-sm text-muted-foreground">{monthName}</p>
      </div>

      {isPending ? (
        <div role="status" aria-label="Loading" className="space-y-4">
          <Skeleton className="h-28" />
          <div className="grid gap-4 md:grid-cols-[minmax(0,1fr)_17rem] lg:grid-cols-[minmax(0,1fr)_22rem]">
            <Skeleton className="h-80" />
            <Skeleton className="h-80" />
          </div>
        </div>
      ) : isError ? (
        <div role="alert" className="flex flex-wrap items-center gap-3 text-sm text-destructive">
          Could not load the dashboard.
          <LoadingButton variant="outline" onClick={() => refetch()}>
            Try again
          </LoadingButton>
        </div>
      ) : (
        <>
          <section aria-label="Fleet summary" className="rounded-xl border bg-card">
            <dl className="grid grid-cols-2 divide-x divide-y md:grid-cols-4 md:divide-y-0 max-md:[&>div:nth-child(odd)]:border-l-0">
              <Stat label="Cars in service" value={String(data.cars.active)}>
                <Link
                  to="/admin/cars"
                  aria-label={`${data.cars.inactive} inactive cars`}
                  className="underline-offset-4 hover:underline"
                >
                  {data.cars.inactive} inactive
                </Link>
              </Stat>
              <Stat label="Active drivers" value={String(data.drivers.active)}>
                <Link
                  to="/admin/drivers"
                  aria-label={`${data.drivers.inactive} inactive drivers`}
                  className="underline-offset-4 hover:underline"
                >
                  {data.drivers.inactive} inactive
                </Link>
              </Stat>
              <Stat label="Distance this month" value={km(data.month.distance)}>
                {changeLabel(data.month.distance, data.month.previousDistance)}
              </Stat>
              <Stat label="Trips this month" value={String(data.month.trips)}>
                {data.month.trips === 1 ? 'Journey recorded' : 'Journeys recorded'}
              </Stat>
            </dl>
          </section>

          <div className="grid gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
            <Panel title="Distance by day">
              <BarChart
                title="Distance by day this month"
                bars={dayBars(data.daily)}
                unit="km"
                emphasis="peak"
                empty="No trips this month yet. Daily distance will chart here."
                className="pt-2"
              />
            </Panel>
            <Panel title="Last 6 months">
              <BarChart
                title="Distance by month"
                bars={monthBars(data.monthly)}
                unit="km"
                emphasis="last"
                empty="No trips in the last 6 months."
                className="pt-2"
              />
            </Panel>
          </div>

          <div className="grid gap-4 md:grid-cols-[minmax(0,1fr)_17rem] lg:grid-cols-[minmax(0,1fr)_22rem]">
            <Panel title="Recent trips">
              {data.recentTrips.length === 0 ? (
                <p className="py-6 text-sm text-muted-foreground">
                  No trips recorded yet. Journeys that drivers record will appear here.
                </p>
              ) : (
                <ul className="divide-y">
                  {data.recentTrips.map((t) => (
                    <li key={t.id} className="flex items-start justify-between gap-4 py-3">
                      <div className="min-w-0">
                        <p className="truncate font-medium">{t.destination}</p>
                        <p className="flex flex-wrap gap-x-2 text-sm text-muted-foreground">
                          <span>{t.driver.name}</span>
                          <span className="font-mono">{t.car.plate}</span>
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

            <div className="space-y-4">
              <Panel title="Most driven this month">
                {data.topCars.length === 0 ? (
                  <p className="py-6 text-sm text-muted-foreground">No cars driven this month yet.</p>
                ) : (
                  <ol className="space-y-3 pt-1">
                    {data.topCars.map((c, i) => (
                      <li key={c.id}>
                        <div className="flex items-baseline justify-between gap-3">
                          <p className="min-w-0 truncate text-sm font-medium">
                            {c.name}
                            {!c.isActive && (
                              <span className="ml-2 rounded-full bg-muted px-2 py-0.5 text-xs font-normal text-muted-foreground">
                                Inactive
                              </span>
                            )}
                          </p>
                          <p className="shrink-0 font-mono text-sm tabular-nums">{km(c.distance)}</p>
                        </div>
                        <div className="mt-1.5 h-1.5 rounded-full bg-muted" aria-hidden="true">
                          <div
                            className={i === 0 ? 'h-full rounded-full bg-primary' : 'h-full rounded-full bg-foreground/60'}
                            style={{ width: `${Math.max(4, Math.round((c.distance / data.topCars[0].distance) * 100))}%` }}
                          />
                        </div>
                      </li>
                    ))}
                  </ol>
                )}
              </Panel>

              <Panel title="Recent changes">
                {data.recentChanges.length === 0 ? (
                  <p className="py-6 text-sm text-muted-foreground">
                    No status changes yet. Deactivating a car or driver is logged here.
                  </p>
                ) : (
                  <ul className="divide-y">
                    {data.recentChanges.map((c) => {
                      const Icon = c.active ? Power : PowerOff
                      return (
                        <li key={c.id} className="flex gap-3 py-3">
                          <span className="mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-full bg-muted text-muted-foreground">
                            <Icon className="size-3.5" aria-hidden="true" />
                          </span>
                          <div className="min-w-0 text-sm">
                            <p>{`${c.entityName} ${c.active ? 'reactivated' : 'deactivated'} by ${c.changedBy.name}`}</p>
                            {c.reason && <p className="text-muted-foreground">{c.reason}</p>}
                            <p className="text-xs text-muted-foreground">{dateTime(c.at)}</p>
                          </div>
                        </li>
                      )
                    })}
                  </ul>
                )}
              </Panel>
            </div>
          </div>
        </>
      )}
    </div>
  )
}
