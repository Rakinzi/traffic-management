import { useQueryClient } from '@tanstack/react-query'
import { History, KeyRound, Pencil, Plus, Trash2 } from 'lucide-react'
import { useContext, useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { AuthContext } from '@/auth/AuthProvider'
import { DeleteDriverDialog, DriverFormDialog, EditDriverDialog, ResetPasswordDialog, type Driver } from '@/components/admin/DriverDialogs'
import { EntityTable, type Column } from '@/components/admin/EntityTable'
import { HistorySheet } from '@/components/admin/HistorySheet'
import { StatusBadge } from '@/components/admin/StatusBadge'
import { StatusDialog } from '@/components/admin/StatusDialog'
import { PageHeader } from '@/components/PageHeader'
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
  const [editTarget, setEditTarget] = useState<Driver | null>(null)
  const [deleteTarget, setDeleteTarget] = useState<Driver | null>(null)
  const [adding, setAdding] = useState(false)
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
      <PageHeader title="Drivers">
        Deactivate people who have left. They lose access immediately; their mileage history is kept. Delete is only for accounts with no trips.
      </PageHeader>

      <EntityTable<Driver>
        noun="drivers"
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
            <Button variant="ghost" size="icon" aria-label={`Edit ${d.name}`} onClick={() => setEditTarget(d)}>
              <Pencil />
            </Button>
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
            {d._id !== me?.id && (
              <Button variant="ghost" size="icon" aria-label={`Delete ${d.name}`} onClick={() => setDeleteTarget(d)}>
                <Trash2 />
              </Button>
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
