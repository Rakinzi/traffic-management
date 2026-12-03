import { keepPreviousData, useQuery } from '@tanstack/react-query'
import {
  ArrowRight,
  Calendar,
  Car,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  MapPin,
  Plus,
  Power,
  PowerOff,
  Route,
  Users,
  type LucideIcon,
} from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { BarChart } from '@/components/BarChart'
import { LoadingButton } from '@/components/LoadingButton'
import { NavButton } from '@/components/NavButton'
import { PageHeader } from '@/components/PageHeader'
import { Panel } from '@/components/Panel'
import { PlateChip } from '@/components/PlateChip'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { api } from '@/lib/api'
import { dayBars, monthBars, type DayPoint, type MonthPoint } from '@/lib/series'
import { changeLabel, dateTime, formatDay, MONTHS, shortDate } from '@/lib/format'
import { usePhone } from '@/lib/useMediaQuery'
import { cn } from '@/lib/utils'

interface TripRow {
  id: string
  date: string
  destination: string
  distance: number
  driver: { name: string }
  car: { name: string; plate: string; isActive: boolean }
}
interface AdminDashboard {
  period: string
  setup: { cars: boolean; drivers: boolean; trips: boolean }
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

const LONG_MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
]
const thisPeriod = () => new Date().toISOString().slice(0, 7)
/** "2026-12" moved by a number of months. */
const shift = (period: string, by: number) => {
  const [y, m] = period.split('-').map(Number)
  return new Date(Date.UTC(y, m - 1 + by, 1)).toISOString().slice(0, 7)
}
const monthLabel = (period: string, style: 'long' | 'short' = 'long') => {
  const [y, m] = period.split('-').map(Number)
  // Month names come from a fixed list: some browsers spell September "Sept" and others "Sep".
  const name = style === 'long' ? LONG_MONTHS[m - 1] : MONTHS[m - 1]
  return style === 'long' ? `${name} ${y}` : name
}
const num = (n: number) => n.toLocaleString('en-GB')

function MonthSwitcher({ period, onChange }: { period: string; onChange: (p: string) => void }) {
  const atLatest = period >= thisPeriod()
  return (
    <div className="flex items-center rounded-lg border bg-card">
      <Button variant="ghost" size="icon" className="size-9" aria-label="Previous month" onClick={() => onChange(shift(period, -1))}>
        <ChevronLeft />
      </Button>
      <span className="flex items-center gap-2 px-2 text-sm font-medium" aria-live="polite">
        <Calendar className="size-4 text-muted-foreground" aria-hidden="true" />
        {monthLabel(period)}
      </span>
      <Button
        variant="ghost"
        size="icon"
        className="size-9"
        aria-label="Next month"
        disabled={atLatest}
        onClick={() => onChange(shift(period, 1))}
      >
        <ChevronRight />
      </Button>
    </div>
  )
}

function StatCard({
  label,
  value,
  unit,
  icon: Icon,
  children,
}: {
  label: string
  value: string
  unit?: string
  icon: LucideIcon
  children: ReactNode
}) {
  return (
    <dl className="flex flex-col rounded-xl border bg-card p-5 max-md:rounded-none max-md:border-0 max-md:border-b max-md:bg-transparent max-md:px-0 max-md:py-4 max-md:odd:border-r max-md:odd:pr-5 max-md:even:pl-5">
      <div className="flex items-start justify-between gap-3">
        <dt className="text-sm text-muted-foreground">{label}</dt>
        <span className="grid size-9 place-items-center rounded-lg bg-muted text-muted-foreground max-md:hidden" aria-hidden="true">
          <Icon className="size-4" />
        </span>
      </div>
      <dd className="mt-3 flex items-baseline gap-1.5 text-3xl font-semibold tabular-nums max-md:mt-2 max-md:text-4xl">
        {value}
        {unit && <span className="text-base font-normal text-muted-foreground">{unit}</span>}
      </dd>
      <dd className="mt-4 border-t pt-3 text-sm text-muted-foreground max-md:mt-1 max-md:border-0 max-md:pt-0">{children}</dd>
    </dl>
  )
}

function SetupCard({ setup, counts }: { setup: AdminDashboard['setup']; counts: { cars: number; drivers: number } }) {
  const steps = [
    {
      done: setup.cars,
      title: 'Add your cars',
      text: 'Register each vehicle in service.',
      done_text: `${counts.cars} in the fleet`,
      to: '/admin/cars?add=1',
      cta: 'Add car',
    },
    {
      done: setup.drivers,
      title: 'Add drivers',
      text: 'Give drivers access to record trips.',
      done_text: `${counts.drivers} with access`,
      to: '/admin/drivers?add=1',
      cta: 'Add driver',
    },
    {
      done: setup.trips,
      title: 'First trip recorded',
      text: 'Completes when a driver logs a journey.',
      done_text: 'Trips are coming in',
      waiting: !setup.drivers ? 'Waiting on drivers' : 'Waiting for the first journey',
    },
  ]
  const done = steps.filter((s) => s.done).length
  return (
    <section
      aria-label="Set up your fleet"
      className="grid gap-5 rounded-xl border bg-card p-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)] lg:items-center lg:gap-8"
    >
      <div>
        <h2 className="text-lg font-semibold">Set up your fleet</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Add cars and drivers to start recording journeys. Stats and charts fill in automatically.
        </p>
        <div className="mt-4 flex items-center gap-3">
          <div
            role="progressbar"
            aria-valuemin={0}
            aria-valuemax={3}
            aria-valuenow={done}
            aria-label="Setup progress"
            className="h-1.5 flex-1 rounded-full bg-muted"
          >
            <div className="h-full rounded-full bg-primary transition-[width]" style={{ width: `${(done / 3) * 100}%` }} />
          </div>
          <span className="text-sm text-muted-foreground">{done} of 3 done</span>
        </div>
      </div>
      <ol className="grid gap-3 md:grid-cols-3">
        {steps.map((s, i) => (
          <li key={s.title} className="flex gap-3 rounded-lg border p-4">
            <span
              className={cn(
                'grid size-6 shrink-0 place-items-center rounded-full border text-xs',
                s.done ? 'border-transparent bg-primary text-primary-foreground' : 'border-dashed text-muted-foreground',
              )}
            >
              {s.done ? <Check className="size-3.5" aria-label="Done" /> : i + 1}
            </span>
            <div className="min-w-0 text-sm">
              <p className="font-medium">{s.title}</p>
              <p className="mt-0.5 text-muted-foreground">{s.done ? s.done_text : s.text}</p>
              {!s.done &&
                (s.to ? (
                  <Link
                    to={s.to}
                    className="mt-2 inline-flex items-center gap-1 font-medium text-primary underline-offset-4 hover:underline"
                  >
                    {s.cta} <ArrowRight className="size-3.5" aria-hidden="true" />
                  </Link>
                ) : (
                  <p className="mt-2 text-muted-foreground/80">{s.waiting}</p>
                ))}
            </div>
          </li>
        ))}
      </ol>
    </section>
  )
}

function Empty({ icon: Icon, title, children, dashed }: { icon: LucideIcon; title: string; children: ReactNode; dashed?: boolean }) {
  return (
    <div className={cn('flex items-center gap-3 rounded-xl p-4 text-sm', dashed && 'border border-dashed')}>
      <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-muted text-muted-foreground" aria-hidden="true">
        <Icon className="size-4" />
      </span>
      <div>
        <p className="font-medium">{title}</p>
        <p className="text-muted-foreground">{children}</p>
      </div>
    </div>
  )
}

export default function Dashboard() {
  const [picked, setPicked] = useState<string | null>(null)
  const period = picked ?? thisPeriod()
  const { data, isPending, isFetching, isError, refetch } = useQuery({
    queryKey: ['dashboard', 'admin', period],
    queryFn: () => api<AdminDashboard>(`/api/dashboard/admin${period === thisPeriod() ? '' : `?month=${period}`}`),
    placeholderData: keepPreviousData,
  })

  const phone = usePhone()
  const total = data?.daily.reduce((s, d) => s + d.distance, 0) ?? 0
  const setupDone = !!data && data.setup.cars && data.setup.drivers && data.setup.trips

  return (
    <div className="space-y-6">
      <PageHeader
        title="Dashboard"
        actions={
          <>
            <MonthSwitcher period={period} onChange={(p) => setPicked(p === thisPeriod() ? null : p)} />
            <span className="hidden items-center gap-2 md:flex">
              <NavButton to="/admin/drivers?add=1" variant="outline" size="lg">
                <Plus /> Add driver
              </NavButton>
              <NavButton to="/admin/cars?add=1" size="lg">
                <Plus /> Add car
              </NavButton>
            </span>
          </>
        }
      >
        Fleet activity overview
      </PageHeader>

      {isPending ? (
        <div role="status" aria-label="Loading" className="space-y-4">
          <Skeleton className="h-28" />
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {[0, 1, 2, 3].map((i) => (
              <Skeleton key={i} className="h-36" />
            ))}
          </div>
          <Skeleton className="h-72" />
        </div>
      ) : isError ? (
        <div role="alert" className="flex flex-wrap items-center gap-3 text-sm text-destructive">
          Could not load the dashboard.
          <LoadingButton variant="outline" onClick={() => refetch()}>
            Try again
          </LoadingButton>
        </div>
      ) : (
        <div className={cn('space-y-6 transition-opacity', isFetching && 'opacity-60')} aria-busy={isFetching}>
          {!setupDone && (
            <SetupCard
              setup={data.setup}
              counts={{ cars: data.cars.active + data.cars.inactive, drivers: data.drivers.active + data.drivers.inactive }}
            />
          )}

          <section
            aria-label="Fleet summary"
            className="grid grid-cols-2 gap-4 max-md:gap-0 max-md:border-t-2 max-md:border-foreground xl:grid-cols-4"
          >
            <StatCard label="Cars in service" value={String(data.cars.active)} icon={Car}>
              <Link
                to="/admin/cars"
                aria-label={`${data.cars.inactive} inactive cars`}
                className="flex items-center gap-2 underline-offset-4 hover:underline"
              >
                <span className="size-2 rounded-full bg-muted-foreground/40" aria-hidden="true" />
                {data.cars.inactive} inactive
              </Link>
            </StatCard>
            <StatCard label="Active drivers" value={String(data.drivers.active)} icon={Users}>
              <Link
                to="/admin/drivers"
                aria-label={`${data.drivers.inactive} inactive drivers`}
                className="flex items-center gap-2 underline-offset-4 hover:underline"
              >
                <span className="size-2 rounded-full bg-muted-foreground/40" aria-hidden="true" />
                {data.drivers.inactive} inactive
              </Link>
            </StatCard>
            <StatCard label="Distance this month" value={num(data.month.distance)} unit="km" icon={MapPin}>
              {data.month.trips === 0 && data.month.previousDistance === 0
                ? 'No trips yet'
                : changeLabel(data.month.distance, data.month.previousDistance)}
            </StatCard>
            <StatCard label="Trips this month" value={String(data.month.trips)} icon={Route}>
              {data.month.trips === 1 ? 'Journey recorded' : 'Journeys recorded'}
            </StatCard>
          </section>

          <div className="grid gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
            <Panel
              title="Distance by day"
              subtitle={`Kilometres driven, ${monthLabel(period)}`}
              action={
                <span className="rounded-full border px-2.5 py-1 text-xs font-medium tabular-nums max-md:border-0 max-md:px-0 max-md:text-sm max-md:font-normal max-md:text-muted-foreground">
                  {num(total)} km {phone ? 'this month' : 'total'}
                </span>
              }
            >
              <BarChart
                title={`Distance by day, ${monthLabel(period)}`}
                bars={dayBars(data.daily)}
                unit="km"
                emphasis="peak"
                empty="No trips this month yet. Daily distance will chart here."
                className="pt-2"
              />
            </Panel>
            <Panel
              title="Last 6 months"
              subtitle={`Monthly distance, ${monthLabel(data.monthly[0].month, 'short')} to ${monthLabel(data.monthly[data.monthly.length - 1].month, 'short')}`}
            >
              <BarChart
                title="Distance by month"
                bars={monthBars(data.monthly)}
                unit="km"
                emphasis="last"
                empty="No trips in 6 months. Monthly totals will chart here."
                className="pt-2"
              />
            </Panel>
          </div>

          <div className="grid gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
            <Panel
              title="Recent trips"
              subtitle="Latest journeys recorded by drivers"
              action={
                <Link
                  to="/admin/trips"
                  className="flex items-center gap-1 text-sm font-medium text-primary underline-offset-4 hover:underline"
                >
                  View all trips <ArrowRight className="size-3.5" aria-hidden="true" />
                </Link>
              }
            >
              {data.recentTrips.length === 0 ? (
                <div className="flex flex-col items-center gap-3 py-10 text-center">
                  <span className="grid size-14 place-items-center rounded-2xl bg-muted text-muted-foreground" aria-hidden="true">
                    <Route className="size-6" />
                  </span>
                  <div>
                    <p className="font-medium">No trips recorded yet</p>
                    <p className="text-sm text-muted-foreground">Journeys that drivers record will appear here, newest first.</p>
                  </div>
                  {!data.setup.drivers && (
                    <NavButton to="/admin/drivers?add=1" variant="outline">
                      <Plus /> Add driver
                    </NavButton>
                  )}
                </div>
              ) : phone ? (
                <ul className="divide-y">
                  {data.recentTrips.map((t) => (
                    <li key={t.id} className="space-y-2 py-4">
                      <div className="flex items-center justify-between gap-3">
                        <PlateChip plate={t.car.plate} spaced className="px-3 py-1 text-base" />
                        <span className="text-lg font-medium tabular-nums">
                          {num(t.distance)} <span className="text-sm font-normal text-muted-foreground">km</span>
                        </span>
                      </div>
                      <p className="text-lg font-semibold">{t.destination}</p>
                      <p className="text-muted-foreground">
                        {t.driver.name}, {t.car.name}, {shortDate(t.date)}
                      </p>
                    </li>
                  ))}
                </ul>
              ) : (
                <table className="w-full text-sm">
                  <thead className="hidden bg-muted/50 text-left text-muted-foreground md:table-header-group">
                    <tr>
                      <th className="px-3 py-2 font-medium">Driver</th>
                      <th className="px-3 py-2 font-medium">Car</th>
                      <th className="px-3 py-2 font-medium">Route</th>
                      <th className="px-3 py-2 font-medium">Date</th>
                      <th className="px-3 py-2 text-right font-medium">Distance</th>
                    </tr>
                  </thead>
                  <tbody className="max-md:divide-y">
                    {data.recentTrips.map((t) => (
                      <tr key={t.id} className="grid grid-cols-2 gap-x-3 gap-y-0.5 py-3 md:table-row md:border-t md:py-0">
                        <td className="order-1 font-medium md:table-cell md:px-3 md:py-3">{t.driver.name}</td>
                        <td className="order-4 text-muted-foreground md:table-cell md:px-3 md:py-3">
                          {t.car.name} <span className="font-mono text-xs">{t.car.plate}</span>
                        </td>
                        <td className="order-3 col-span-2 truncate md:table-cell md:max-w-56 md:px-3 md:py-3">{t.destination}</td>
                        <td className="order-5 text-right text-muted-foreground md:table-cell md:px-3 md:py-3 md:text-left">
                          {formatDay(t.date)}
                        </td>
                        <td className="order-2 text-right font-mono tabular-nums md:table-cell md:px-3 md:py-3">{num(t.distance)} km</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </Panel>

            <div className="space-y-4">
              <Panel title="Most driven this month" subtitle="Top cars by distance">
                {data.topCars.length === 0 ? (
                  <Empty icon={Car} title="No cars driven yet" dashed>
                    Rankings show once trips are logged.
                  </Empty>
                ) : phone ? (
                  <ul className="divide-y">
                    {data.topCars.map((c) => (
                      <li key={c.id} className="flex items-center gap-3 py-4">
                        <PlateChip plate={c.plate} spaced className="px-3 py-1 text-base" />
                        <span className="min-w-0 flex-1 truncate text-lg font-semibold">{c.name}</span>
                        <span className="shrink-0 text-lg font-medium tabular-nums">
                          {num(c.distance)} <span className="text-sm font-normal text-muted-foreground">km</span>
                        </span>
                      </li>
                    ))}
                  </ul>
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
                          <p className="shrink-0 font-mono text-sm tabular-nums">{num(c.distance)} km</p>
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

              <Panel title="Recent changes" subtitle="Status log for cars and drivers">
                {data.recentChanges.length === 0 ? (
                  <Empty icon={Clock} title="No status changes yet" dashed>
                    Deactivating a car or driver is logged here.
                  </Empty>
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
        </div>
      )}
    </div>
  )
}
