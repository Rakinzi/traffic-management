import { ChevronLeft, ChevronRight } from 'lucide-react'
import { useState } from 'react'
import { CarPhoto } from '@/components/CarPhoto'
import { cn } from '@/lib/utils'

interface CarouselCar {
  _id: string
  name: string
  plate: string
  imageVersion?: number
  photos?: { _id: string }[]
}

const arrow =
  'absolute top-1/2 z-10 grid size-9 -translate-y-1/2 place-items-center rounded-full bg-background/85 text-foreground shadow-sm outline-none transition-colors hover:bg-background focus-visible:ring-2 focus-visible:ring-ring'

/**
 * The car's photos filling its parent, with previous/next buttons, dots and arrow keys when there are several.
 * One photo (or none) is just the cover, or the plate, with no controls.
 */
export function CarCarousel({ car }: { car: CarouselCar }) {
  const photos = car.photos ?? []
  const n = photos.length
  const [index, setIndex] = useState(0)
  if (n < 2) return <CarPhoto car={car} showPlate className="absolute inset-0 h-full w-full" />

  const step = (d: number) => setIndex((i) => (i + d + n) % n)
  return (
    <div
      role="group"
      aria-roledescription="carousel"
      aria-label={`Photos of ${car.name}`}
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === 'ArrowLeft') step(-1)
        if (e.key === 'ArrowRight') step(1)
      }}
      className="absolute inset-0 outline-none"
    >
      <img
        src={`/api/cars/${car._id}/photos/${photos[index]._id}`}
        alt={`${car.name}, photo ${index + 1} of ${n}`}
        className="size-full object-cover"
      />
      <button type="button" aria-label="Previous photo" onClick={() => step(-1)} className={cn(arrow, 'left-2')}>
        <ChevronLeft className="size-5" aria-hidden />
      </button>
      <button type="button" aria-label="Next photo" onClick={() => step(1)} className={cn(arrow, 'right-2')}>
        <ChevronRight className="size-5" aria-hidden />
      </button>
      <div className="absolute right-3 top-3 rounded-md bg-foreground/80 px-1.5 py-0.5 font-mono text-xs text-background" aria-hidden>
        {index + 1} / {n}
      </div>
      <div className="absolute inset-x-0 bottom-16 flex justify-center gap-1.5" aria-hidden>
        {photos.map((p, k) => (
          <span key={p._id} className={cn('size-1.5 rounded-full bg-white/60', k === index && 'w-4 bg-white')} />
        ))}
      </div>
    </div>
  )
}
