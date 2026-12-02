import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { mockApi } from '@/test/mockApi'
import MyTrips from './MyTrips'
import Vehicles from './Vehicles'

function wrap(ui: React.ReactNode, path: string) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={qc}>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path="/vehicles" element={ui} />
          <Route path="/trips" element={ui} />
          <Route path="/trips/new" element={<div>TRIP FORM</div>} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

afterEach(() => vi.unstubAllGlobals())

describe('Vehicles', () => {
  it('shows skeleton cards while loading, then only the cars the API returns', async () => {
    let release!: () => void
    const gate = new Promise<void>((r) => (release = r))
    mockApi({
      'GET /api/cars/available': async () => {
        await gate
        return { status: 200, body: { items: [{ _id: 'c1', name: 'Toyota Allex', plate: 'AEQ9639', currentMileage: 1, isActive: true }], total: 1, page: 1, pageSize: 100 } }
      },
    })
    wrap(<Vehicles />, '/vehicles')
    expect(screen.getByRole('status', { name: /loading/i })).toBeInTheDocument()
    release()
    expect(await screen.findByText('Toyota Allex')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: /record journey/i }))
    expect(await screen.findByText('TRIP FORM')).toBeInTheDocument()
  })

  it('says so when no vehicles are available', async () => {
    mockApi({ 'GET /api/cars/available': () => ({ status: 200, body: { items: [], total: 0, page: 1, pageSize: 100 } }) })
    wrap(<Vehicles />, '/vehicles')
    expect(await screen.findByText(/no vehicles are available/i)).toBeInTheDocument()
  })
})

describe('MyTrips', () => {
  it('lists trips with the car name (even if inactive) and the total mileage', async () => {
    mockApi({
      'GET /api/trips/mine': () => ({
        status: 200,
        body: {
          items: [
            {
              _id: 't1',
              date: '2025-09-12T00:00:00.000Z',
              destination: 'Econet Centers',
              startMileage: 99701,
              endMileage: 99723,
              legs: [{ start: '09:27', end: '11:24' }],
              car: { name: 'Toyota Fielder', plate: 'AGI2489', isActive: false },
            },
          ],
          total: 1,
          page: 1,
          pageSize: 20,
          totalMileage: 22,
        },
      }),
    })
    wrap(<MyTrips />, '/trips')
    expect(screen.getByRole('status', { name: /loading/i })).toBeInTheDocument()
    expect(await screen.findByText('Econet Centers')).toBeInTheDocument()
    expect(screen.getByText(/Toyota Fielder/)).toBeInTheDocument()
    expect(screen.getByText(/inactive/i)).toBeInTheDocument()
    expect(screen.getByText(/Total mileage travelled/)).toHaveTextContent('22 km')
    expect(screen.getByText('2025-09-12')).toBeInTheDocument()
  })
})
