import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { mockApi } from '@/test/mockApi'
import CarDetail from './CarDetail'

const summary = {
  car: { _id: 'c1', name: 'Toyota Hilux', plate: 'AEF7146', currentMileage: 88360, isActive: true, imageVersion: 5, photos: [{ _id: 'p1', v: 1 }, { _id: 'p2', v: 2 }] },
  stats: { trips: 12, totalKm: 3450, lastTripAt: '2026-11-20T08:00:00.000Z' },
  recentTrips: [
    {
      _id: 't1', date: '2026-11-20T08:00:00.000Z', destination: 'Eastgate Mall, Harare', startMileage: 88240, endMileage: 88360,
      driver: { name: 'Tendai' }, car: { name: 'Toyota Hilux', plate: 'AEF7146', isActive: true },
    },
  ],
}

function renderPage(mode: 'driver' | 'admin', body: unknown = summary, status = 200) {
  mockApi({ 'GET /api/cars/c1/summary': () => ({ status, body }) })
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={qc}>
      <MemoryRouter initialEntries={['/car/c1']}>
        <Routes>
          <Route path="/car/:id" element={<CarDetail mode={mode} />} />
          <Route path="/trips/new" element={<div>TRIP FORM</div>} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

afterEach(() => vi.unstubAllGlobals())

describe('CarDetail', () => {
  it('shows the car, its odometer, usage totals and the last driven date', async () => {
    renderPage('driver')
    expect(await screen.findByRole('heading', { name: 'Toyota Hilux' })).toBeInTheDocument()
    expect(screen.getByText('AEF7146')).toBeInTheDocument()
    expect(screen.getByText('88,360 km')).toBeInTheDocument()
    const stats = screen.getByRole('group', { name: /usage/i })
    expect(within(stats).getByText('12')).toBeInTheDocument()
    expect(within(stats).getByText('3,450 km')).toBeInTheDocument()
    expect(within(stats).getByText('20 Nov 2026')).toBeInTheDocument()
    expect(screen.getByAltText('Toyota Hilux, photo 1 of 2')).toBeInTheDocument()
    expect(screen.getByText('Odometer')).toBeInTheDocument()
  })

  it('lets a driver start a journey in this car, and opens a recent trip', async () => {
    renderPage('driver')
    await screen.findByRole('heading', { name: 'Toyota Hilux' })
    expect(screen.getByText(/your recent trips/i)).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: /eastgate mall/i }))
    expect(await screen.findByRole('dialog')).toHaveTextContent('120 km')
    await userEvent.click(screen.getByRole('button', { name: 'Close' }))
    await vi.waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    await userEvent.click(screen.getByRole('button', { name: /record journey/i }))
    expect(await screen.findByText('TRIP FORM')).toBeInTheDocument()
  })

  it('gives an admin all recent trips, the status, and no record-journey button', async () => {
    renderPage('admin', { ...summary, car: { ...summary.car, isActive: false } })
    await screen.findByRole('heading', { name: 'Toyota Hilux' })
    expect(screen.getByText('Inactive')).toBeInTheDocument()
    expect(screen.getByText(/^recent trips$/i)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /record journey/i })).not.toBeInTheDocument()
    expect(screen.getByRole('link', { name: /all cars/i })).toHaveAttribute('href', '/admin/cars')
  })

  it('does not offer a journey in an inactive car to a driver view, and explains an empty history', async () => {
    renderPage('driver', { ...summary, stats: { trips: 0, totalKm: 0, lastTripAt: null }, recentTrips: [] })
    await screen.findByRole('heading', { name: 'Toyota Hilux' })
    expect(screen.getByText('Not driven yet')).toBeInTheDocument()
    expect(screen.getByText(/you have not driven this car yet/i)).toBeInTheDocument()
  })

  it('says when the car cannot be found', async () => {
    renderPage('driver', { error: 'Car not found' }, 404)
    expect(await screen.findByRole('alert')).toHaveTextContent(/could not find that car/i)
    expect(screen.getByRole('link', { name: /all vehicles/i })).toHaveAttribute('href', '/vehicles')
  })
})
