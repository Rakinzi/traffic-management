import { Badge } from '@/components/ui/badge'
import { PlateChip } from '@/components/PlateChip'
import type { Trip } from '@/components/TripDetail'

/** One trip in a list: the car's plate, destination with a second line, and distance. Opens the trip when clicked. */
export function TripRow({ trip, detail, onOpen }: { trip: Trip; detail?: React.ReactNode; onOpen: (trip: Trip) => void }) {
  return (
    <button
      type="button"
      onClick={() => onOpen(trip)}
      className="grid w-full grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 px-1 py-4 text-left outline-none transition-colors hover:bg-muted/50 focus-visible:ring-2 focus-visible:ring-ring sm:gap-5"
    >
      {trip.car ? (
        <PlateChip plate={trip.car.plate} spaced className="px-3 py-1 text-sm" />
      ) : (
        <span className="rounded-md border border-dashed px-3 py-1 font-mono text-sm text-muted-foreground">No car</span>
      )}
      <div className="min-w-0">
        <p className="truncate font-semibold">{trip.destination}</p>
        {detail && <p className="truncate text-sm text-muted-foreground">{detail}</p>}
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
