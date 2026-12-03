import { Check, Circle } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { homeFor, useAuth } from '@/auth/AuthProvider'
import { AuthLayout } from '@/components/AuthLayout'
import { LoadingButton } from '@/components/LoadingButton'
import { PasswordField } from '@/components/PasswordField'
import { api, ApiError } from '@/lib/api'
import { cn } from '@/lib/utils'

const MIN_LENGTH = 8

function Rule({ met, children }: { met: boolean; children: React.ReactNode }) {
  return (
    <li className={cn('flex items-center gap-2 text-sm', met ? 'text-foreground' : 'text-muted-foreground')}>
      {met ? <Check className="size-4 text-emerald-600" aria-hidden /> : <Circle className="size-4" aria-hidden />}
      <span>{children}</span>
      <span className="sr-only">{met ? '(done)' : '(not yet)'}</span>
    </li>
  )
}

export default function ChangePassword() {
  const { user, refresh, logout } = useAuth()
  const navigate = useNavigate()
  const [current, setCurrent] = useState('')
  const [next, setNext] = useState('')
  const [confirm, setConfirm] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [leaving, setLeaving] = useState(false)

  const longEnough = next.length >= MIN_LENGTH
  const matches = next.length > 0 && next === confirm
  const forced = !!user?.mustChangePassword

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    setError(null)
    if (!longEnough) return setError(`New password must be at least ${MIN_LENGTH} characters`)
    if (!matches) return setError('The new passwords do not match')
    setSubmitting(true)
    try {
      await api('/api/auth/change-password', { method: 'POST', body: { currentPassword: current, newPassword: next } })
      await refresh()
      navigate(user ? homeFor({ ...user, mustChangePassword: false }) : '/', { replace: true })
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not reach the server. Please try again.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <AuthLayout
      title="Choose a new password"
      subtitle={
        forced
          ? 'Replace the temporary password you were given with one only you know. You need to do this before you continue.'
          : 'Pick a new password for your account.'
      }
    >
      <form onSubmit={onSubmit} className="mt-8 space-y-4" noValidate>
        <PasswordField
          id="current"
          label={forced ? 'Temporary password' : 'Current password'}
          autoComplete="current-password"
          value={current}
          onChange={setCurrent}
          style={{ '--i': 3 } as React.CSSProperties}
          className="enter"
        />
        <PasswordField
          id="next"
          label="New password"
          autoComplete="new-password"
          value={next}
          onChange={setNext}
          style={{ '--i': 4 } as React.CSSProperties}
          className="enter"
        >
          <ul className="space-y-1 pt-1" aria-label="Password requirements">
            <Rule met={longEnough}>At least {MIN_LENGTH} characters</Rule>
          </ul>
        </PasswordField>
        <PasswordField
          id="confirm"
          label="Confirm new password"
          autoComplete="new-password"
          value={confirm}
          onChange={setConfirm}
          style={{ '--i': 5 } as React.CSSProperties}
          className="enter"
        >
          {confirm.length > 0 && (
            <ul className="pt-1" aria-label="Confirmation">
              <Rule met={matches}>Both passwords match</Rule>
            </ul>
          )}
        </PasswordField>

        {error && (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        )}
        <LoadingButton type="submit" loading={submitting} style={{ '--i': 6 } as React.CSSProperties} className="enter w-full">
          Save password
        </LoadingButton>
        <div className="text-center">
          <LoadingButton
            type="button"
            variant="link"
            loading={leaving}
            className="h-auto p-0 text-muted-foreground"
            onClick={async () => {
              setLeaving(true)
              try {
                await logout()
                navigate('/login', { replace: true })
              } finally {
                setLeaving(false)
              }
            }}
          >
            Not you? Sign out
          </LoadingButton>
        </div>
      </form>
    </AuthLayout>
  )
}
