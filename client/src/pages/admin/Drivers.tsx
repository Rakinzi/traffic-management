import { useQueryClient } from '@tanstack/react-query'
import { Plus } from 'lucide-react'
import { useContext, useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { AuthContext } from '@/auth/AuthProvider'
import { DeleteDriverDialog, DriverFormDialog, EditDriverDialog, ResetPasswordDialog, type Driver } from '@/components/admin/DriverDialogs'
import { EntityTable, type Column, type Counts } from '@/components/admin/EntityTable'
import { HistorySheet } from '@/components/admin/HistorySheet'
import { StatusDialog } from '@/components/admin/StatusDialog'
import { PageHeader } from '@/components/PageHeader'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'

type DriverRow = Driver & { tripCount?: number; totalKm?: number }

const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join('')

const columns: Column<DriverRow>[] = [
  {
    header: 'Name',
    cell: (d) => (
      <span className="flex items-center gap-3">
        <span className="grid size-10 shrink-0 place-items-center rounded-full border bg-muted text-xs font-semibold" aria-hidden="true">
          {initials(d.name)}
        </span>
        <span className="min-w-0">
          <span className="block truncate font-semibold">
            {d.name}
            {!d.isActive && (
              <span className="ml-2 rounded-full bg-muted px-2 py-0.5 text-xs font-normal text-muted-foreground">Inactive</span>
            )}
          </span>
          <span className="block truncate text-sm text-muted-foreground">{d.username}</span>
        </span>
      </span>
    ),
  },
  { header: 'Role', cell: (d) => (d.role === 'admin' ? 'Administrator' : 'Driver') },
  {
    header: 'Trips',
    cell: (d) =>
      d.tripCount ? (
        <span>
          {d.tripCount} {d.tripCount === 1 ? 'trip' : 'trips'}, <span className="font-semibold">{(d.totalKm ?? 0).toLocaleString()}</span>{' '}
          <span className="text-muted-foreground">km</span>
        </span>
      ) : (
        <span className="text-muted-foreground">No trips</span>
      ),
  },
]

/** A quiet text button for a row action: red only for the one that takes access away. */
function TextAction({
  label,
  danger,
  muted,
  onClick,
  children,
}: {
  label: string
  danger?: boolean
  muted?: boolean
  onClick: () => void
  children: React.ReactNode
}) {
  return (
    <button
      type="button"
      aria-label={label}
      onClick={onClick}
      className={cn(
        'rounded-sm outline-none transition-colors hover:underline focus-visible:ring-2 focus-visible:ring-ring',
        danger ? 'text-primary' : muted ? 'text-muted-foreground hover:text-foreground' : 'text-foreground/80 hover:text-foreground',
      )}
    >
      {children}
    </button>
  )
}

export default function Drivers() {
  const qc = useQueryClient()
  const refresh = () => qc.invalidateQueries({ queryKey: ['drivers'] })
  const [statusTarget, setStatusTarget] = useState<Driver | null>(null)
  const [historyTarget, setHistoryTarget] = useState<Driver | null>(null)
  const [resetTarget, setResetTarget] = useState<Driver | null>(null)
  const [editTarget, setEditTarget] = useState<Driver | null>(null)
  const [deleteTarget, setDeleteTarget] = useState<Driver | null>(null)
  const [adding, setAdding] = useState(false)
  const [counts, setCounts] = useState<Counts | null>(null)
  // The dashboard's Add driver button arrives here with ?add=1: open the form once and tidy the address.
  const [params, setParams] = useSearchParams()
  useEffect(() => {
    if (!params.get('add')) return
    setAdding(true)
    setParams({}, { replace: true })
  }, [params, setParams])
  const me = useContext(AuthContext)?.user

  return (
    <div className="space-y-6">
      <PageHeader
        title="Drivers"
        actions={
          <Button size="lg" onClick={() => setAdding(true)}>
            <Plus /> Add driver
          </Button>
        }
      >
        {counts
          ? `${counts.all} ${counts.all === 1 ? 'person' : 'people'}, ${counts.inactive === 0 ? (counts.all === 1 ? 'active' : 'both active') : `${counts.active} active`}. `
          : ''}
        Deactivate people who have left: they lose access straight away, and their mileage history is kept.
      </PageHeader>

      <EntityTable<DriverRow>
        variant="open"
        noun="drivers"
        sortedBy="Sorted by name"
        onCounts={setCounts}
        queryKey="drivers"
        endpoint="/api/users"
        columns={columns}
        rowKey={(d) => d._id}
        searchPlaceholder="Search name, username or email"
        rowName={(d) => d.name}
        rowMenu={(d) => [
          { label: 'Edit', onSelect: () => setEditTarget(d) },
          { label: 'Reset password', onSelect: () => setResetTarget(d) },
          { label: 'History', onSelect: () => setHistoryTarget(d) },
          ...(d._id !== me?.id
            ? [{ label: d.isActive ? 'Deactivate' : 'Reactivate', danger: d.isActive, onSelect: () => setStatusTarget(d) }]
            : []),
          ...(d._id !== me?.id ? [{ label: 'Delete', danger: true, onSelect: () => setDeleteTarget(d) }] : []),
        ]}
        phoneRow={(d) => (
          <div className="flex items-center gap-3">
            <span
              className="grid size-11 shrink-0 place-items-center rounded-full border bg-muted text-sm font-semibold"
              aria-hidden="true"
            >
              {initials(d.name)}
            </span>
            <div className="min-w-0 flex-1">
              <p className="flex items-center gap-2 text-lg font-semibold">
                <span className="truncate">{d.name}</span>
                {!d.isActive && (
                  <span className="shrink-0 rounded-full bg-muted px-2 py-0.5 text-xs font-normal text-muted-foreground">Inactive</span>
                )}
              </p>
              <p className="truncate text-muted-foreground">{d.username}</p>
            </div>
            <div className="shrink-0 text-right">
              <p>
                {d.tripCount ? (
                  <>
                    {d.tripCount} {d.tripCount === 1 ? 'trip' : 'trips'},{' '}
                    <span className="font-semibold">{(d.totalKm ?? 0).toLocaleString()}</span>{' '}
                    <span className="text-muted-foreground">km</span>
                  </>
                ) : (
                  <span className="text-muted-foreground">No trips</span>
                )}
              </p>
              <p className="text-muted-foreground">{d.role === 'admin' ? 'Administrator' : 'Driver'}</p>
            </div>
          </div>
        )}
        actions={(d) => (
          <div className="flex flex-wrap items-center justify-end gap-x-5 gap-y-1 text-sm font-medium">
            <TextAction label={`Edit ${d.name}`} onClick={() => setEditTarget(d)}>
              Edit
            </TextAction>
            <TextAction label={`Reset password for ${d.name}`} onClick={() => setResetTarget(d)}>
              Reset password
            </TextAction>
            <TextAction label={`History for ${d.name}`} onClick={() => setHistoryTarget(d)}>
              History
            </TextAction>
            {d._id !== me?.id && (
              <TextAction
                label={`${d.isActive ? 'Deactivate' : 'Reactivate'} ${d.name}`}
                danger={d.isActive}
                onClick={() => setStatusTarget(d)}
              >
                {d.isActive ? 'Deactivate' : 'Reactivate'}
              </TextAction>
            )}
            {d._id !== me?.id && (
              <TextAction label={`Delete ${d.name}`} muted onClick={() => setDeleteTarget(d)}>
                Delete
              </TextAction>
            )}
          </div>
        )}
      />

      {statusTarget && (
        <StatusDialog
          key={statusTarget._id}
          open
          onOpenChange={(o) => !o && setStatusTarget(null)}
          active={!statusTarget.isActive}
          kind="driver"
          label={statusTarget.name}
          endpoint={`/api/users/${statusTarget._id}/status`}
          onDone={refresh}
        />
      )}
      {historyTarget && (
        <HistorySheet
          open
          onOpenChange={(o) => !o && setHistoryTarget(null)}
          title={`History: ${historyTarget.name}`}
          endpoint={`/api/users/${historyTarget._id}/history`}
        />
      )}
      {resetTarget && (
        <ResetPasswordDialog
          key={resetTarget._id}
          driver={resetTarget}
          open
          onOpenChange={(o) => !o && setResetTarget(null)}
          onDone={refresh}
        />
      )}
      {editTarget && (
        <EditDriverDialog
          key={editTarget._id}
          driver={editTarget}
          isSelf={editTarget._id === me?.id}
          open
          onOpenChange={(o) => !o && setEditTarget(null)}
          onDone={refresh}
        />
      )}
      {deleteTarget && (
        <DeleteDriverDialog
          key={deleteTarget._id}
          driver={deleteTarget}
          open
          onOpenChange={(o) => !o && setDeleteTarget(null)}
          onDone={refresh}
        />
      )}
      {adding && <DriverFormDialog open onOpenChange={(o) => !o && setAdding(false)} onDone={refresh} />}
    </div>
  )
}
