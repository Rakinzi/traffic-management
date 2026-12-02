import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { homeFor, useAuth } from '@/auth/AuthProvider'
import { RoadLoader } from '@/components/RoadLoader'

export function ProtectedRoute({ role }: { role?: 'admin' | 'driver' }) {
  const { user, loading } = useAuth()
  const location = useLocation()

  if (loading) {
    return <RoadLoader label="Loading" />
  }
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname }} />
  if (user.mustChangePassword && location.pathname !== '/change-password') {
    return <Navigate to="/change-password" replace />
  }
  if (role && user.role !== role) return <Navigate to={homeFor(user)} replace />
  return <Outlet />
}
