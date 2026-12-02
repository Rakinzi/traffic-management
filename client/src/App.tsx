import { Navigate, Route, Routes } from 'react-router-dom'
import { homeFor, useAuth } from '@/auth/AuthProvider'
import { AppShell } from '@/components/AppShell'
import { ProtectedRoute } from '@/components/ProtectedRoute'
import ChangePassword from '@/pages/ChangePassword'
import Cars from '@/pages/admin/Cars'
import Drivers from '@/pages/admin/Drivers'
import Login from '@/pages/Login'

function Landing() {
  const { user, loading } = useAuth()
  if (loading) return null
  return <Navigate to={user ? homeFor(user) : '/login'} replace />
}

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route element={<ProtectedRoute />}>
        <Route path="/change-password" element={<ChangePassword />} />
      </Route>
      <Route element={<ProtectedRoute role="admin" />}>
        <Route element={<AppShell />}>
          <Route path="/admin/cars" element={<Cars />} />
          <Route path="/admin/drivers" element={<Drivers />} />
          {/* reports page is added in Task 10 */}
        </Route>
      </Route>
      <Route element={<ProtectedRoute role="driver" />}>
        <Route element={<AppShell />}>{/* driver pages are added in Task 9 */}</Route>
      </Route>
      <Route path="*" element={<Landing />} />
    </Routes>
  )
}
