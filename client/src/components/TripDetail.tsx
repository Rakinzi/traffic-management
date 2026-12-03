import { CarCarousel } from '@/components/CarCarousel'
import { PlateChip } from '@/components/PlateChip'
import { TripMap } from '@/components/TripMap'
import { dayHeading } from '@/lib/format'
import { osmLink } from '@/lib/mapTiles'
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
    <div className="grid grid-cols-[7rem_1fr] gap-3 py-2 text-sm">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="min-w-0 break-words">{children}</dd>
    </div>
  )
}

const km = (n: number) => (
  <>
    {n.toLocaleString()} <span className="text-muted-foreground">km</span>
  </>
)

/** Everything recorded for one trip: the map on the left half, the facts on the right. Fields left blank are not shown. */
export function TripDetail({ trip, onClose }: { trip: Trip | null; onClose: () => void }) {
  const fuel = trip?.fuel && Object.values(trip.fuel).some((v) => v !== undefined)
  const hasPhotos = !!trip?.car && (!!trip.car.imageVersion || !!trip.car.photos?.length)
  // Only the X closes it: a stray click outside or the Escape key must not lose the map the viewer is looking at.
  return (
    <Dialog open={!!trip} onOpenChange={(open, details) => !open && details.reason === 'close-press' && onClose()}>
      <DialogContent showCloseButton={false} className="max-h-[calc(100vh-2rem)] gap-0 overflow-y-auto p-0 md:max-w-5xl md:grid-cols-2">
        {trip && (
          <>
            <DialogClose render={<Button variant="ghost" size="icon-sm" className="absolute right-3 top-3 z-10" aria-label="Close" />}>
              <XIcon />
            </DialogClose>

            <div className="relative min-h-72 bg-muted md:min-h-[36rem]">
              <TripMap destination={trip.destination} location={trip.location} origin={trip.origin} layout="fill" />
            </div>

            <div className="flex min-w-0 flex-col p-5 md:p-8">
              <DialogHeader className="pr-8">
                <DialogTitle className="text-2xl">{trip.destination}</DialogTitle>
                <DialogDescription>{dayHeading(trip.date)}</DialogDescription>
              </DialogHeader>

              <p className="mt-6 text-5xl font-semibold tabular-nums">
                {(trip.endMileage - trip.startMileage).toLocaleString()}{' '}
                <span className="text-xl font-normal text-muted-foreground">km</span>
              </p>

              <div className="mt-6 space-y-3 border-y py-4">
                <div className="flex flex-wrap items-center gap-3">
                  {trip.car ? <PlateChip plate={trip.car.plate} spaced className="px-3 py-1 text-base" /> : null}
                  <span className="font-semibold">{trip.car ? trip.car.name : 'Unknown car'}</span>
                  {trip.car && !trip.car.isActive && <span className="text-xs text-muted-foreground">This car has left the fleet</span>}
                </div>
                {hasPhotos && trip.car?._id && (
                  <div className="relative h-36 overflow-hidden rounded-lg">
                    <CarCarousel
                      car={trip.car as { _id: string; name: string; plate: string; imageVersion?: number; photos?: { _id: string }[] }}
                    />
                  </div>
                )}
              </div>

              <dl className="mt-2 divide-y">
                {trip.driver && <Row label="Driver">{trip.driver.name}</Row>}
                {trip.client && <Row label="Client">{trip.client.name}</Row>}
                {trip.jobNumber !== undefined && <Row label="Job number">{trip.jobNumber}</Row>}
                <Row label="Odometer">
                  <span className="font-mono">
                    {trip.startMileage.toLocaleString()} to {km(trip.endMileage)}
                  </span>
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

              {trip.description && <p className="mt-4 rounded-lg bg-muted/60 p-4 text-sm">{trip.description}</p>}

              {trip.location && (
                <a
                  href={osmLink(trip.location.lat, trip.location.lon)}
                  target="_blank"
                  rel="noreferrer"
                  className="mt-auto self-end pt-6 text-sm font-medium text-primary underline-offset-4 hover:underline"
                >
                  Open in OpenStreetMap
                </a>
              )}
            </div>
          </>
        )}
      </DialogContent>
    </Dialog>
  )
}
