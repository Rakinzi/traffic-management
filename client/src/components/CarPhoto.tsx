import { Car as CarIcon } from 'lucide-react'
import { useState } from 'react'
import { cn } from '@/lib/utils'

interface PhotoCar {
  _id: string
  name: string
  imageVersion?: number
}

/** The car's photo, or a neutral placeholder when it has none (or it fails to load). Size it with className. */
export function CarPhoto({ car, className }: { car: PhotoCar; className?: string }) {
  const [failed, setFailed] = useState(false)
  if (!car.imageVersion || failed) {
    return (
      <div className={cn('flex shrink-0 items-center justify-center bg-muted text-muted-foreground', className)}>
        <CarIcon className="size-1/3" aria-hidden="true" />
      </div>
    )
  }
  return (
    <img
      src={`/api/cars/${car._id}/image?v=${car.imageVersion}`}
      alt={`Photo of ${car.name}`}
      loading="lazy"
      onError={() => setFailed(true)}
      className={cn('shrink-0 object-cover', className)}
    />
  )
}
