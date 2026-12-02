import { Download } from 'lucide-react'
import { useState } from 'react'
import { StatusBadge } from '@/components/admin/StatusBadge'
import { LoadingButton } from '@/components/LoadingButton'
import { TableSkeleton } from '@/components/TableSkeleton'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Pagination } from '@/components/Pagination'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { api, ApiError } from '@/lib/api'
import { downloadFile } from '@/lib/download'
import { usePhone } from '@/lib/useMediaQuery'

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
const PAGE_SIZE = 20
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
  const phone = usePhone()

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
    <LoadingButton variant="outline" loading={downloading} onClick={downloadPdf} className="max-md:w-full">
      <Download /> Download PDF
    </LoadingButton>
  )
  const shown = rows?.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE) ?? []
  const total = rows?.reduce((sum, r) => sum + r.distance, 0) ?? 0

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold">Mileage report</h1>
        <p className="text-sm text-muted-foreground">
          Includes deactivated cars and drivers, marked Inactive, so historical totals stay complete.
        </p>
      </div>

      <div className="grid grid-cols-2 items-end gap-3 rounded-lg border bg-card p-4 md:flex md:flex-wrap md:gap-4">
        <div className="space-y-1.5">
          <Label htmlFor="from">From</Label>
          <Input id="from" type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="to">To</Label>
          <Input id="to" type="date" value={to} onChange={(e) => setTo(e.target.value)} />
        </div>
        <div className="col-span-2 space-y-1.5 md:col-span-1">
          <span className="text-sm font-medium">Group by</span>
          <div className="grid grid-cols-2 gap-1 rounded-lg bg-muted p-1 md:flex" role="group" aria-label="Group by">
            {(['driver', 'car'] as const).map((g) => (
              <Button key={g} size="sm" variant={groupBy === g ? 'default' : 'ghost'} aria-pressed={groupBy === g} onClick={() => setGroupBy(g)}>
                {g === 'driver' ? 'Driver' : 'Car'}
              </Button>
            ))}
          </div>
        </div>
        <LoadingButton className="col-span-2 md:col-span-1" loading={running} onClick={run}>
          Run report
        </LoadingButton>
      </div>

      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}

      {running ? (
        <TableSkeleton rows={5} cols={4} />
      ) : rows === null ? (
        <p className="text-muted-foreground">Choose a date range and run the report.</p>
      ) : rows.length === 0 ? (
        <p className="text-muted-foreground">No trips in that range.</p>
      ) : phone ? (
        <div className="space-y-3">
          {pdfButton}
          <ul className="space-y-3">
            {shown.map((r) => (
              <li key={r.id} className="rounded-lg border bg-card p-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="font-medium">{r.name}</p>
                    <p className="font-mono text-sm text-muted-foreground">{r.plate ?? r.username}</p>
                  </div>
                  <StatusBadge active={r.isActive} />
                </div>
                <p className="mt-2 flex justify-between font-mono text-sm">
                  <span>{r.trips} trips</span>
                  <span>{r.distance.toLocaleString()} km</span>
                </p>
              </li>
            ))}
          </ul>
          <p className="flex justify-between rounded-lg bg-muted px-4 py-3 font-medium">
            <span>Total</span>
            <span className="font-mono">{total.toLocaleString()} km</span>
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          <div className="flex justify-end">{pdfButton}</div>
          <div className="rounded-lg border bg-card">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{ranGroupBy === 'car' ? 'Car' : 'Driver'}</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Trips</TableHead>
                <TableHead className="text-right">Distance</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {shown.map((r) => (
                <TableRow key={r.id}>
                  <TableCell>
                    <span className="font-medium">{r.name}</span>{' '}
                    <span className="font-mono text-muted-foreground">{r.plate ?? r.username}</span>
                  </TableCell>
                  <TableCell>
                    <StatusBadge active={r.isActive} />
                  </TableCell>
                  <TableCell className="text-right font-mono">{r.trips}</TableCell>
                  <TableCell className="text-right font-mono">{r.distance.toLocaleString()} km</TableCell>
                </TableRow>
              ))}
              <TableRow>
                <TableCell colSpan={3} className="font-medium">
                  Total
                </TableCell>
                <TableCell className="text-right font-mono font-medium">{total.toLocaleString()} km</TableCell>
              </TableRow>
            </TableBody>
          </Table>
          </div>
        </div>
      )}
      {rows && rows.length > PAGE_SIZE && <Pagination page={page} total={rows.length} pageSize={PAGE_SIZE} onPage={setPage} />}
    </div>
  )
}
