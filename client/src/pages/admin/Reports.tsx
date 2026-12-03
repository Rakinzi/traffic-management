import { Download } from 'lucide-react'
import { useState } from 'react'
import { LoadingButton } from '@/components/LoadingButton'
import { DateField } from '@/components/DateField'
import { TableSkeleton } from '@/components/TableSkeleton'
import { PageHeader } from '@/components/PageHeader'
import { Pagination } from '@/components/Pagination'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { api, ApiError } from '@/lib/api'
import { downloadFile } from '@/lib/download'
import { rangeLabel } from '@/lib/format'
import { cn } from '@/lib/utils'

interface Row {
  id: string
  name: string
  plate?: string
  username?: string
  isActive: boolean
  trips: number
  distance: number
}

const MAX_DAYS = 366
const PAGE_SIZE = 10
const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`

export default function Reports() {
  const now = new Date()
  const [from, setFrom] = useState(iso(new Date(now.getFullYear(), now.getMonth(), 1)))
  const [to, setTo] = useState(iso(now))
  const [groupBy, setGroupBy] = useState<'driver' | 'car'>('driver')
  const [rows, setRows] = useState<Row[] | null>(null)
  const [ranGroupBy, setRanGroupBy] = useState<'driver' | 'car'>('driver')
  // The exact range on screen, so the PDF matches the table even if the inputs are edited afterwards.
  const [page, setPage] = useState(1)
  const [ran, setRan] = useState<{ from: string; to: string } | null>(null)
  const [downloading, setDownloading] = useState(false)
  const [running, setRunning] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function run() {
    setError(null)
    const f = new Date(`${from}T00:00:00Z`)
    const t = new Date(`${to}T00:00:00Z`)
    if (Number.isNaN(f.getTime()) || Number.isNaN(t.getTime())) return setError('Choose both dates')
    if (f > t) return setError('The start date must not be after the end date')
    if ((t.getTime() - f.getTime()) / 86_400_000 + 1 > MAX_DAYS) return setError(`Date range cannot exceed ${MAX_DAYS} days`)

    setRunning(true)
    try {
      setRows(await api<Row[]>(`/api/reports/mileage?${new URLSearchParams({ from, to, groupBy })}`))
      setRanGroupBy(groupBy)
      setPage(1)
      setRan({ from, to })
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not reach the server. Please try again.')
    } finally {
      setRunning(false)
    }
  }

  async function downloadPdf() {
    if (!ran) return
    setError(null)
    setDownloading(true)
    try {
      const query = new URLSearchParams({ ...ran, groupBy: ranGroupBy })
      await downloadFile(`/api/reports/mileage.pdf?${query}`, `mileage-by-${ranGroupBy}-${ran.from}-to-${ran.to}.pdf`)
    } catch {
      setError('Could not make the PDF. Please try again.')
    } finally {
      setDownloading(false)
    }
  }

  const pdfButton = (
    <LoadingButton variant="outline" size="lg" loading={downloading} onClick={downloadPdf} className="max-md:w-full">
      <Download /> Download PDF
    </LoadingButton>
  )
  const shown = rows?.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE) ?? []
  const total = rows?.reduce((sum, r) => sum + r.distance, 0) ?? 0
  const totalTrips = rows?.reduce((sum, r) => sum + r.trips, 0) ?? 0
  const noun = ranGroupBy === 'car' ? 'car' : 'driver'

  return (
    <div className="space-y-8">
      <PageHeader title="Mileage report">
        Deactivated cars and drivers are included and marked Inactive, so past totals stay complete.
      </PageHeader>

      <div className="grid grid-cols-2 gap-x-4 gap-y-4 border-b pb-8 sm:flex sm:flex-wrap sm:items-end sm:gap-x-5">
        <DateField id="from" label="From" value={from} onChange={setFrom} />
        <DateField id="to" label="To" value={to} onChange={setTo} />
        <div className="col-span-2 space-y-1.5 sm:col-span-1">
          <span className="text-sm text-muted-foreground">Group by</span>
          <div className="flex h-11 rounded-lg border bg-card p-0.5" role="group" aria-label="Group by">
            {(['driver', 'car'] as const).map((g) => (
              <button
                key={g}
                type="button"
                aria-pressed={groupBy === g}
                onClick={() => setGroupBy(g)}
                className={cn(
                  'rounded-md px-5 max-sm:flex-1 text-sm font-medium outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring',
                  groupBy === g ? 'bg-foreground text-background' : 'text-muted-foreground hover:text-foreground',
                )}
              >
                {g === 'driver' ? 'Driver' : 'Car'}
              </button>
            ))}
          </div>
        </div>
        <LoadingButton size="lg" className="col-span-2 h-11 px-5 max-sm:w-full sm:col-span-1" loading={running} onClick={run}>
          Run report
        </LoadingButton>
      </div>

      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}

      {running ? (
        <TableSkeleton rows={5} cols={3} />
      ) : rows === null ? (
        <p className="text-muted-foreground">Choose a date range and run the report.</p>
      ) : rows.length === 0 ? (
        <p className="text-muted-foreground">No trips in that range.</p>
      ) : (
        <section aria-label="Report results" className="space-y-6">
          <div className="flex flex-col gap-4 sm:flex-row sm:flex-wrap sm:items-end sm:justify-between">
            <div>
              <h2 className="font-semibold">
                {ran ? rangeLabel(ran.from, ran.to) : ''}, by {noun}
              </h2>
              <p className="mt-2 flex flex-wrap items-baseline gap-x-4">
                <span className="text-5xl font-semibold tabular-nums">
                  {total.toLocaleString()} <span className="text-xl font-normal text-muted-foreground">km</span>
                </span>
                <span className="text-muted-foreground">
                  {totalTrips} {totalTrips === 1 ? 'trip' : 'trips'} by {rows.length} {noun}
                  {rows.length === 1 ? '' : 's'}
                </span>
              </p>
            </div>
            {pdfButton}
          </div>

          <Table>
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead className="h-12 px-2 text-sm font-medium text-muted-foreground">
                  {ranGroupBy === 'car' ? 'Car' : 'Driver'}
                </TableHead>
                <TableHead className="h-12 px-2 text-right text-sm font-medium text-muted-foreground">Trips</TableHead>
                <TableHead className="h-12 px-2 text-right text-sm font-medium text-muted-foreground">Distance</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {shown.map((r) => (
                <TableRow key={r.id}>
                  <TableCell className="px-2 py-4">
                    <span className="block font-semibold">
                      {r.name}
                      {!r.isActive && (
                        <span className="ml-2 rounded-full bg-muted px-2 py-0.5 text-xs font-normal text-muted-foreground">Inactive</span>
                      )}
                    </span>
                    <span className="block text-sm text-muted-foreground">{r.plate ?? r.username}</span>
                  </TableCell>
                  <TableCell className="px-2 py-4 text-right tabular-nums">{r.trips}</TableCell>
                  <TableCell className="px-2 py-4 text-right tabular-nums">
                    <span className="font-medium">{r.distance.toLocaleString()}</span> <span className="text-muted-foreground">km</span>
                  </TableCell>
                </TableRow>
              ))}
              <TableRow className="border-t-2 border-foreground hover:bg-transparent">
                <TableCell className="px-2 py-4 font-semibold">Total</TableCell>
                <TableCell className="px-2 py-4 text-right font-semibold tabular-nums">{totalTrips}</TableCell>
                <TableCell className="px-2 py-4 text-right font-semibold tabular-nums">
                  {total.toLocaleString()} <span className="font-normal text-muted-foreground">km</span>
                </TableCell>
              </TableRow>
            </TableBody>
          </Table>
        </section>
      )}
      {rows && rows.length > PAGE_SIZE && <Pagination page={page} total={rows.length} pageSize={PAGE_SIZE} onPage={setPage} />}
    </div>
  )
}
