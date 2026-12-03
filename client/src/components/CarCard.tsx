import { Link } from 'react-router-dom'
import type { Car } from '@/components/admin/CarFormDialog'
import { CarPhoto } from '@/components/CarPhoto'
import { PlateChip } from '@/components/PlateChip'
import { Card } from '@/components/ui/card'
import { formatDay } from '@/lib/format'

export type CarWithUsage = Car & { tripCount?: number; lastTripAt?: string | null }

/** The whole card opens the car's page (stretched link); the action sits above it so it stays clickable. */
export function CarCard({ car, to, action }: { car: CarWithUsage; to: string; action?: React.ReactNode }) {
  const photoCount = car.photos?.length ?? 0
  return (
    <Card className="relative gap-0 py-0 transition-shadow hover:ring-foreground/25 has-[a:focus-visible]:ring-2 has-[a:focus-visible]:ring-ring">
      <div className="relative">
        <CarPhoto car={car} className="aspect-[4/3] w-full" />
        <PlateChip plate={car.plate} className="absolute left-2.5 top-2.5 bg-background/95 shadow-sm" />
        {photoCount > 1 && (
          <span className="absolute bottom-2.5 right-2.5 rounded-md bg-foreground/80 px-1.5 py-0.5 font-mono text-xs text-background">{photoCount} photos</span>
        )}
      </div>
      <div className="flex flex-1 flex-col gap-3 p-4">
        <div className="space-y-1">
          <Link to={to} className="block font-medium leading-snug outline-none after:absolute after:inset-0">
            {car.name}
          </Link>
          <p className="font-mono text-sm">{car.currentMileage.toLocaleString()} km</p>
          <p className="text-sm text-muted-foreground">{car.lastTripAt ? `Last driven ${formatDay(car.lastTripAt)}` : 'Not driven yet'}</p>
        </div>
        {action && <div className="relative z-10 mt-auto">{action}</div>}
      </div>
    </Card>
  )
}
