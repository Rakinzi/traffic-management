import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { Download } from 'lucide-react'
import { useState } from 'react'
import { TripDetail, type Trip } from '@/components/TripDetail'
import { Pagination } from '@/components/Pagination'
import { CarFilter } from '@/components/CarFilter'
import { LoadingButton } from '@/components/LoadingButton'
import { PageHeader } from '@/components/PageHeader'
import { RetryMessage } from '@/components/RetryMessage'
import { TripRow, carLabel } from '@/components/TripRow'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Skeleton } from '@/components/ui/skeleton'
import { api, type Paginated } from '@/lib/api'
import { downloadFile } from '@/lib/download'

type TripsPage = Paginated<Trip> & { totalMileage: number }

const PAGE_SIZE = 20
const MAX_DAYS = 366
const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`

export default function MyTrips() {
  const [page, setPage] = useState(1)
  const [selected, setSelected] = useState<Trip | null>(null)
  const [carId, setCarId] = useState('')
  const now = new Date()
  const [from, setFrom] = useState(iso(new Date(now.getFullYear(), now.getMonth(), 1)))
  const [to, setTo] = useState(iso(now))
  const [downloading, setDownloading] = useState(false)
  const [pdfError, setPdfError] = useState<string | null>(null)
  const { data, isPending, isFetching, isError, refetch } = useQuery({
    queryKey: ['trips-mine', { page, carId }],
    placeholderData: keepPreviousData,
    queryFn: () => api<TripsPage>(`/api/trips/mine?${new URLSearchParams({ page: String(page), pageSize: String(PAGE_SIZE), carId })}`),
  })

  async function downloadPdf() {
    setPdfError(null)
    const f = new Date(`${from}T00:00:00Z`)
    const t = new Date(`${to}T00:00:00Z`)
    if (Number.isNaN(f.getTime()) || Number.isNaN(t.getTime())) return setPdfError('Choose both dates')
    if (f > t) return setPdfError('The start date must not be after the end date')
    if ((t.getTime() - f.getTime()) / 86_400_000 + 1 > MAX_DAYS) return setPdfError(`Date range cannot exceed ${MAX_DAYS} days`)
    setDownloading(true)
    try {
      await downloadFile(`/api/trips/mine.pdf?${new URLSearchParams({ from, to, carId })}`, `my-trips-${from}-to-${to}.pdf`)
    } catch {
      setPdfError('Could not make the PDF. Please try again.')
    } finally {
      setDownloading(false)
    }
  }

  return (
    <div className="space-y-6">
      <TripDetail trip={selected} onClose={() => setSelected(null)} />
      <PageHeader title="My trips">
        {data && (
          <>
            Total mileage travelled: <span className="font-mono font-medium text-foreground">{data.totalMileage.toLocaleString()} km</span>
          </>
        )}
      </PageHeader>

      <div className="grid grid-cols-2 items-end gap-3 rounded-lg border bg-card p-4 md:flex md:flex-wrap md:gap-4">
        <div className="space-y-1.5">
          <Label htmlFor="report-from">From</Label>
          <Input id="report-from" type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="report-to">To</Label>
          <Input id="report-to" type="date" value={to} onChange={(e) => setTo(e.target.value)} />
        </div>
        <div className="col-span-2 space-y-1.5 md:col-span-1 md:w-64">
          <Label htmlFor="trip-car">Car</Label>
          <CarFilter
            id="trip-car"
            endpoint="/api/trips/mine/cars"
            value={carId}
            onChange={(id) => {
              setCarId(id)
              setPage(1)
            }}
          />
        </div>
        <LoadingButton variant="outline" loading={downloading} onClick={downloadPdf} className="col-span-2 md:col-span-1">
          <Download /> Download PDF
        </LoadingButton>
      </div>
      {pdfError && (
        <p role="alert" className="text-sm text-destructive">
          {pdfError}
        </p>
      )}

      {isPending ? (
        <div role="status" aria-label="Loading" className="space-y-3">
          {[0, 1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-24 w-full" />
          ))}
        </div>
      ) : isError ? (
        <RetryMessage onRetry={refetch}>Could not load your trips.</RetryMessage>
      ) : data.items.length === 0 ? (
        <p className="text-muted-foreground">{carId ? 'You have no trips in that car.' : 'You have not recorded any trips yet.'}</p>
      ) : (
        <>
          <ul className="space-y-3">
            {data.items.map((t) => (
              <li key={t._id}>
                <TripRow trip={t} detail={carLabel(t.car)} onOpen={setSelected} />
              </li>
            ))}
          </ul>
          <Pagination page={page} total={data?.total ?? 0} pageSize={PAGE_SIZE} onPage={setPage} loading={isFetching} />
        </>
      )}
    </div>
  )
}
