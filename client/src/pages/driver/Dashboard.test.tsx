import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { AuthContext } from '@/auth/AuthProvider'
import { mockApi } from '@/test/mockApi'
import Dashboard from './Dashboard'

const trip = (id: string, destination: string, distance: number) => ({
  id, date: '2026-12-02T09:00:00.000Z', destination, distance,
  driver: { name: 'Tinashe Karodza' }, car: { name: 'Toyota Fielder', plate: 'AGI2489', isActive: true },
})

function wrap() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={qc}>
      <AuthContext.Provider
        value={{
          user: { id: 'u1', name: 'Tinashe Karodza', username: 'tkarodza', role: 'driver', mustChangePassword: false },
          loading: false,
          login: vi.fn(),
          logout: vi.fn(),
          refresh: vi.fn(),
        } as never}
      >
        <MemoryRouter>
          <Dashboard />
        </MemoryRouter>
      </AuthContext.Provider>
    </QueryClientProvider>,
  )
}

afterEach(() => vi.unstubAllGlobals())

describe('Driver dashboard', () => {
  it('greets by first name, leads with Record journey and shows my numbers and trips', async () => {
    mockApi({
      'GET /api/dashboard/driver': () => ({
        status: 200,
        body: {
          month: { trips: 6, distance: 24 },
          totalMileage: 12450,
          monthly: ['07', '08', '09', '10', '11', '12'].map((m, i) => ({ month: `2026-${m}`, distance: i === 5 ? 24 : 0, trips: i === 5 ? 6 : 0 })),
          lastTrip: trip('t1', 'Willowvale Data Center', 27),
          recentTrips: [trip('t1', 'Willowvale Data Center', 27), trip('t2', 'Econet Centers', 22)],
        },
      }),
    })
    wrap()
    expect(screen.getByRole('heading', { name: /hi, tinashe/i })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /record journey/i })).toHaveAttribute('href', '/vehicles')
    expect(await screen.findByText('12,450 km')).toBeInTheDocument()
    expect(within(screen.getByText('This month').parentElement!).getByText('24 km')).toBeInTheDocument()
    expect(screen.getByText(/6 trips this month/i)).toBeInTheDocument()
    const recent = screen.getByRole('region', { name: /recent trips/i })
    expect(within(recent).getByText('Econet Centers')).toBeInTheDocument()
    expect(within(recent).getByRole('link', { name: /all trips/i })).toHaveAttribute('href', '/trips')
    expect(within(screen.getByRole('region', { name: /your last 6 months/i })).getByTestId('peak-label')).toHaveTextContent('24 km')
  })

  it('invites a first journey when there are no trips', async () => {
    mockApi({
      'GET /api/dashboard/driver': () => ({
        status: 200,
        body: { month: { trips: 0, distance: 0 }, totalMileage: 0, monthly: [], lastTrip: null, recentTrips: [] },
      }),
    })
    wrap()
    expect(await screen.findByText(/no journeys recorded yet/i)).toBeInTheDocument()
    expect(screen.queryByRole('region', { name: /last 6 months/i })).not.toBeInTheDocument()
  })
})
