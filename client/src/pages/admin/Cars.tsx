import { useQueryClient } from '@tanstack/react-query'
import { History, Pencil, Plus } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Link } from 'react-router-dom'
import { CarFormDialog, type Car } from '@/components/admin/CarFormDialog'
import { CarPhoto } from '@/components/CarPhoto'
import type { CarWithUsage } from '@/components/CarCard'
import { PlateChip } from '@/components/PlateChip'
import { formatDay } from '@/lib/format'
import { EntityTable, type Column } from '@/components/admin/EntityTable'
import { HistorySheet } from '@/components/admin/HistorySheet'
import { StatusBadge } from '@/components/admin/StatusBadge'
import { StatusDialog } from '@/components/admin/StatusDialog'
import { PageHeader } from '@/components/PageHeader'
import { Button } from '@/components/ui/button'

const columns: Column<CarWithUsage>[] = [
  {
    header: 'Name',
    cell: (c) => (
      <span className="flex items-center gap-3">
        <CarPhoto car={c} className="size-10 rounded-md" />
        <Link to={`/admin/cars/${c._id}`} className="font-medium hover:underline">
          {c.name}
        </Link>
      </span>
    ),
  },
  { header: 'Plate', cell: (c) => <PlateChip plate={c.plate} /> },
  { header: 'Mileage', cell: (c) => <span className="font-mono">{c.currentMileage.toLocaleString()} km</span> },
  {
    header: 'Last driven',
    cell: (c) => <span className="text-muted-foreground">{c.lastTripAt ? formatDay(c.lastTripAt) : 'Never'}</span>,
  },
  { header: 'Status', cell: (c) => <StatusBadge active={c.isActive} />, badge: true },
]

export default function Cars() {
  const qc = useQueryClient()
  const refresh = () => qc.invalidateQueries({ queryKey: ['cars'] })
  const [statusTarget, setStatusTarget] = useState<Car | null>(null)
  const [historyTarget, setHistoryTarget] = useState<Car | null>(null)
  const [formTarget, setFormTarget] = useState<Car | 'new' | null>(null)
  // The dashboard's Add car button arrives here with ?add=1: open the form once and tidy the address.
  const [params, setParams] = useSearchParams()
  useEffect(() => {
    if (!params.get('add')) return
    setFormTarget('new')
    setParams({}, { replace: true })
  }, [params, setParams])

  return (
    <div className="space-y-6">
      <PageHeader title="Cars">
        Deactivate cars that have left the fleet. They stop appearing for new trips; past trips and reports are kept.
      </PageHeader>

      <EntityTable<CarWithUsage>
        queryKey="cars"
        endpoint="/api/cars"
        columns={columns}
        rowKey={(c) => c._id}
        searchPlaceholder="Search name or plate…"
        toolbar={
          <Button onClick={() => setFormTarget('new')}>
            <Plus /> Add car
          </Button>
        }
        actions={(c) => (
          <div className="flex items-center justify-end gap-1">
            <Button variant="ghost" size="icon" aria-label={`Edit ${c.name}`} onClick={() => setFormTarget(c)}>
              <Pencil />
            </Button>
            <Button variant="ghost" size="icon" aria-label={`History for ${c.name}`} onClick={() => setHistoryTarget(c)}>
              <History />
            </Button>
            <Button
              variant={c.isActive ? 'outline' : 'default'}
              size="sm"
              aria-label={`${c.isActive ? 'Deactivate' : 'Reactivate'} ${c.name}`}
              onClick={() => setStatusTarget(c)}
            >
              {c.isActive ? 'Deactivate' : 'Reactivate'}
            </Button>
          </div>
        )}
      />

      {statusTarget && (
        <StatusDialog
          key={statusTarget._id}
          open
          onOpenChange={(o) => !o && setStatusTarget(null)}
          active={!statusTarget.isActive}
          kind="car"
          label={`${statusTarget.name} (${statusTarget.plate})`}
          endpoint={`/api/cars/${statusTarget._id}/status`}
          onDone={refresh}
        />
      )}
      {historyTarget && (
        <HistorySheet
          open
          onOpenChange={(o) => !o && setHistoryTarget(null)}
          title={`History: ${historyTarget.name}`}
          endpoint={`/api/cars/${historyTarget._id}/history`}
        />
      )}
      {formTarget && (
        <CarFormDialog
          key={formTarget === 'new' ? 'new' : formTarget._id}
          car={formTarget === 'new' ? null : formTarget}
          open
          onOpenChange={(o) => !o && setFormTarget(null)}
          onDone={refresh}
        />
      )}
    </div>
  )
}
