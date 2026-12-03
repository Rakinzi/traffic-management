import { Link } from 'react-router-dom'
import type { Car } from '@/components/admin/CarFormDialog'
import { CarPhoto } from '@/components/CarPhoto'
import { PlateChip } from '@/components/PlateChip'
import { Card } from '@/components/ui/card'
import { formatDay } from '@/lib/format'

export type CarWithUsage = Car & { tripCount?: number; lastTripAt?: string | null }

/** The whole card opens the car's page (stretched link); the action sits above it so it stays clickable. */
export function CarCard({ car, to, action }: { car: CarWithUsage; to: string; action?: React.ReactNode }) {
  return (
    <Card className="relative gap-0 py-0 transition-shadow hover:ring-foreground/25 has-[a:focus-visible]:ring-2 has-[a:focus-visible]:ring-ring">
      <CarPhoto car={car} className="aspect-[4/3] w-full" />
      <div className="flex flex-1 flex-col gap-3 p-4">
        <div className="flex items-start justify-between gap-2">
          <Link to={to} className="min-w-0 font-medium leading-snug outline-none after:absolute after:inset-0">
            {car.name}
          </Link>
          <PlateChip plate={car.plate} className="shrink-0" />
        </div>
        <dl className="space-y-0.5 text-sm">
          <dd className="font-mono">{car.currentMileage.toLocaleString()} km</dd>
          <dd className="text-muted-foreground">{car.lastTripAt ? `Last driven ${formatDay(car.lastTripAt)}` : 'Not driven yet'}</dd>
        </dl>
        {action && <div className="relative z-10 mt-auto">{action}</div>}
      </div>
    </Card>
  )
}
