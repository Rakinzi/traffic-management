import { useState } from 'react'
import { LoadingButton } from '@/components/LoadingButton'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { api, ApiError } from '@/lib/api'

interface Props {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** The state the entity will be put into. */
  active: boolean
  /** e.g. "Toyota Allex (AEQ9639)" */
  label: string
  kind: 'car' | 'driver'
  endpoint: string
  onDone: () => void
}

export function StatusDialog({ open, onOpenChange, active, label, kind, endpoint, onDone }: Props) {
  const [reason, setReason] = useState('')
  const [error, setError] = useState<string | null>(null)
  const verb = active ? 'Reactivate' : 'Deactivate'

  const consequence = active
    ? kind === 'car'
      ? 'It will appear as a choice for new trips again.'
      : 'They will be able to sign in again.'
    : kind === 'car'
      ? 'It will no longer appear as a choice for new trips. Past trips and reports are kept.'
      : 'They will be signed out and unable to sign in. Their mileage history is kept.'

  async function confirm() {
    setError(null)
    try {
      await api(endpoint, { method: 'PATCH', body: { active, reason: reason.trim() || undefined } })
      onDone()
      onOpenChange(false)
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not reach the server. Please try again.')
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>
            {verb} {label}?
          </DialogTitle>
          <DialogDescription>{consequence}</DialogDescription>
        </DialogHeader>
        <div className="space-y-1.5">
          <Label htmlFor="status-reason">Reason (optional)</Label>
          <Textarea id="status-reason" value={reason} maxLength={500} onChange={(e) => setReason(e.target.value)} />
        </div>
        {error && (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        )}
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <LoadingButton onClick={confirm}>Yes, {verb.toLowerCase()}</LoadingButton>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
