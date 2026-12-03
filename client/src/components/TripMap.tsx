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
interface Road {
  distanceKm: number
  path: [number, number][]
}

export function TripMap({
  destination,
  location,
  origin,
  layout = 'inline',
}: {
  destination: string
  location?: { lat: number; lon: number } | null
  origin?: { lat: number; lon: number } | null
  /** inline: a map with a caption under it. fill: the map fills its (positioned) parent with a legend over it. */
  layout?: 'inline' | 'fill'
}) {
  const lookup = useQuery({
    queryKey: ['place-lookup', destination],
    queryFn: () => api<Found>(`/api/places?${new URLSearchParams({ q: destination })}`),
    enabled: !location && destination.trim().length >= 3,
    staleTime: 60 * 60_000,
    retry: 1,
  })
  const road = useQuery({
    queryKey: ['trip-road', origin, location],
    queryFn: () =>
      api<Road>(
        `/api/route?${new URLSearchParams({ fromLat: String(origin!.lat), fromLon: String(origin!.lon), toLat: String(location!.lat), toLon: String(location!.lon) })}`,
      ),
    enabled: !!origin && !!location,
    staleTime: 60 * 60_000,
    retry: 1,
  })
  const guess = lookup.data?.items[0]
  const point = location ?? (guess ? { lat: guess.lat, lon: guess.lon } : null)

  if (!point) {
    if (lookup.isPending && !location && destination.trim().length >= 3 && lookup.fetchStatus !== 'idle') {
      return (
        <p role="status" className="text-sm text-muted-foreground">
          Finding the place on the map…
        </p>
      )
    }
    return <p className="text-sm text-muted-foreground">No map for this trip: the destination was typed in and could not be placed.</p>
  }
  const mapPath =
    origin && location
      ? (road.data?.path ??
        (road.isError
          ? ([
              [origin.lat, origin.lon],
              [point.lat, point.lon],
            ] as [number, number][])
          : undefined))
      : undefined
  if (layout === 'fill') {
    const note = !location
      ? 'Approximate: placed from the destination name'
      : origin
        ? road.data
          ? `Expected road, ${road.data.distanceKm} km`
          : road.isError
            ? 'Straight line (road route unavailable)'
            : ''
        : 'Destination as recorded, no start point'
    return (
      <div className="absolute inset-0">
        <SafeMap height="h-full" fallback={<MapUnavailable lat={point.lat} lon={point.lon} label={destination} link={false} />}>
          <MapView destination={{ ...point, label: destination }} origin={origin ?? undefined} path={mapPath} className="size-full" />
        </SafeMap>
        <p className="pointer-events-none absolute bottom-6 left-3 z-[500] flex max-w-[calc(100%-1.5rem)] flex-wrap items-center gap-x-4 gap-y-1 rounded-lg border bg-card px-3 py-2 text-sm shadow-md">
          {origin && (
            <span className="flex items-center gap-2">
              <span className="size-2.5 rounded-full bg-[#101010]" aria-hidden="true" /> Start
            </span>
          )}
          <span className="flex min-w-0 items-center gap-2">
            <span className="size-2.5 shrink-0 rounded-full bg-[#e82828]" aria-hidden="true" />
            <span className="truncate">{destination.split(',')[0]}</span>
          </span>
          {note && <span className="text-muted-foreground">{note}</span>}
        </p>
      </div>
    )
  }
  return (
    <figure className="space-y-2">
      <SafeMap fallback={<MapUnavailable lat={point.lat} lon={point.lon} label={destination} link={false} />}>
        <MapView
          destination={{ ...point, label: destination }}
          origin={origin ?? undefined}
          // The road if routing answered, otherwise a straight line, so a recorded start never shows without a link to the destination.
          path={
            origin && location
              ? (road.data?.path ??
                (road.isError
                  ? [
                      [origin.lat, origin.lon],
                      [point.lat, point.lon],
                    ]
                  : undefined))
              : undefined
          }
        />
      </SafeMap>
      <figcaption className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
        <span>
          {!location
            ? 'Approximate: placed from the destination name'
            : origin
              ? road.data
                ? `Expected road from the start point, ${road.data.distanceKm} km`
                : road.isError
                  ? 'Straight line from the start point (road route unavailable)'
                  : 'Start point and destination as recorded'
              : 'Destination as recorded. No start point was recorded.'}
        </span>
        <a
          href={osmLink(point.lat, point.lon)}
          target="_blank"
          rel="noreferrer"
          className="text-primary underline-offset-4 hover:underline"
        >
          Open in OpenStreetMap
        </a>
      </figcaption>
    </figure>
  )
}
