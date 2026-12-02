import { useState, type FormEvent } from 'react'
import { LoadingButton } from '@/components/LoadingButton'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { api, ApiError } from '@/lib/api'

export interface Driver {
  _id: string
  name: string
  username: string
  email?: string
  role: 'driver' | 'admin'
  isActive: boolean
  mustChangePassword: boolean
}

interface DialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  onDone: () => void
}

function errorMessage(err: unknown) {
  return err instanceof ApiError ? err.message : 'Could not reach the server. Please try again.'
}

export function DriverFormDialog({ open, onOpenChange, onDone }: DialogProps) {
  const [name, setName] = useState('')
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [role, setRole] = useState<'driver' | 'admin'>('driver')
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    setError(null)
    if (password.length < 8) return setError('The temporary password must be at least 8 characters')
    setSaving(true)
    try {
      await api('/api/users', { method: 'POST', body: { name, username, password, role } })
      onDone()
      onOpenChange(false)
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setSaving(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <form onSubmit={onSubmit} className="space-y-4" noValidate>
          <DialogHeader>
            <DialogTitle>Add a driver</DialogTitle>
            <DialogDescription>They will be asked to choose their own password at first sign-in.</DialogDescription>
          </DialogHeader>
          <div className="space-y-1.5">
            <Label htmlFor="drv-name">Name</Label>
            <Input id="drv-name" value={name} onChange={(e) => setName(e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="drv-username">Username</Label>
            <Input id="drv-username" autoCapitalize="none" value={username} onChange={(e) => setUsername(e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="drv-password">Temporary password</Label>
            <Input id="drv-password" type="password" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="drv-role">Role</Label>
            <select
              id="drv-role"
              value={role}
              onChange={(e) => setRole(e.target.value as 'driver' | 'admin')}
              className="h-8 w-full rounded-lg border border-input bg-transparent px-2.5 text-sm"
            >
              <option value="driver">Driver</option>
              <option value="admin">Administrator</option>
            </select>
          </div>
          {error && (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          )}
          <DialogFooter>
            <LoadingButton type="submit" loading={saving}>
              Add driver
            </LoadingButton>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

export function ResetPasswordDialog({ driver, open, onOpenChange, onDone }: DialogProps & { driver: Driver }) {
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    setError(null)
    if (password.length < 8) return setError('The temporary password must be at least 8 characters')
    setSaving(true)
    try {
      await api(`/api/users/${driver._id}/reset-password`, { method: 'POST', body: { password } })
      onDone()
      onOpenChange(false)
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setSaving(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <form onSubmit={onSubmit} className="space-y-4" noValidate>
          <DialogHeader>
            <DialogTitle>Reset password for {driver.name}</DialogTitle>
            <DialogDescription>
              They will be signed out everywhere and must choose a new password at next sign-in.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-1.5">
            <Label htmlFor="reset-password">Temporary password</Label>
            <Input id="reset-password" type="password" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} />
          </div>
          {error && (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          )}
          <DialogFooter>
            <LoadingButton type="submit" loading={saving}>
              Reset password
            </LoadingButton>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

const selectClass = 'h-8 w-full rounded-lg border border-input bg-transparent px-2.5 text-sm disabled:opacity-50'

export function EditDriverDialog({
  driver,
  isSelf,
  open,
  onOpenChange,
  onDone,
}: DialogProps & { driver: Driver; isSelf: boolean }) {
  const [name, setName] = useState(driver.name)
  const [email, setEmail] = useState(driver.email ?? '')
  const [role, setRole] = useState(driver.role)
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    setError(null)
    if (!name.trim()) return setError('Enter a name')
    setSaving(true)
    try {
      const body: Record<string, string> = { name }
      if (email.trim()) body.email = email
      if (role !== driver.role) body.role = role
      await api(`/api/users/${driver._id}`, { method: 'PATCH', body })
      onDone()
      onOpenChange(false)
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setSaving(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <form onSubmit={onSubmit} className="space-y-4" noValidate>
          <DialogHeader>
            <DialogTitle>Edit {driver.name}</DialogTitle>
            <DialogDescription>The username cannot be changed. A new role signs them out so it applies straight away.</DialogDescription>
          </DialogHeader>
          <div className="space-y-1.5">
            <Label htmlFor="edit-name">Name</Label>
            <Input id="edit-name" value={name} onChange={(e) => setName(e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="edit-email">Email</Label>
            <Input id="edit-email" type="email" autoCapitalize="none" value={email} onChange={(e) => setEmail(e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="edit-role">Role</Label>
            <select id="edit-role" value={role} disabled={isSelf} onChange={(e) => setRole(e.target.value as Driver['role'])} className={selectClass}>
              <option value="driver">Driver</option>
              <option value="admin">Administrator</option>
            </select>
            {isSelf && <p className="text-xs text-muted-foreground">You cannot change your own role.</p>}
          </div>
          {error && (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          )}
          <DialogFooter>
            <LoadingButton type="submit" loading={saving}>
              Save changes
            </LoadingButton>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

export function DeleteDriverDialog({ driver, open, onOpenChange, onDone }: DialogProps & { driver: Driver }) {
  const [error, setError] = useState<string | null>(null)
  const [deleting, setDeleting] = useState(false)

  async function confirm() {
    setError(null)
    setDeleting(true)
    try {
      await api(`/api/users/${driver._id}`, { method: 'DELETE' })
      onDone()
      onOpenChange(false)
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setDeleting(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Delete {driver.name}?</DialogTitle>
          <DialogDescription>
            This removes the account for good and cannot be undone. It only works for people with no recorded trips; for
            anyone else, deactivate them to keep their history.
          </DialogDescription>
        </DialogHeader>
        {error && (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        )}
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <LoadingButton variant="destructive" loading={deleting} onClick={confirm}>
            Yes, delete
          </LoadingButton>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
