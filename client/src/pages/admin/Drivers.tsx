import { useQueryClient } from '@tanstack/react-query'
import { History, KeyRound, Plus } from 'lucide-react'
import { useState } from 'react'
import { DriverFormDialog, ResetPasswordDialog, type Driver } from '@/components/admin/DriverDialogs'
import { EntityTable, type Column } from '@/components/admin/EntityTable'
import { HistorySheet } from '@/components/admin/HistorySheet'
import { StatusBadge } from '@/components/admin/StatusBadge'
import { StatusDialog } from '@/components/admin/StatusDialog'
import { Button } from '@/components/ui/button'

const columns: Column<Driver>[] = [
  { header: 'Name', cell: (d) => <span className="font-medium">{d.name}</span> },
  { header: 'Username', cell: (d) => <span className="font-mono">{d.username}</span> },
  { header: 'Role', cell: (d) => (d.role === 'admin' ? 'Administrator' : 'Driver') },
  { header: 'Status', cell: (d) => <StatusBadge active={d.isActive} />, badge: true },
]

export default function Drivers() {
  const qc = useQueryClient()
  const refresh = () => qc.invalidateQueries({ queryKey: ['drivers'] })
  const [statusTarget, setStatusTarget] = useState<Driver | null>(null)
  const [historyTarget, setHistoryTarget] = useState<Driver | null>(null)
  const [resetTarget, setResetTarget] = useState<Driver | null>(null)
  const [adding, setAdding] = useState(false)

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-semibold">Drivers</h1>
        <p className="text-sm text-muted-foreground">
          Deactivate people who have left. They lose access immediately; their mileage history is kept.
        </p>
      </div>

      <EntityTable<Driver>
        queryKey="drivers"
        endpoint="/api/users"
        columns={columns}
        rowKey={(d) => d._id}
        searchPlaceholder="Search name, username or email…"
        toolbar={
          <Button onClick={() => setAdding(true)}>
            <Plus /> Add driver
          </Button>
        }
        actions={(d) => (
          <div className="flex items-center justify-end gap-1">
            <Button variant="ghost" size="icon" aria-label={`Reset password for ${d.name}`} onClick={() => setResetTarget(d)}>
              <KeyRound />
            </Button>
            <Button variant="ghost" size="icon" aria-label={`History for ${d.name}`} onClick={() => setHistoryTarget(d)}>
              <History />
            </Button>
            <Button
              variant={d.isActive ? 'outline' : 'default'}
              size="sm"
              aria-label={`${d.isActive ? 'Deactivate' : 'Reactivate'} ${d.name}`}
              onClick={() => setStatusTarget(d)}
            >
              {d.isActive ? 'Deactivate' : 'Reactivate'}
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
      {adding && <DriverFormDialog open onOpenChange={(o) => !o && setAdding(false)} onDone={refresh} />}
    </div>
  )
}
