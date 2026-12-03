import { useState, type FormEvent } from 'react'
import { Navigate, useNavigate } from 'react-router-dom'
import { homeFor, useAuth } from '@/auth/AuthProvider'
import { AuthLayout } from '@/components/AuthLayout'
import { LoadingButton } from '@/components/LoadingButton'
import { PasswordField } from '@/components/PasswordField'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { ApiError } from '@/lib/api'

export default function Login() {
  const { user, login } = useAuth()
  const navigate = useNavigate()
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  if (user) return <Navigate to={homeFor(user)} replace />

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    setError(null)
    setSubmitting(true)
    try {
      const u = await login(username, password)
      navigate(homeFor(u), { replace: true })
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not reach the server. Please try again.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <AuthLayout title="Dicomm Traffic" subtitle="Sign in to record trips and check mileage.">
      <form onSubmit={onSubmit} className="mt-8 space-y-4" noValidate>
        <div style={{ '--i': 3 } as React.CSSProperties} className="enter space-y-1.5">
          <Label htmlFor="username">Username or email</Label>
          <Input id="username" autoComplete="username" autoCapitalize="none" value={username} onChange={(e) => setUsername(e.target.value)} />
        </div>
        <PasswordField id="password" label="Password" autoComplete="current-password" value={password} onChange={setPassword} style={{ '--i': 4 } as React.CSSProperties} className="enter" />
        {error && (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        )}
        <LoadingButton type="submit" loading={submitting} style={{ '--i': 5 } as React.CSSProperties} className="enter w-full">
          Sign in
        </LoadingButton>
      </form>
    </AuthLayout>
  )
}
