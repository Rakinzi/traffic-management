import { useQuery } from '@tanstack/react-query'
import { api } from '@/lib/api'
import { cn } from '@/lib/utils'

interface FilterCar {
  _id: string
  name: string
  plate: string
  isActive: boolean
}

/**
 * "All cars" or one car, for the trip lists. `endpoint` returns only the cars that appear in the trips being listed,
 * deactivated ones included, so every option leads to at least one trip. A native select: it opens the phone's own picker.
 */
export function CarFilter({ id, endpoint, value, onChange, className }: { id?: string; endpoint: string; value: string; onChange: (carId: string) => void; className?: string }) {
  const { data } = useQuery({ queryKey: ['trip-cars', endpoint], queryFn: () => api<FilterCar[]>(endpoint) })
  return (
    <select
      id={id}
      aria-label="Filter by car"
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className={cn(
        'h-8 w-full min-w-0 rounded-lg border border-input bg-transparent px-2.5 py-1 text-base outline-none transition-colors focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 md:text-sm dark:bg-input/30',
        className,
      )}
    >
      <option value="">All cars</option>
      {data?.map((c) => (
        <option key={c._id} value={c._id}>
          {c.name} {c.plate}
          {c.isActive ? '' : ' (inactive)'}
        </option>
      ))}
    </select>
  )
}
