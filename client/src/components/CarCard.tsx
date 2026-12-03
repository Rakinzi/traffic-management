import { ChevronRight } from 'lucide-react'
import { Link, useNavigate } from 'react-router-dom'
import type { Car } from '@/components/admin/CarFormDialog'
import { CarPhoto } from '@/components/CarPhoto'
import { LoadingButton } from '@/components/LoadingButton'
import { PlateChip } from '@/components/PlateChip'
import { Card } from '@/components/ui/card'
import { relativeDay } from '@/lib/format'

export type CarWithUsage = Car & { tripCount?: number; lastTripAt?: string | null }

/**
 * A car to pick. Tapping anywhere on the card starts a journey in it (the stretched button shows the spinner),
 * and the small Details link opens the car's page. Phones get a compact row, larger screens a photo card.
 */
export function CarCard({ car, to, detailsTo }: { car: CarWithUsage; to: string; detailsTo: string }) {
  const navigate = useNavigate()
  const photoCount = car.photos?.length ?? 0
  return (
    <Card className="relative flex-row gap-0 py-0 transition-shadow hover:ring-foreground/25 has-[button:focus-visible]:ring-2 has-[button:focus-visible]:ring-ring sm:flex-col">
      <div className="relative w-28 shrink-0 sm:w-full">
        <CarPhoto car={car} showPlate className="h-full min-h-24 w-full sm:aspect-[4/3] sm:h-auto" />
        <PlateChip plate={car.plate} className={`absolute left-2.5 top-2.5 hidden shadow-sm ${car.imageVersion ? 'sm:block' : ''}`} />
        {photoCount > 1 && (
          <span className="absolute bottom-2 right-2 rounded-md bg-foreground/80 px-1.5 py-0.5 font-mono text-xs text-background">{photoCount} photos</span>
        )}
      </div>

      <div className="flex min-w-0 flex-1 flex-col gap-2 p-3 sm:gap-3 sm:p-4">
        <div className="min-w-0 space-y-1">
          <h3 className="truncate font-medium leading-snug">{car.name}</h3>
          {car.imageVersion && <PlateChip plate={car.plate} className="sm:hidden" />}
          <p className="font-mono text-lg font-medium leading-none tabular-nums">{car.currentMileage.toLocaleString()} km</p>
          <p className="text-sm text-muted-foreground">{car.lastTripAt ? `Driven ${relativeDay(car.lastTripAt)}` : 'Not driven yet'}</p>
        </div>

        <div className="mt-auto flex items-center justify-between gap-2 text-sm">
          <span className="flex items-center gap-0.5 font-medium">
            Record journey <ChevronRight className="size-4" aria-hidden />
          </span>
          <Link
            to={detailsTo}
            aria-label={`Details for ${car.name}`}
            className="relative z-10 rounded-md px-1.5 py-1 text-muted-foreground underline-offset-4 hover:text-foreground hover:underline focus-visible:outline-2 focus-visible:outline-ring"
          >
            Details
          </Link>
        </div>
      </div>

      {/* Covers the whole card, under the Details link. It is a button so it can show the pending spinner. */}
      <LoadingButton
        variant="ghost"
        aria-label={`Record journey in ${car.name}`}
        className="absolute inset-0 z-0 h-full w-full rounded-xl bg-transparent hover:bg-transparent aria-busy:bg-background/60 [&>svg]:right-4 [&>svg]:top-4 [&>svg]:size-5"
        onClick={() =>
          new Promise<void>((resolve) => {
            navigate(to)
            setTimeout(resolve, 2000)
          })
        }
      >
        <span className="sr-only">Record journey in {car.name}</span>
      </LoadingButton>
    </Card>
  )
}
