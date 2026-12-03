import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import { useEffect, useRef } from 'react'
import { addBaseLayer } from '@/lib/mapTiles'

export interface LatLon {
  lat: number
  lon: number
}

const dot = (cls: string) => L.divIcon({ className: '', html: `<span class="${cls}"></span>`, iconSize: [20, 20], iconAnchor: [10, 10] })
// Drawn with CSS so no marker image files are needed.
const destinationIcon = dot('block size-5 rounded-full border-[3px] border-white bg-[#e82828] shadow-md')
const originIcon = dot('block size-4 m-0.5 rounded-full border-[3px] border-white bg-[#101010] shadow-md')

/** OpenStreetMap tiles via Leaflet: the destination, optionally where you are and the road between. */
export default function MapView({
  destination,
  origin,
  path,
  className,
}: {
  destination: LatLon & { label: string }
  origin?: LatLon
  path?: [number, number][]
  /** Replaces the default size and border, e.g. to fill a panel. */
  className?: string
}) {
  const el = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!el.current) return
    const map = L.map(el.current, {
      scrollWheelZoom: false,
      // One-finger drag would hijack scrolling the form on a phone; pinch still zooms.
      dragging: !L.Browser.mobile,
    })
    addBaseLayer(map)

    const target: [number, number] = [destination.lat, destination.lon]
    L.marker(target, { icon: destinationIcon, title: destination.label }).addTo(map)
    const points: [number, number][] = [target]
    if (origin) {
      const from: [number, number] = [origin.lat, origin.lon]
      L.marker(from, { icon: originIcon, title: 'Start' }).addTo(map)
      points.push(from)
    }
    if (path?.length) {
      L.polyline(path, { color: '#e82828', weight: 4, opacity: 0.85 }).addTo(map)
      points.push(...path)
    }
    if (points.length > 1) map.fitBounds(L.latLngBounds(points), { padding: [28, 28] })
    else map.setView(target, 14)

    // Inside a dialog the box can still be animating to its size when the map is made; re-measure once it settles.
    const settle = setTimeout(() => map.invalidateSize(), 250)

    return () => {
      clearTimeout(settle)
      map.remove()
    }
  }, [destination.lat, destination.lon, destination.label, origin?.lat, origin?.lon, path])

  return (
    <div
      ref={el}
      role="img"
      aria-label={`Map showing ${destination.label}`}
      className={className ?? 'h-56 w-full overflow-hidden rounded-lg border sm:h-72'}
    />
  )
}
