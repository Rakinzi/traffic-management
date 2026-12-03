import { Component, lazy, Suspense, type ReactNode } from 'react'
import { Skeleton } from '@/components/ui/skeleton'
import { osmLink } from '@/lib/mapTiles'

// Leaflet is loaded only when a map is shown, so the rest of the app stays light.
export const MapView = lazy(() => import('./MapView'))
export const MapPicker = lazy(() => import('./MapPicker'))

/** Shown instead of a map that could not load (offline, blocked script), so the place is never lost. */
export function MapUnavailable({ lat, lon, label, link = true }: { lat?: number; lon?: number; label: string; link?: boolean }) {
  return (
    <div role="status" className="space-y-1 rounded-lg border bg-muted/40 p-4 text-sm">
      <p className="font-medium">The map could not load.</p>
      <p className="text-muted-foreground">{label}</p>
      {lat !== undefined && lon !== undefined && (
        <p>
          <span className="font-mono">
            {lat.toFixed(5)}, {lon.toFixed(5)}
          </span>
          {link && (
            <>
              {' '}
              <a href={osmLink(lat, lon)} target="_blank" rel="noreferrer" className="text-primary underline-offset-4 hover:underline">
                Open in OpenStreetMap
              </a>
            </>
          )}
        </p>
      )}
    </div>
  )
}

class Boundary extends Component<{ fallback: ReactNode; children: ReactNode }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() {
    return { failed: true }
  }
  render() {
    return this.state.failed ? this.props.fallback : this.props.children
  }
}

/** A map (or picker) that can fail to load without taking the page with it. */
export function SafeMap({ children, fallback, height = 'h-56 sm:h-72' }: { children: ReactNode; fallback: ReactNode; height?: string }) {
  return (
    <Boundary fallback={fallback}>
      <Suspense fallback={<Skeleton className={`w-full ${height}`} />}>{children}</Suspense>
    </Boundary>
  )
}
