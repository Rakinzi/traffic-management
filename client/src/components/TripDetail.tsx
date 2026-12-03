import { TripMap } from '@/components/TripMap'
import { formatDay } from '@/lib/format'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'

export interface Trip {
  _id: string
  date: string
  destination: string
  location?: { lat: number; lon: number } | null
  jobNumber?: number
  description?: string
  startMileage: number
  endMileage: number
  legs?: { start: string; end: string }[]
  fuel?: { mileage?: number; amount?: number; litres?: number }
  car?: { name: string; plate: string; isActive: boolean } | null
  client?: { name: string } | null
  driver?: { name: string } | null
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="grid grid-cols-[8rem_1fr] gap-3 py-2 text-sm">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="min-w-0 break-words">{children}</dd>
    </div>
  )
}

/** Everything recorded for one trip. Fields that were left blank are not shown. */
export function TripDetail({ trip, onClose }: { trip: Trip | null; onClose: () => void }) {
  const fuel = trip?.fuel && Object.values(trip.fuel).some((v) => v !== undefined)
  return (
    <Dialog open={!!trip} onOpenChange={(open) => !open && onClose()}>
      <DialogContent>
        {trip && (
          <>
            <DialogHeader>
              <DialogTitle>{trip.destination}</DialogTitle>
              <DialogDescription className="font-mono">{formatDay(trip.date)}</DialogDescription>
            </DialogHeader>
            <dl className="divide-y">
              {trip.driver && <Row label="Driver">{trip.driver.name}</Row>}
              <Row label="Vehicle">{trip.car ? `${trip.car.name} ${trip.car.plate}` : 'Unknown car'}</Row>
              {trip.client && <Row label="Client">{trip.client.name}</Row>}
              {trip.jobNumber !== undefined && <Row label="Job number">{trip.jobNumber}</Row>}
              {trip.description && <Row label="Description">{trip.description}</Row>}
              <Row label="Odometer">
                <span className="font-mono">
                  {trip.startMileage.toLocaleString()} to {trip.endMileage.toLocaleString()}
                </span>
              </Row>
              <Row label="Distance">
                <span className="font-mono font-medium">{(trip.endMileage - trip.startMileage).toLocaleString()} km</span>
              </Row>
              {!!trip.legs?.length && <Row label="Times">{trip.legs.map((l) => `${l.start} to ${l.end}`).join(', ')}</Row>}
              {fuel && (
                <Row label="Fuel">
                  {[
                    trip.fuel!.litres !== undefined && `${trip.fuel!.litres} L`,
                    trip.fuel!.amount !== undefined && `$${trip.fuel!.amount}`,
                    trip.fuel!.mileage !== undefined && `at ${trip.fuel!.mileage.toLocaleString()} km`,
                  ]
                    .filter(Boolean)
                    .join(', ')}
                </Row>
              )}
            </dl>
            <TripMap destination={trip.destination} location={trip.location} />
          </>
        )}
      </DialogContent>
    </Dialog>
  )
}
