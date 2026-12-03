import { CarCarousel } from '@/components/CarCarousel'
import { PlateChip } from '@/components/PlateChip'
import { TripMap } from '@/components/TripMap'
import { formatDay } from '@/lib/format'
import { XIcon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'

export interface Trip {
  _id: string
  date: string
  destination: string
  location?: { lat: number; lon: number } | null
  origin?: { lat: number; lon: number } | null
  jobNumber?: number
  description?: string
  startMileage: number
  endMileage: number
  legs?: { start: string; end: string }[]
  fuel?: { mileage?: number; amount?: number; litres?: number }
  car?: { _id?: string; name: string; plate: string; isActive: boolean; imageVersion?: number; photos?: { _id: string }[] } | null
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
  // Only the X closes it: a stray click outside or the Escape key must not lose the map the viewer is looking at.
  return (
    <Dialog open={!!trip} onOpenChange={(open, details) => !open && details.reason === 'close-press' && onClose()}>
      {/* Two halves on a wide screen: the car on the left at the modal's full height, the details on the right. */}
      <DialogContent showCloseButton={false} className="max-h-[calc(100vh-2rem)] gap-0 overflow-y-auto p-0 md:max-w-4xl md:grid-cols-2">
        {trip && (
          <>
            <DialogClose
              render={<Button variant="secondary" size="icon-sm" className="absolute right-2 top-2 z-10 shadow-sm" aria-label="Close" />}
            >
              <XIcon />
            </DialogClose>

            <div className="relative h-48 md:h-auto">
              {trip.car?._id ? (
                <CarCarousel
                  car={trip.car as { _id: string; name: string; plate: string; imageVersion?: number; photos?: { _id: string }[] }}
                />
              ) : (
                <div className="absolute inset-0 bg-muted" />
              )}
              <div className="absolute inset-x-0 bottom-0 space-y-1 bg-gradient-to-t from-black/70 to-transparent p-4 pt-10 text-white">
                <p className="font-medium">{trip.car ? trip.car.name : 'Unknown car'}</p>
                {trip.car && <PlateChip plate={trip.car.plate} />}
                {trip.car && !trip.car.isActive && <p className="text-xs text-white/80">This car has left the fleet</p>}
              </div>
            </div>

            <div className="min-w-0 space-y-4 p-4 md:p-6">
              <DialogHeader className="pr-8">
                <DialogTitle>{trip.destination}</DialogTitle>
                <DialogDescription className="font-mono">{formatDay(trip.date)}</DialogDescription>
              </DialogHeader>
              <dl className="divide-y">
                {trip.driver && <Row label="Driver">{trip.driver.name}</Row>}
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
              <TripMap destination={trip.destination} location={trip.location} origin={trip.origin} />
            </div>
          </>
        )}
      </DialogContent>
    </Dialog>
  )
}
