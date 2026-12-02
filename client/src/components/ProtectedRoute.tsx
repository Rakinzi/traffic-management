import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { homeFor, useAuth } from '@/auth/AuthProvider'
import { Skeleton } from '@/components/ui/skeleton'

export function ProtectedRoute({ role }: { role?: 'admin' | 'driver' }) {
  const { user, loading } = useAuth()
  const location = useLocation()

  if (loading) {
    return (
      <div className="mx-auto max-w-3xl space-y-3 p-6" role="status" aria-label="Loading">
        <Skeleton className="h-10 w-1/3" />
        <Skeleton className="h-64 w-full" />
      </div>
    )
  }
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname }} />
  if (user.mustChangePassword && location.pathname !== '/change-password') {
    return <Navigate to="/change-password" replace />
  }
  if (role && user.role !== role) return <Navigate to={homeFor(user)} replace />
  return <Outlet />
}
