import { Eye, EyeOff } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { Navigate, useNavigate } from 'react-router-dom'
import { homeFor, useAuth } from '@/auth/AuthProvider'
import logo from '@/assets/dicom-logo-transparent.png'
// Unsplash: https://unsplash.com/photos/the-interior-of-a-car-with-a-steering-wheel-a6vyY0yV_bc
import carInterior from '@/assets/login-car-interior.jpg'
import { LoadingButton } from '@/components/LoadingButton'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { ApiError } from '@/lib/api'

export default function Login() {
  const { user, login } = useAuth()
  const navigate = useNavigate()
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [show, setShow] = useState(false)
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
    <div className="flex min-h-screen">
      <div className="flex flex-1 flex-col justify-center px-8 py-12 sm:px-12 lg:flex-none lg:basis-2/5 lg:px-16">
        <div className="mx-auto w-full max-w-sm">
          <img
            src={logo}
            alt="Dicomm McCann"
            style={{ '--i': 0 } as React.CSSProperties}
            className="enter mb-10 h-7 w-auto dark:rounded-md dark:bg-white dark:px-2.5 dark:py-1.5"
          />
          <h1 style={{ "--i": 1 } as React.CSSProperties} className="enter text-3xl font-bold leading-tight">Fleet Logbook</h1>
          <p style={{ "--i": 2 } as React.CSSProperties} className="enter mt-2 text-sm text-muted-foreground">Sign in to record trips and check mileage.</p>

          <form onSubmit={onSubmit} className="mt-8 space-y-4" noValidate>
            <div style={{ "--i": 3 } as React.CSSProperties} className="enter space-y-1.5">
              <Label htmlFor="username">Username or email</Label>
              <Input
                id="username"
                autoComplete="username"
                autoCapitalize="none"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
              />
            </div>
            <div style={{ "--i": 4 } as React.CSSProperties} className="enter space-y-1.5">
              <Label htmlFor="password">Password</Label>
              <div className="relative">
                <Input
                  id="password"
                  type={show ? 'text' : 'password'}
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="pr-10"
                />
                <button
                  type="button"
                  aria-label={show ? 'Hide password' : 'Show password'}
                  onClick={() => setShow((s) => !s)}
                  className="absolute inset-y-0 right-0 flex w-10 items-center justify-center text-muted-foreground hover:text-foreground"
                >
                  {show ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                </button>
              </div>
            </div>
            {error && (
              <p role="alert" className="text-sm text-destructive">
                {error}
              </p>
            )}
            <LoadingButton type="submit" loading={submitting} style={{ "--i": 5 } as React.CSSProperties} className="enter w-full">
              Sign in
            </LoadingButton>
          </form>
        </div>
      </div>

      <aside className="relative hidden flex-1 overflow-hidden bg-[#101010] lg:block">
        <img src={carInterior} alt="" className="absolute inset-0 h-full w-full object-cover" />
        <div className="absolute inset-0 bg-black/40" />
      </aside>
    </div>
  )
}
