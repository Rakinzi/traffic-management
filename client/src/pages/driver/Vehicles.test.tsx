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
    expect(screen.getByText('12 Sep 2025')).toBeInTheDocument()
  })
})

describe('Vehicles paging and search', () => {
  const cars = (n: number) =>
    Array.from({ length: n }, (_, i) => ({ _id: `c${i}`, name: `Car ${i}`, plate: `P${i}`, currentMileage: 1, isActive: true }))

  it('asks for one page at a time and moves between pages', async () => {
    const calls = mockApi({
      'GET /api/cars/available': (req) => ({
        status: 200,
        body: { items: cars(12), total: 30, page: Number(req.search.get('page')), pageSize: 12 },
      }),
    })
    wrap(<Vehicles />, '/vehicles')
    await screen.findByText('Car 0')
    expect(calls[0].search.get('pageSize')).toBe('12')
    await userEvent.click(screen.getByRole('button', { name: 'Page 2' }))
    await screen.findByText('Car 0')
    expect(calls.at(-1)!.search.get('page')).toBe('2')
  })

  it('searches by name or plate and returns to page 1', async () => {
    const calls = mockApi({
      'GET /api/cars/available': () => ({ status: 200, body: { items: cars(2), total: 2, page: 1, pageSize: 12 } }),
    })
    wrap(<Vehicles />, '/vehicles')
    await screen.findByText('Car 0')
    await userEvent.type(screen.getByRole('searchbox', { name: /search vehicles/i }), 'AEQ')
    await vi.waitFor(() => expect(calls.at(-1)!.search.get('q')).toBe('AEQ'))
    expect(calls.at(-1)!.search.get('page')).toBe('1')
  })
})

describe('MyTrips detail', () => {
  it('opens the full trip when a card is clicked', async () => {
    mockApi({
      'GET /api/trips/mine': () => ({
        status: 200,
        body: {
          items: [{ _id: 't1', date: '2026-03-04T00:00:00.000Z', destination: 'Eastgate Mall', description: 'Site visit', startMileage: 10, endMileage: 25, car: { name: 'Toyota', plate: 'AAA1', isActive: true }, client: { name: 'Delta' } }],
          total: 1, page: 1, pageSize: 20, totalMileage: 15,
        },
      }),
    })
    wrap(<MyTrips />, '/trips')
    await userEvent.click(await screen.findByRole('button', { name: /eastgate mall/i }))
    const dialog = await screen.findByRole('dialog')
    expect(dialog).toHaveTextContent('Site visit')
    expect(dialog).toHaveTextContent('Delta')
  })

  it('shows each car as a card with plate, odometer and last driven, linking to its page', async () => {
    mockApi({
      'GET /api/cars/available': () => ({
        status: 200,
        body: {
          items: [
            { _id: 'c1', name: 'Hilux', plate: 'AEF7146', currentMileage: 88360, isActive: true, tripCount: 4, lastTripAt: '2025-01-20T08:00:00.000Z' },
            { _id: 'c2', name: 'Fielder', plate: 'AGZ2489', currentMileage: 0, isActive: true, tripCount: 0, lastTripAt: null },
          ],
          total: 2, page: 1, pageSize: 12,
        },
      }),
    })
    wrap(<Vehicles />, '/vehicles')
    expect(await screen.findByText('88,360 km')).toBeInTheDocument()
    expect(screen.getByText(/driven 20 jan 2025/i)).toBeInTheDocument()
    expect(screen.getByText('Not driven yet')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Details for Hilux' })).toHaveAttribute('href', '/vehicles/c1')
    await userEvent.click(screen.getByRole('button', { name: 'Record journey in Fielder' }))
    expect(await screen.findByText('TRIP FORM')).toBeInTheDocument()
  })
})
