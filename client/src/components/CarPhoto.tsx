import { Car as CarIcon, type LucideIcon } from 'lucide-react'
import { useState } from 'react'
import { BigPlate } from '@/components/PlateChip'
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
export function CarPhoto({
  car,
  className,
  showPlate,
  iconClassName,
  icon: Icon = CarIcon,
}: {
  car: PhotoCar
  className?: string
  showPlate?: boolean
  iconClassName?: string
  icon?: LucideIcon
}) {
  const [failed, setFailed] = useState(false)
  if (!car.imageVersion || failed) {
    return (
      <div className={cn('flex shrink-0 items-center justify-center bg-muted text-muted-foreground', className)}>
        {showPlate && car.plate ? (
          <BigPlate plate={car.plate} />
        ) : (
          <Icon className={iconClassName ?? 'size-10 opacity-60'} aria-hidden="true" />
        )}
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
