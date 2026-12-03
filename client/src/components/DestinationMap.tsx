import { Navigation } from 'lucide-react'
import { useEffect, useState } from 'react'
import { LoadingButton } from '@/components/LoadingButton'
import { Button } from '@/components/ui/button'
import { MapUnavailable, MapView, SafeMap } from '@/components/SafeMap'
import { api, ApiError } from '@/lib/api'
import type { Place } from './DestinationInput'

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
export function DestinationMap({ place, onUseDistance, onOrigin }: { place: Place; onUseDistance: (km: number) => void; onOrigin?: (o: { lat: number; lon: number }) => void }) {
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
        const here = { lat: pos.coords.latitude, lon: pos.coords.longitude }
        setOrigin(here)
        onOrigin?.(here)
      },
      (err) => {
        setLocating(false)
        setError(locationMessage(err.code))
      },
      { timeout: 10_000, maximumAge: 60_000 },
    )
  }

  // If this site is already allowed to see the location, use it straight away: the start of the trip is saved with it.
  useEffect(() => {
    if (!('geolocation' in navigator) || !navigator.permissions?.query) return
    let cancelled = false
    navigator.permissions
      .query({ name: 'geolocation' })
      .then((p) => !cancelled && p.state === 'granted' && locate())
      .catch(() => {})
    return () => {
      cancelled = true
    }
    // Once, when the map first appears.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  return (
    <div className="space-y-3">
      <SafeMap fallback={<MapUnavailable lat={place.lat} lon={place.lon} label={place.label} />}>
        <MapView destination={place} origin={origin ?? undefined} path={route?.path} />
      </SafeMap>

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
