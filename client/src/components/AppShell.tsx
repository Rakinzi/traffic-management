import { Car, ChartColumn, LayoutDashboard, LogOut, Moon, Route, Sun, Users, type LucideIcon } from 'lucide-react'
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '@/auth/AuthProvider'
import logo from '@/assets/dicom-logo-transparent.png'
import { LoadingButton } from '@/components/LoadingButton'
import { Button } from '@/components/ui/button'
import { useTheme } from '@/lib/theme'
import { cn } from '@/lib/utils'

interface NavItem {
  to: string
  label: string
  icon: LucideIcon
  end?: boolean
}

const NAV: Record<'admin' | 'driver', NavItem[]> = {
  admin: [
    { to: '/admin', label: 'Dashboard', icon: LayoutDashboard, end: true },
    { to: '/admin/cars', label: 'Cars', icon: Car },
    { to: '/admin/trips', label: 'Trips', icon: Route },
    { to: '/admin/drivers', label: 'Drivers', icon: Users },
    { to: '/admin/reports', label: 'Reports', icon: ChartColumn },
  ],
  driver: [
    { to: '/dashboard', label: 'Home', icon: LayoutDashboard },
    { to: '/vehicles', label: 'Vehicles', icon: Car },
    { to: '/trips', label: 'My trips', icon: Route, end: true },
  ],
}

const logoClass = 'w-auto dark:rounded-md dark:bg-white dark:px-2 dark:py-1'

export function AppShell() {
  const { user, logout } = useAuth()
  const { theme, toggle } = useTheme()
  const navigate = useNavigate()
  const { pathname } = useLocation()
  if (!user) return null
  const items = NAV[user.role]

  const signOut = async () => {
    await logout()
    navigate('/login')
  }
  const themeToggle = (
    <Button variant="ghost" size="icon" className="size-11" aria-label="Toggle theme" onClick={toggle}>
      {theme === 'dark' ? <Sun /> : <Moon />}
    </Button>
  )

  return (
    <div className="min-h-dvh md:pl-20 lg:pl-60">
      {/* Tablet: icon rail. Desktop: full sidebar. Hidden on phones, which get the floating pill tabs. */}
      <aside className="fixed inset-y-0 left-0 z-20 hidden w-20 flex-col border-r bg-sidebar md:flex lg:w-60">
        <div className="flex h-16 items-center justify-center px-3 lg:justify-start lg:px-5">
          <img src={logo} alt="Dicomm McCann" className={cn(logoClass, 'h-5 lg:h-7')} />
        </div>
        <nav aria-label="Main" className="flex flex-1 flex-col gap-1 px-2 py-2 lg:px-3">
          {items.map(({ to, label, icon: Icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              className={({ isActive }) =>
                cn(
                  'flex min-h-14 flex-col items-center justify-center gap-1 rounded-lg px-2 text-xs font-medium text-muted-foreground transition-colors hover:bg-accent hover:text-foreground lg:min-h-11 lg:flex-row lg:justify-start lg:gap-3 lg:px-3 lg:text-sm',
                  isActive && 'bg-primary/10 text-primary hover:bg-primary/10 hover:text-primary',
                )
              }
            >
              <Icon className="size-5 shrink-0" aria-hidden="true" />
              {label}
            </NavLink>
          ))}
        </nav>
        <div className="flex flex-col items-center gap-1 border-t p-2 lg:items-stretch lg:p-3">
          <div className="hidden px-3 pb-2 lg:block">
            <p className="truncate text-sm font-medium">{user.name}</p>
            <p className="text-xs text-muted-foreground">{user.role === 'admin' ? 'Administrator' : 'Driver'}</p>
          </div>
          <div className="flex flex-col items-center gap-1 lg:flex-row lg:justify-between">
            {themeToggle}
            <LoadingButton variant="ghost" className="size-11 lg:h-11 lg:w-auto lg:px-3" aria-label="Sign out" onClick={signOut}>
              <LogOut aria-hidden="true" />
              <span className="hidden lg:inline">Sign out</span>
            </LoadingButton>
          </div>
        </div>
      </aside>

      {/* Phone: slim top bar */}
      <header className="sticky top-0 z-10 flex items-center justify-between border-b bg-card/95 px-4 pt-[env(safe-area-inset-top)] backdrop-blur md:hidden">
        <div className="flex h-14 items-center">
          <img src={logo} alt="Dicomm McCann" className={cn(logoClass, 'h-5')} />
        </div>
        <div className="flex items-center">
          {themeToggle}
          <LoadingButton variant="ghost" size="icon" className="size-11" aria-label="Sign out" onClick={signOut}>
            <LogOut aria-hidden="true" />
          </LoadingButton>
        </div>
      </header>

      <main className="mx-auto max-w-[88rem] px-4 py-5 pb-28 md:px-6 md:py-8 md:pb-10 lg:px-8 xl:px-10">
        <div key={pathname} className="page-in">
          <Outlet />
        </div>
      </main>

      {/* Phone: floating pill tabs within thumb reach, safe-area aware */}
      <nav
        aria-label="Main"
        className="pointer-events-none fixed inset-x-0 bottom-0 z-20 flex justify-center px-4 pb-[calc(env(safe-area-inset-bottom)+0.75rem)] md:hidden"
      >
        <div className="pointer-events-auto flex w-full max-w-sm gap-1 rounded-full border bg-card/90 p-1.5 shadow-lg backdrop-blur">
          {items.map(({ to, label, icon: Icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              className={({ isActive }) =>
                cn(
                  'flex min-h-12 flex-1 flex-col items-center justify-center gap-0.5 rounded-full px-2 text-[11px] font-medium leading-none text-muted-foreground transition-colors duration-200 active:bg-accent',
                  isActive && 'bg-primary text-primary-foreground active:bg-primary',
                )
              }
            >
              <Icon className="size-5" aria-hidden="true" />
              {label}
            </NavLink>
          ))}
        </div>
      </nav>
    </div>
  )
}
