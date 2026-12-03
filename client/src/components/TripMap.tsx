import { useQuery } from '@tanstack/react-query'
import { MapUnavailable, MapView, SafeMap } from '@/components/SafeMap'
import { api } from '@/lib/api'
import { osmLink } from '@/lib/mapTiles'

interface Found {
  items: { label: string; lat: number; lon: number }[]
}

/**
 * Where a trip went. Trips recorded with a point show it exactly; older ones have only the destination text, so the
 * place is looked up from the name and marked approximate. If neither works the dialog says so instead of showing nothing.
 */
export function TripMap({ destination, location }: { destination: string; location?: { lat: number; lon: number } | null }) {
  const lookup = useQuery({
    queryKey: ['place-lookup', destination],
    queryFn: () => api<Found>(`/api/places?${new URLSearchParams({ q: destination })}`),
    enabled: !location && destination.trim().length >= 3,
    staleTime: 60 * 60_000,
    retry: 1,
  })
  const guess = lookup.data?.items[0]
  const point = location ?? (guess ? { lat: guess.lat, lon: guess.lon } : null)

  if (!point) {
    if (lookup.isPending && !location && destination.trim().length >= 3 && lookup.fetchStatus !== 'idle') {
      return <p role="status" className="text-sm text-muted-foreground">Finding the place on the map…</p>
    }
    return <p className="text-sm text-muted-foreground">No map for this trip: the destination was typed in and could not be placed.</p>
  }
  return (
    <figure className="space-y-2">
      <SafeMap fallback={<MapUnavailable lat={point.lat} lon={point.lon} label={destination} link={false} />}>
        <MapView destination={{ ...point, label: destination }} />
      </SafeMap>
      <figcaption className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
        <span>{location ? 'Destination as recorded' : 'Approximate: placed from the destination name'}</span>
        <a href={osmLink(point.lat, point.lon)} target="_blank" rel="noreferrer" className="text-primary underline-offset-4 hover:underline">
          Open in OpenStreetMap
        </a>
      </figcaption>
    </figure>
  )
}
