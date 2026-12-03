import { Car as CarIcon } from 'lucide-react'
import { useState } from 'react'
import { PlateChip } from '@/components/PlateChip'
import { cn } from '@/lib/utils'

interface PhotoCar {
  _id: string
  name: string
  plate?: string
  imageVersion?: number
}

/**
 * The car's cover photo, or a neutral placeholder when it has none (or it fails to load). Size it with className.
 * With showPlate the placeholder carries the number plate, so a car without a photo can still be recognised.
 */
export function CarPhoto({ car, className, showPlate }: { car: PhotoCar; className?: string; showPlate?: boolean }) {
  const [failed, setFailed] = useState(false)
  if (!car.imageVersion || failed) {
    return (
      <div className={cn('flex shrink-0 flex-col items-center justify-center gap-3 bg-muted text-muted-foreground', className)}>
        <CarIcon className="size-10 opacity-60" aria-hidden="true" />
        {showPlate && car.plate && <PlateChip plate={car.plate} className="text-foreground" />}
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
