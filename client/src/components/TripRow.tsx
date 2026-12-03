import { Badge } from '@/components/ui/badge'
import { Card, CardContent } from '@/components/ui/card'
import type { Trip } from '@/components/TripDetail'
import { formatDay } from '@/lib/format'

/** One trip in a list: date, destination with a second line, and distance. Opens the trip when clicked. */
export function TripRow({ trip, detail, onOpen }: { trip: Trip; detail?: React.ReactNode; onOpen: (trip: Trip) => void }) {
  return (
    <button
      type="button"
      onClick={() => onOpen(trip)}
      className="block w-full rounded-xl text-left outline-none transition-shadow hover:shadow-md focus-visible:ring-2 focus-visible:ring-ring"
    >
      <Card>
        <CardContent className="grid gap-1 text-sm sm:grid-cols-[8rem_1fr_auto] sm:items-center sm:gap-4">
          <p className="font-mono font-semibold">{formatDay(trip.date)}</p>
          <div className="min-w-0">
            <p className="truncate font-medium">{trip.destination}</p>
            {detail && <p className="truncate text-muted-foreground">{detail}</p>}
          </div>
          <p className="font-mono sm:text-right">{(trip.endMileage - trip.startMileage).toLocaleString()} km</p>
        </CardContent>
      </Card>
    </button>
  )
}

/** "Toyota Fielder AGI2489", with a badge when the car has since been deactivated. */
export function carLabel(car: Trip['car']) {
  if (!car) return 'Unknown car'
  return (
    <>
      {car.name} {car.plate} {!car.isActive && <Badge variant="secondary">Inactive car</Badge>}
    </>
  )
}
