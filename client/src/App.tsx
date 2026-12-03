import { Navigate, Route, Routes } from 'react-router-dom'
import { homeFor, useAuth } from '@/auth/AuthProvider'
import { AppShell } from '@/components/AppShell'
import { ProtectedRoute } from '@/components/ProtectedRoute'
import ChangePassword from '@/pages/ChangePassword'
import CarDetail from '@/pages/CarDetail'
import Cars from '@/pages/admin/Cars'
import AdminDashboard from '@/pages/admin/Dashboard'
import Drivers from '@/pages/admin/Drivers'
import Trips from '@/pages/admin/Trips'
import Reports from '@/pages/admin/Reports'
import DriverDashboard from '@/pages/driver/Dashboard'
import MyTrips from '@/pages/driver/MyTrips'
import NewTrip from '@/pages/driver/NewTrip'
import Vehicles from '@/pages/driver/Vehicles'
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
          <Route path="/admin" element={<AdminDashboard />} />
          <Route path="/admin/cars" element={<Cars />} />
          <Route path="/admin/cars/:id" element={<CarDetail mode="admin" />} />
          <Route path="/admin/trips" element={<Trips />} />
          <Route path="/admin/drivers" element={<Drivers />} />
          <Route path="/admin/reports" element={<Reports />} />
        </Route>
      </Route>
      <Route element={<ProtectedRoute role="driver" />}>
        <Route element={<AppShell />}>
          <Route path="/dashboard" element={<DriverDashboard />} />
          <Route path="/vehicles" element={<Vehicles />} />
          <Route path="/vehicles/:id" element={<CarDetail mode="driver" />} />
          <Route path="/trips/new" element={<NewTrip />} />
          <Route path="/trips" element={<MyTrips />} />
        </Route>
      </Route>
      <Route path="*" element={<Landing />} />
    </Routes>
  )
}
