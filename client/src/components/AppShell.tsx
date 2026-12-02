import { Moon, Sun } from 'lucide-react'
import { NavLink, Outlet, useNavigate } from 'react-router-dom'
import { useAuth } from '@/auth/AuthProvider'
import logo from '@/assets/dicom-logo-transparent.png'
import { LoadingButton } from '@/components/LoadingButton'
import { Button } from '@/components/ui/button'
import { useTheme } from '@/lib/theme'
import { cn } from '@/lib/utils'

const NAV = {
  admin: [
    { to: '/admin/cars', label: 'Cars' },
    { to: '/admin/drivers', label: 'Drivers' },
    { to: '/admin/reports', label: 'Reports' },
  ],
  driver: [
    { to: '/vehicles', label: 'Vehicles' },
    { to: '/trips', label: 'My trips' },
  ],
}

export function AppShell() {
  const { user, logout } = useAuth()
  const { theme, toggle } = useTheme()
  const navigate = useNavigate()
  if (!user) return null

  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-10 border-b bg-card/90 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center gap-4 px-4 py-3">
          <img src={logo} alt="Dicomm" className="h-6 w-auto dark:rounded-md dark:bg-white dark:px-2 dark:py-1" />
          <nav className="flex flex-1 gap-1" aria-label="Main">
            {NAV[user.role].map((n) => (
              <NavLink
                key={n.to}
                to={n.to}
                className={({ isActive }) =>
                  cn(
                    'rounded-md px-3 py-1.5 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground',
                    isActive && 'bg-primary/10 text-primary',
                  )
                }
              >
                {n.label}
              </NavLink>
            ))}
          </nav>
          <span className="hidden text-sm text-muted-foreground sm:inline">{user.name}</span>
          <Button variant="ghost" size="icon" aria-label="Toggle theme" onClick={toggle}>
            {theme === 'dark' ? <Sun /> : <Moon />}
          </Button>
          <LoadingButton
            variant="outline"
            onClick={async () => {
              await logout()
              navigate('/login')
            }}
          >
            Sign out
          </LoadingButton>
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-4 py-6">
        <Outlet />
      </main>
    </div>
  )
}
