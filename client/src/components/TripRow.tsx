import { Badge } from '@/components/ui/badge'
import { PlateChip } from '@/components/PlateChip'
import type { Trip } from '@/components/TripDetail'

/** One trip in a list: the car's plate, destination with a second line, and distance. Opens the trip when clicked. */
export function TripRow({ trip, detail, onOpen }: { trip: Trip; detail?: React.ReactNode; onOpen: (trip: Trip) => void }) {
  return (
    <button
      type="button"
      onClick={() => onOpen(trip)}
      className="grid w-full grid-cols-[1fr_auto] items-center gap-x-3 gap-y-2 px-1 py-4 text-left outline-none transition-colors hover:bg-muted/50 focus-visible:ring-2 focus-visible:ring-ring sm:grid-cols-[auto_minmax(0,1fr)_auto] sm:gap-5"
    >
      {trip.car ? (
        <PlateChip plate={trip.car.plate} spaced className="justify-self-start px-3 py-1 text-base sm:text-sm" />
      ) : (
        <span className="justify-self-start rounded-md border border-dashed px-3 py-1 font-mono text-sm text-muted-foreground">No car</span>
      )}
      <div className="order-3 col-span-2 min-w-0 sm:order-none sm:col-span-1">
        <p className="text-lg font-semibold sm:truncate sm:text-base">{trip.destination}</p>
        {detail && <p className="truncate text-muted-foreground sm:text-sm">{detail}</p>}
      </div>
      <p className="font-mono text-lg font-medium tabular-nums">
        {(trip.endMileage - trip.startMileage).toLocaleString()} <span className="text-sm font-normal text-muted-foreground">km</span>
      </p>
    </button>
  )
}

/** "Toyota Fielder", with a badge when the car has since been deactivated. The plate is shown beside it by the row. */
export function carLabel(car: Trip['car']) {
  if (!car) return 'Unknown car'
  return (
    <>
      {car.name} {!car.isActive && <Badge variant="secondary">Inactive car</Badge>}
    </>
  )
}
