import { Car as CarIcon, ChevronLeft, ChevronRight } from 'lucide-react'
import { useState } from 'react'
import { PlateChip } from '@/components/PlateChip'
import { cn } from '@/lib/utils'

export interface CarPhotoRef {
  _id: string
  v: number
}

const src = (carId: string, photo: CarPhotoRef) => `/api/cars/${carId}/photos/${photo._id}`

const arrow =
  'absolute top-1/2 flex size-10 -translate-y-1/2 items-center justify-center rounded-full bg-background/90 text-foreground shadow-sm transition-colors hover:bg-background focus-visible:outline-2 focus-visible:outline-ring'

/** One large photo with a thumbnail for each of the car's photos. Arrow keys step through them. */
export function CarGallery({ car }: { car: { _id: string; name: string; plate: string; photos?: CarPhotoRef[] } }) {
  const photos = car.photos ?? []
  const [current, setCurrent] = useState(0)

  if (photos.length === 0) {
    return (
      <div className="flex aspect-[3/2] w-full flex-col items-center justify-center gap-3 rounded-xl bg-muted text-muted-foreground">
        <CarIcon className="size-10" aria-hidden />
        <PlateChip plate={car.plate} className="text-base text-foreground" />
        <p className="text-sm">No photos yet</p>
      </div>
    )
  }

  const n = photos.length
  const index = Math.min(current, n - 1)
  const step = (by: number) => setCurrent((index + by + n) % n)

  return (
    <div
      role="group"
      aria-label={`Photos of ${car.name}`}
      tabIndex={n > 1 ? 0 : -1}
      onKeyDown={(e) => {
        if (n < 2) return
        if (e.key === 'ArrowRight') step(1)
        if (e.key === 'ArrowLeft') step(-1)
      }}
      className="space-y-3 rounded-xl outline-none focus-visible:ring-2 focus-visible:ring-ring"
    >
      <div className="relative aspect-[3/2] overflow-hidden rounded-xl bg-muted">
        <img src={src(car._id, photos[index])} alt={`${car.name}, photo ${index + 1} of ${n}`} className="size-full object-cover" />
        {n > 1 && (
          <>
            <button type="button" aria-label="Previous photo" onClick={() => step(-1)} className={cn(arrow, 'left-3')}>
              <ChevronLeft className="size-5" />
            </button>
            <button type="button" aria-label="Next photo" onClick={() => step(1)} className={cn(arrow, 'right-3')}>
              <ChevronRight className="size-5" />
            </button>
            <span className="absolute bottom-3 right-3 rounded-md bg-foreground/80 px-2 py-0.5 font-mono text-xs text-background">
              {index + 1} / {n}
            </span>
          </>
        )}
      </div>

      {n > 1 && (
        <ul className="flex gap-2 overflow-x-auto pb-1">
          {photos.map((p, k) => (
            <li key={p._id} className="shrink-0">
              <button
                type="button"
                aria-label={`Show photo ${k + 1}`}
                aria-current={k === index ? 'true' : undefined}
                onClick={() => setCurrent(k)}
                className={cn(
                  'block h-14 w-[4.5rem] overflow-hidden rounded-md ring-offset-2 ring-offset-background transition-opacity focus-visible:outline-2 focus-visible:outline-ring',
                  k === index ? 'ring-2 ring-foreground' : 'opacity-60 hover:opacity-100',
                )}
              >
                <img src={src(car._id, p)} alt="" loading="lazy" className="size-full object-cover" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
