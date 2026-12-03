import { useQuery } from '@tanstack/react-query'
import { ArrowLeft } from 'lucide-react'
import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import type { Car } from '@/components/admin/CarFormDialog'
import { StatusBadge } from '@/components/admin/StatusBadge'
import { CarPhoto } from '@/components/CarPhoto'
import { PlateChip } from '@/components/PlateChip'
import { TripDetail, type Trip } from '@/components/TripDetail'
import { buttonVariants } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { api } from '@/lib/api'
import { formatDay } from '@/lib/format'

interface Summary {
  car: Car
  stats: { trips: number; totalKm: number; lastTripAt: string | null }
  recentTrips: Trip[]
}

/** One car: photo, odometer, how much it has been used, and its latest trips. Drivers see only their own trips. */
export default function CarDetail({ mode }: { mode: 'driver' | 'admin' }) {
  const { id } = useParams()
  const admin = mode === 'admin'
  const back = admin ? { to: '/admin/cars', label: 'All cars' } : { to: '/vehicles', label: 'All vehicles' }
  const [selected, setSelected] = useState<Trip | null>(null)
  const { data, isPending, isError } = useQuery({
    queryKey: ['car-summary', id],
    queryFn: () => api<Summary>(`/api/cars/${id}/summary`),
  })

  const backLink = (
    <Link to={back.to} className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
      <ArrowLeft className="size-4" aria-hidden /> {back.label}
    </Link>
  )

  if (isPending) {
    return (
      <div role="status" aria-label="Loading" className="space-y-6">
        {backLink}
        <div className="grid gap-6 md:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
          <Skeleton className="aspect-[4/3] w-full" />
          <div className="space-y-4">
            <Skeleton className="h-8 w-2/3" />
            <Skeleton className="h-5 w-1/3" />
            <Skeleton className="h-24 w-full" />
          </div>
        </div>
      </div>
    )
  }
  if (isError) {
    return (
      <div className="space-y-4">
        {backLink}
        <p role="alert" className="text-sm text-destructive">
          We could not find that car. It may have been removed from the fleet.
        </p>
      </div>
    )
  }

  const { car, stats, recentTrips } = data
  return (
    <div className="space-y-8">
      {backLink}

      <div className="grid gap-6 md:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] md:gap-8">
        <CarPhoto car={car} className="aspect-[4/3] w-full rounded-xl" />

        <div className="flex flex-col gap-5">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <PlateChip plate={car.plate} />
              {admin && <StatusBadge active={car.isActive} />}
            </div>
            <h1 className="text-2xl font-semibold leading-tight">{car.name}</h1>
            <p className="font-mono text-lg">{car.currentMileage.toLocaleString()} km</p>
            <p className="text-sm text-muted-foreground">Current odometer reading</p>
          </div>

          <dl role="group" aria-label="Usage" className="grid grid-cols-3 divide-x rounded-lg border">
            <div className="space-y-1 p-3">
              <dt className="text-xs text-muted-foreground">Trips</dt>
              <dd className="font-mono text-sm font-medium">{stats.trips.toLocaleString()}</dd>
            </div>
            <div className="space-y-1 p-3">
              <dt className="text-xs text-muted-foreground">Distance</dt>
              <dd className="font-mono text-sm font-medium">{stats.totalKm.toLocaleString()} km</dd>
            </div>
            <div className="space-y-1 p-3">
              <dt className="text-xs text-muted-foreground">Last driven</dt>
              <dd className="font-mono text-sm font-medium">{stats.lastTripAt ? formatDay(stats.lastTripAt) : 'Not driven yet'}</dd>
            </div>
          </dl>

          {!admin && car.isActive && (
            <Link to={`/trips/new?car=${car._id}`} className={buttonVariants({ size: 'lg', className: 'w-full md:w-auto md:self-start' })}>
              Record journey
            </Link>
          )}
        </div>
      </div>

      <section className="space-y-3">
        <h2 className="text-lg font-semibold">{admin ? 'Recent trips' : 'Your recent trips in this car'}</h2>
        {recentTrips.length === 0 ? (
          <p className="text-muted-foreground">
            {admin ? 'No trips have been recorded in this car.' : 'You have not driven this car yet.'}
          </p>
        ) : (
          <ul className="divide-y rounded-lg border bg-card">
            {recentTrips.map((t) => (
              <li key={t._id}>
                <button
                  type="button"
                  onClick={() => setSelected({ ...t, car: t.car ?? { name: car.name, plate: car.plate, isActive: car.isActive } })}
                  className="flex w-full items-center justify-between gap-4 p-4 text-left hover:bg-muted/50 focus-visible:bg-muted/50 focus-visible:outline-none"
                >
                  <span className="min-w-0">
                    <span className="block truncate font-medium">{t.destination}</span>
                    <span className="block text-sm text-muted-foreground">
                      <span className="font-mono">{formatDay(t.date)}</span>
                      {admin && t.driver ? `, ${t.driver.name}` : ''}
                    </span>
                  </span>
                  <span className="shrink-0 font-mono text-sm">{(t.endMileage - t.startMileage).toLocaleString()} km</span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      <TripDetail trip={selected} onClose={() => setSelected(null)} />
    </div>
  )
}
