import { Navigation } from 'lucide-react'
import { lazy, Suspense, useEffect, useState } from 'react'
import { LoadingButton } from '@/components/LoadingButton'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { api, ApiError } from '@/lib/api'
import type { Place } from './DestinationInput'

// Leaflet is loaded only when a destination is chosen, so the rest of the app stays light.
const MapView = lazy(() => import('./MapView'))

interface Route {
  distanceKm: number
  durationMin: number
  path: [number, number][]
}

const locationMessage = (code?: number) =>
  code === 1
    ? 'Location is blocked. Allow location for this site in your browser settings to see the route.'
    : 'Could not find your location. You can still enter the mileage yourself.'

/** Where we are going on a map, plus the road distance from where we are if the device shares its location. */
export function DestinationMap({ place, onUseDistance }: { place: Place; onUseDistance: (km: number) => void }) {
  const [origin, setOrigin] = useState<{ lat: number; lon: number } | null>(null)
  const [route, setRoute] = useState<Route | null>(null)
  const [locating, setLocating] = useState(false)
  const [error, setError] = useState<string | null>(null)

  // A different destination invalidates the old route.
  useEffect(() => {
    setRoute(null)
    setError(null)
  }, [place.lat, place.lon])

  useEffect(() => {
    if (!origin) return
    let stale = false
    api<Route>(`/api/route?${new URLSearchParams({ fromLat: String(origin.lat), fromLon: String(origin.lon), toLat: String(place.lat), toLon: String(place.lon) })}`)
      .then((r) => !stale && setRoute(r))
      .catch((err) => !stale && setError(err instanceof ApiError ? err.message : 'Could not reach the server.'))
    return () => {
      stale = true
    }
  }, [origin, place.lat, place.lon])

  function locate() {
    setError(null)
    setLocating(true)
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocating(false)
        setOrigin({ lat: pos.coords.latitude, lon: pos.coords.longitude })
      },
      (err) => {
        setLocating(false)
        setError(locationMessage(err.code))
      },
      { timeout: 10_000, maximumAge: 60_000 },
    )
  }

  return (
    <div className="space-y-3">
      <Suspense fallback={<Skeleton className="h-56 w-full sm:h-72" />}>
        <MapView destination={place} origin={origin ?? undefined} path={route?.path} />
      </Suspense>

      {route ? (
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 rounded-lg border bg-card p-3 text-sm">
          <p>
            <span className="font-mono font-medium tabular-nums">{route.distanceKm} km</span> by road, about {route.durationMin} min
          </p>
          <div className="flex flex-wrap gap-2 sm:ml-auto">
            <Button type="button" variant="outline" size="sm" onClick={() => onUseDistance(route.distanceKm)}>
              Use for end mileage: one way
            </Button>
            <Button type="button" variant="outline" size="sm" onClick={() => onUseDistance(Math.round(route.distanceKm * 2 * 10) / 10)}>
              Use for end mileage: return
            </Button>
          </div>
        </div>
      ) : (
        'geolocation' in navigator && (
          <LoadingButton type="button" variant="outline" loading={locating || (!!origin && !error)} onClick={locate}>
            <Navigation /> Show route from my location
          </LoadingButton>
        )
      )}
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
    </div>
  )
}
