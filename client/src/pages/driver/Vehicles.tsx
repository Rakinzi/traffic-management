import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { Search } from 'lucide-react'
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import type { Car } from '@/components/admin/CarFormDialog'
import { CarPhoto } from '@/components/CarPhoto'
import { Pagination } from '@/components/Pagination'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import { api, type Paginated } from '@/lib/api'

const PAGE_SIZE = 12

export default function Vehicles() {
  const navigate = useNavigate()
  const [page, setPage] = useState(1)
  const [q, setQ] = useState('')
  const { data, isPending, isError, refetch } = useQuery({
    queryKey: ['cars-available', { page, q }],
    queryFn: () => api<Paginated<Car>>(`/api/cars/available?${new URLSearchParams({ page: String(page), pageSize: String(PAGE_SIZE), q })}`),
    placeholderData: keepPreviousData,
  })

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold">Select a vehicle</h1>
        <p className="text-sm text-muted-foreground">Pick the car you are using to record a journey.</p>
      </div>

      <div className="relative max-w-sm">
        <Search aria-hidden className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          type="search"
          aria-label="Search vehicles"
          placeholder="Search by name or plate"
          className="pl-9"
          value={q}
          onChange={(e) => {
            setQ(e.target.value)
            setPage(1)
          }}
        />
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
        <p className="text-muted-foreground">{q ? 'No vehicles match that search.' : 'No vehicles are available right now.'}</p>
      ) : (
        <div className="grid grid-cols-2 gap-3 md:grid-cols-3 md:gap-4 lg:grid-cols-4">
          {data.items.map((c) => (
            <Card key={c._id}>
              <CardContent className="flex flex-col items-center gap-3 text-center">
                <CarPhoto car={c} className="aspect-[4/3] w-full rounded-md" />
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

      <Pagination page={page} total={data?.total ?? 0} pageSize={PAGE_SIZE} onPage={setPage} />
    </div>
  )
}
