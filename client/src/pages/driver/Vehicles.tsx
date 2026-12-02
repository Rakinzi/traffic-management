import { useQuery } from '@tanstack/react-query'
import { Car as CarIcon } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import type { Car } from '@/components/admin/CarFormDialog'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { api, type Paginated } from '@/lib/api'

export default function Vehicles() {
  const navigate = useNavigate()
  const { data, isPending, isError, refetch } = useQuery({
    queryKey: ['cars-available'],
    queryFn: () => api<Paginated<Car>>('/api/cars/available?pageSize=100'),
  })

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-semibold">Select a vehicle</h1>
        <p className="text-sm text-muted-foreground">Pick the car you are using to record a journey.</p>
      </div>

      {isPending ? (
        <div role="status" aria-label="Loading" className="grid grid-cols-2 gap-3 md:grid-cols-3 md:gap-4 lg:grid-cols-4">
          {Array.from({ length: 8 }, (_, i) => (
            <Skeleton key={i} className="h-40" />
          ))}
        </div>
      ) : isError ? (
        <p role="alert" className="text-sm text-destructive">
          Could not load vehicles.{' '}
          <Button variant="link" onClick={() => refetch()}>
            Try again
          </Button>
        </p>
      ) : data.items.length === 0 ? (
        <p className="text-muted-foreground">No vehicles are available right now.</p>
      ) : (
        <div className="grid grid-cols-2 gap-3 md:grid-cols-3 md:gap-4 lg:grid-cols-4">
          {data.items.map((c) => (
            <Card key={c._id}>
              <CardContent className="flex flex-col items-center gap-3 text-center">
                <CarIcon className="size-10 text-muted-foreground" aria-hidden="true" />
                <div>
                  <p className="font-medium">{c.name}</p>
                  <p className="font-mono text-sm text-muted-foreground">{c.plate}</p>
                </div>
                <Button className="w-full" onClick={() => navigate(`/trips/new?car=${c._id}`)}>
                  Record journey
                </Button>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  )
}
