import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { mockApi } from '@/test/mockApi'
import Dashboard from './Dashboard'

const data = {
  cars: { active: 11, inactive: 2 },
  drivers: { active: 8, inactive: 3 },
  month: { trips: 42, distance: 1250, previousDistance: 1000 },
  topCars: [
    { id: 'c1', name: 'Toyota Fielder', plate: 'AGI2489', isActive: true, trips: 20, distance: 800 },
    { id: 'c2', name: 'Toyota Hiace', plate: 'AFY7146', isActive: false, trips: 5, distance: 200 },
  ],
  recentTrips: [
    { id: 't1', date: '2026-12-02T09:00:00.000Z', destination: 'Willowvale Data Center', distance: 27, driver: { name: 'Tinashe Karodza' }, car: { name: 'Toyota Fielder', plate: 'AGI2489', isActive: true } },
  ],
  recentChanges: [
    { id: 's1', entityType: 'car', entityName: 'Toyota Hiace', active: false, reason: 'Sold', at: '2026-12-02T08:53:56.000Z', changedBy: { name: 'Dev Admin' } },
    { id: 's2', entityType: 'user', entityName: 'Old Driver', active: true, reason: null, at: '2026-12-01T10:00:00.000Z', changedBy: { name: 'Dev Admin' } },
  ],
}

function wrap() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={qc}>
      <MemoryRouter>
        <Dashboard />
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

afterEach(() => vi.unstubAllGlobals())

describe('Admin dashboard', () => {
  it('shows a loading state, then the fleet summary with links to the inactive lists', async () => {
    let release!: () => void
    const gate = new Promise<void>((r) => (release = r))
    mockApi({ 'GET /api/dashboard/admin': async () => { await gate; return { status: 200, body: data } } })
    wrap()
    expect(screen.getByRole('status', { name: /loading/i })).toBeInTheDocument()
    release()
    const summary = await screen.findByRole('region', { name: /fleet summary/i })
    expect(within(summary).getByText('11')).toBeInTheDocument()
    expect(within(summary).getByText('8')).toBeInTheDocument()
    expect(within(summary).getByText('1,250 km')).toBeInTheDocument()
    expect(within(summary).getByText('Up 25% on last month')).toBeInTheDocument()
    expect(within(summary).getByRole('link', { name: /2 inactive cars/i })).toHaveAttribute('href', '/admin/cars')
    expect(within(summary).getByRole('link', { name: /3 inactive drivers/i })).toHaveAttribute('href', '/admin/drivers')
  })

  it('lists recent trips, the most driven cars (inactive ones marked) and recent status changes', async () => {
    mockApi({ 'GET /api/dashboard/admin': () => ({ status: 200, body: data }) })
    wrap()
    const trips = await screen.findByRole('region', { name: /recent trips/i })
    expect(within(trips).getByText('Willowvale Data Center')).toBeInTheDocument()
    expect(within(trips).getByText('Tinashe Karodza')).toBeInTheDocument()
    expect(within(trips).getByText('27 km')).toBeInTheDocument()

    const top = screen.getByRole('region', { name: /most driven this month/i })
    expect(within(top).getByText('Toyota Fielder')).toBeInTheDocument()
    expect(within(top).getByText('800 km')).toBeInTheDocument()
    expect(within(top).getByText('Inactive')).toBeInTheDocument()

    const changes = screen.getByRole('region', { name: /recent changes/i })
    expect(within(changes).getByText(/Toyota Hiace/)).toHaveTextContent(/deactivated by Dev Admin/i)
    expect(within(changes).getByText('Sold')).toBeInTheDocument()
    expect(within(changes).getByText(/Old Driver/)).toHaveTextContent(/reactivated by Dev Admin/i)
  })

  it('teaches the empty state instead of showing blank panels', async () => {
    mockApi({
      'GET /api/dashboard/admin': () => ({
        status: 200,
        body: { ...data, month: { trips: 0, distance: 0, previousDistance: 0 }, topCars: [], recentTrips: [], recentChanges: [] },
      }),
    })
    wrap()
    expect(await screen.findByText(/no trips recorded yet/i)).toBeInTheDocument()
    expect(screen.getByText(/no cars driven this month/i)).toBeInTheDocument()
    expect(screen.getByText(/no status changes yet/i)).toBeInTheDocument()
  })

  it('offers a retry that shows a spinner while it reloads', async () => {
    let fail = true
    mockApi({
      'GET /api/dashboard/admin': () => (fail ? { status: 500, body: { error: 'boom' } } : { status: 200, body: data }),
    })
    wrap()
    const retry = await screen.findByRole('button', { name: /try again/i })
    fail = false
    await userEvent.click(retry)
    expect(await screen.findByRole('region', { name: /fleet summary/i })).toBeInTheDocument()
  })
})
