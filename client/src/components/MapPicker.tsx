import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import { useEffect, useRef } from 'react'
import { addBaseLayer } from '@/lib/mapTiles'
import type { LatLon } from './MapView'

// Harare, where the fleet works, so the picker opens somewhere useful when there is no pin yet.
const START: [number, number] = [-17.83, 31.05]
const pin = L.divIcon({
  className: '',
  html: '<span class="block size-6 rounded-full border-[3px] border-white bg-[#e82828] shadow-md"></span>',
  iconSize: [24, 24],
  iconAnchor: [12, 12],
})

/** Tap the map to drop a pin, drag the pin to adjust. Keeps working with a keyboard through the coordinates fallback elsewhere. */
export default function MapPicker({ value, onPick, center }: { value: LatLon | null; onPick: (p: LatLon) => void; center?: LatLon }) {
  const el = useRef<HTMLDivElement>(null)
  const map = useRef<L.Map | null>(null)
  const marker = useRef<L.Marker | null>(null)
  // The latest callback, so the map is built once and not rebuilt on every parent render.
  const pick = useRef(onPick)
  pick.current = onPick

  useEffect(() => {
    if (!el.current) return
    const m = L.map(el.current, { scrollWheelZoom: false })
    map.current = m
    addBaseLayer(m)
    const start = value ?? center
    m.setView(start ? [start.lat, start.lon] : START, start ? 15 : 12)

    const place = (lat: number, lon: number) => {
      if (marker.current) marker.current.setLatLng([lat, lon])
      else {
        marker.current = L.marker([lat, lon], { icon: pin, draggable: true, title: 'Drag to adjust' }).addTo(m)
        marker.current.on('dragend', () => {
          const p = marker.current!.getLatLng()
          pick.current({ lat: p.lat, lon: p.lng })
        })
      }
    }
    if (value) place(value.lat, value.lon)
    m.on('click', (e: L.LeafletMouseEvent) => {
      place(e.latlng.lat, e.latlng.lng)
      pick.current({ lat: e.latlng.lat, lon: e.latlng.lng })
    })
    const settle = setTimeout(() => m.invalidateSize(), 250)
    return () => {
      clearTimeout(settle)
      m.remove()
      map.current = null
      marker.current = null
    }
    // Built once; later value changes are applied below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // A destination chosen from the suggestions moves the pin and the view.
  useEffect(() => {
    const m = map.current
    if (!m || !value) return
    if (marker.current) marker.current.setLatLng([value.lat, value.lon])
    else {
      marker.current = L.marker([value.lat, value.lon], { icon: pin, draggable: true, title: 'Drag to adjust' }).addTo(m)
      marker.current.on('dragend', () => {
        const p = marker.current!.getLatLng()
        pick.current({ lat: p.lat, lon: p.lng })
      })
    }
    m.setView([value.lat, value.lon], Math.max(m.getZoom(), 15))
  }, [value?.lat, value?.lon])

  return <div ref={el} role="application" aria-label="Map: tap to choose the destination" className="h-64 w-full overflow-hidden rounded-lg border sm:h-80" />
}
