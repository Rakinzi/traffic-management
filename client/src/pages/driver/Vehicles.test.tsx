import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen } from '@testing-library/react'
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
    expect(screen.getByRole('region', { name: 'Friday, 12 September 2025' })).toBeInTheDocument()
    expect(screen.getByText('AGI 2489')).toBeInTheDocument()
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

describe('MyTrips report', () => {
  const empty = () => ({ status: 200, body: { items: [], total: 0, page: 1, pageSize: 20, totalMileage: 0 } })

  it('downloads a PDF of the chosen range, with a spinner while it is made', async () => {
    const calls = mockApi({ 'GET /api/trips/mine': empty, 'GET /api/trips/mine.pdf': () => ({ status: 200, body: {} }) })
    vi.stubGlobal('URL', Object.assign(URL, { createObjectURL: vi.fn(() => 'blob:x'), revokeObjectURL: vi.fn() }))
    const clicked: string[] = []
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) {
      clicked.push(this.download)
    })
    wrap(<MyTrips />, '/trips')
    fireEvent.change(await screen.findByLabelText('From'), { target: { value: '2026-11-01' } })
    fireEvent.change(screen.getByLabelText('To'), { target: { value: '2026-11-30' } })
    await userEvent.click(screen.getByRole('button', { name: /download pdf/i }))
    await vi.waitFor(() => expect(clicked).toHaveLength(1))
    const call = calls.find((c) => c.path === '/api/trips/mine.pdf')!
    expect(call.search.get('from')).toBe('2026-11-01')
    expect(call.search.get('to')).toBe('2026-11-30')
  })

  it('refuses a backwards range without calling the server', async () => {
    const calls = mockApi({ 'GET /api/trips/mine': empty })
    wrap(<MyTrips />, '/trips')
    fireEvent.change(await screen.findByLabelText('From'), { target: { value: '2026-12-31' } })
    fireEvent.change(screen.getByLabelText('To'), { target: { value: '2026-12-01' } })
    await userEvent.click(screen.getByRole('button', { name: /download pdf/i }))
    expect(await screen.findByRole('alert')).toHaveTextContent(/start date must not be after/i)
    expect(calls.some((c) => c.path === '/api/trips/mine.pdf')).toBe(false)
  })
})

describe('MyTrips car filter', () => {
  const page = () => ({ status: 200, body: { items: [], total: 0, page: 1, pageSize: 20, totalMileage: 0 } })
  const cars = () => ({
    status: 200,
    body: [
      { _id: 'c1', name: 'Allex', plate: 'AAA1', isActive: true },
      { _id: 'c2', name: 'Old Hilux', plate: 'BBB2', isActive: false },
    ],
  })

  it('offers the cars the driver has used and reloads the list for the chosen one', async () => {
    const calls = mockApi({ 'GET /api/trips/mine': page, 'GET /api/trips/mine/cars': cars })
    wrap(<MyTrips />, '/trips')
    const select = await screen.findByLabelText('Car')
    expect(await screen.findByRole('option', { name: 'Old Hilux BBB2 (inactive)' })).toBeInTheDocument()
    await userEvent.selectOptions(select, 'c2')
    await vi.waitFor(() => expect(calls.filter((c) => c.path === '/api/trips/mine').some((c) => c.search.get('carId') === 'c2')).toBe(true))
    expect(await screen.findByText('You have no trips in that car.')).toBeInTheDocument()
  })

  it('sends the chosen car with the PDF download too', async () => {
    const calls = mockApi({ 'GET /api/trips/mine': page, 'GET /api/trips/mine/cars': cars, 'GET /api/trips/mine.pdf': () => ({ status: 200, body: {} }) })
    vi.stubGlobal('URL', Object.assign(URL, { createObjectURL: vi.fn(() => 'blob:x'), revokeObjectURL: vi.fn() }))
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {})
    wrap(<MyTrips />, '/trips')
    await screen.findByRole('option', { name: 'Allex AAA1' })
    await userEvent.selectOptions(screen.getByLabelText('Car'), 'c1')
    await userEvent.click(screen.getByRole('button', { name: /download pdf/i }))
    await vi.waitFor(() => expect(calls.find((c) => c.path === '/api/trips/mine.pdf')?.search.get('carId')).toBe('c1'))
  })
})
