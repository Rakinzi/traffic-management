import { useQueryClient } from '@tanstack/react-query'
import { Bike, Car as CarIcon, History, Pencil, Plus, Power } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Link } from 'react-router-dom'
import { CarFormDialog, type Car } from '@/components/admin/CarFormDialog'
import { CarPhoto } from '@/components/CarPhoto'
import type { CarWithUsage } from '@/components/CarCard'
import { PlateChip } from '@/components/PlateChip'
import type { ReactNode } from 'react'
import { formatDay } from '@/lib/format'
import { EntityTable, type Column, type Counts } from '@/components/admin/EntityTable'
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
        <CarPhoto
          car={c}
          className="size-11 rounded-lg border"
          iconClassName="size-5"
          icon={/\b(bike|motorbike|motorcycle)\b/i.test(c.name) ? Bike : CarIcon}
        />
        <Link to={`/admin/cars/${c._id}`} className="font-semibold hover:underline">
          {c.name}
        </Link>
      </span>
    ),
  },
  { header: 'Plate', cell: (c) => <PlateChip plate={c.plate} spaced /> },
  {
    header: 'Mileage',
    className: 'text-right',
    cell: (c) => (
      <span className="font-mono tabular-nums">
        {c.currentMileage.toLocaleString()} <span className="text-muted-foreground">km</span>
      </span>
    ),
  },
  {
    header: 'Last driven',
    cell: (c) => <span className="text-muted-foreground">{c.lastTripAt ? formatDay(c.lastTripAt) : 'Never driven'}</span>,
  },
  { header: 'Status', cell: (c) => <StatusBadge active={c.isActive} />, badge: true },
]

/** One car as a card for the grid view: photo (or its plate), the facts, then the same actions as the list row. */
function AdminCarCard({ car, actions }: { car: CarWithUsage; actions: ReactNode }) {
  return (
    <article className="flex h-full flex-col overflow-hidden rounded-xl border bg-card">
      <CarPhoto car={car} showPlate className="aspect-[16/10] w-full" />
      <div className="flex flex-1 flex-col gap-3 p-4">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0 space-y-1">
            <Link to={`/admin/cars/${car._id}`} className="block truncate font-medium hover:underline">
              {car.name}
            </Link>
            <PlateChip plate={car.plate} />
          </div>
          <StatusBadge active={car.isActive} />
        </div>
        <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
          <dt className="text-muted-foreground">Mileage</dt>
          <dd className="text-right font-mono">{car.currentMileage.toLocaleString()} km</dd>
          <dt className="text-muted-foreground">Last driven</dt>
          <dd className="text-right text-muted-foreground">{car.lastTripAt ? formatDay(car.lastTripAt) : 'Never'}</dd>
        </dl>
        <div className="mt-auto border-t pt-3">{actions}</div>
      </div>
    </article>
  )
}

export default function Cars() {
  const qc = useQueryClient()
  const refresh = () => qc.invalidateQueries({ queryKey: ['cars'] })
  const [statusTarget, setStatusTarget] = useState<Car | null>(null)
  const [historyTarget, setHistoryTarget] = useState<Car | null>(null)
  const [formTarget, setFormTarget] = useState<Car | 'new' | null>(null)
  const [counts, setCounts] = useState<Counts | null>(null)
  // The dashboard's Add car button arrives here with ?add=1: open the form once and tidy the address.
  const [params, setParams] = useSearchParams()
  useEffect(() => {
    if (!params.get('add')) return
    setFormTarget('new')
    setParams({}, { replace: true })
  }, [params, setParams])

  const rowActions = (c: CarWithUsage): ReactNode => (
    <div className="flex items-center justify-end gap-1">
      <Button variant="ghost" size="icon" title="Edit" aria-label={`Edit ${c.name}`} onClick={() => setFormTarget(c)}>
        <Pencil />
      </Button>
      <Button variant="ghost" size="icon" title="History" aria-label={`History for ${c.name}`} onClick={() => setHistoryTarget(c)}>
        <History />
      </Button>
      <Button
        variant="ghost"
        size="icon"
        title={c.isActive ? 'Deactivate' : 'Reactivate'}
        aria-label={`${c.isActive ? 'Deactivate' : 'Reactivate'} ${c.name}`}
        className={c.isActive ? 'hover:bg-destructive/10 hover:text-destructive' : 'text-primary hover:text-primary'}
        onClick={() => setStatusTarget(c)}
      >
        <Power />
      </Button>
    </div>
  )

  return (
    <div className="space-y-6">
      <PageHeader
        title="Cars"
        count={counts?.all}
        actions={
          <Button size="lg" onClick={() => setFormTarget('new')}>
            <Plus /> Add car
          </Button>
        }
      >
        Deactivate cars that have left the fleet. They stop appearing for new trips; past trips and reports are kept.
      </PageHeader>

      <EntityTable<CarWithUsage>
        queryKey="cars"
        endpoint="/api/cars"
        columns={columns}
        rowKey={(c) => c._id}
        searchPlaceholder="Search name or plate…"
        noun="cars"
        sortedBy="Sorted by name, A to Z"
        onCounts={setCounts}
        actions={rowActions}
        rowName={(c) => c.name}
        rowMenu={(c) => [
          { label: 'Edit', onSelect: () => setFormTarget(c) },
          { label: 'History', onSelect: () => setHistoryTarget(c) },
          { label: c.isActive ? 'Deactivate' : 'Reactivate', danger: c.isActive, onSelect: () => setStatusTarget(c) },
        ]}
        phoneRow={(c) => (
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0 space-y-2">
              <PlateChip plate={c.plate} spaced className="px-3 py-1 text-base" />
              <Link to={`/admin/cars/${c._id}`} className="block truncate text-lg font-semibold">
                {c.name}
                {!c.isActive && (
                  <span className="ml-2 rounded-full bg-muted px-2 py-0.5 text-xs font-normal text-muted-foreground">Inactive</span>
                )}
              </Link>
            </div>
            <div className="shrink-0 text-right">
              <p className="text-lg font-medium tabular-nums">
                {c.currentMileage.toLocaleString()} <span className="text-sm font-normal text-muted-foreground">km</span>
              </p>
              <p className="text-muted-foreground">{c.lastTripAt ? formatDay(c.lastTripAt) : 'Never driven'}</p>
            </div>
          </div>
        )}
        renderCard={(c) => <AdminCarCard car={c} actions={rowActions(c)} />}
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
