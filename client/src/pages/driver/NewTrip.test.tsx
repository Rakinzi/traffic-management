import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { mockApi } from '@/test/mockApi'
import NewTrip from './NewTrip'

const car = { _id: 'c1', name: 'Toyota Allex', plate: 'AEQ9639', currentMileage: 1000, isActive: true }
const cars = () => ({ status: 200, body: { items: [car], total: 1, page: 1, pageSize: 100 } })

function renderTrip(path = '/trips/new?car=c1') {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={qc}>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path="/trips/new" element={<NewTrip />} />
          <Route path="/vehicles" element={<div>VEHICLE PICKER</div>} />
          <Route path="/trips" element={<div>MY TRIPS</div>} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

async function fill(destination = 'Econet Centers', end = '1022') {
  await userEvent.type(await screen.findByLabelText(/^destination$/i), destination)
  await userEvent.type(screen.getByLabelText(/^end mileage$/i), end)
}

afterEach(() => vi.unstubAllGlobals())

describe('NewTrip', () => {
  it('pre-fills start mileage from the chosen car and names the car', async () => {
    mockApi({ 'GET /api/cars/available': cars })
    renderTrip()
    expect(await screen.findByLabelText(/^start mileage$/i)).toHaveValue(1000)
    expect(screen.getByText(/Toyota Allex/)).toBeInTheDocument()
  })

  it('shows the car photo, or its plate when it has none', async () => {
    mockApi({ 'GET /api/cars/available': () => ({ status: 200, body: { items: [{ ...car, imageVersion: 3 }], total: 1, page: 1, pageSize: 100 } }) })
    renderTrip()
    expect(await screen.findByAltText('Photo of Toyota Allex')).toHaveAttribute('src', '/api/cars/c1/image?v=3')
  })

  it('posts the trip; the button spins and a second click does not post twice', async () => {
    let release!: () => void
    const gate = new Promise<void>((r) => (release = r))
    const calls = mockApi({
      'GET /api/cars/available': cars,
      'POST /api/trips': async () => {
        await gate
        return { status: 201, body: { _id: 't1' } }
      },
    })
    renderTrip()
    await fill()
    const save = screen.getByRole('button', { name: /record trip/i })
    await userEvent.click(save)
    await userEvent.click(save)
    expect(within(save).getByTestId('button-spinner')).toBeInTheDocument()
    expect(save).toBeDisabled()
    release()
    expect(await screen.findByText('MY TRIPS')).toBeInTheDocument()
    const posts = calls.filter((c) => c.method === 'POST')
    expect(posts).toHaveLength(1)
    expect(posts[0].body).toMatchObject({ carId: 'c1', destination: 'Econet Centers', startMileage: 1000, endMileage: 1022 })
  })

  it('refuses end mileage below start without calling the server', async () => {
    const calls = mockApi({ 'GET /api/cars/available': cars })
    renderTrip()
    await fill('X', '900')
    await userEvent.click(screen.getByRole('button', { name: /record trip/i }))
    expect(await screen.findByRole('alert')).toHaveTextContent(/end mileage cannot be below start mileage/i)
    expect(calls.some((c) => c.method === 'POST')).toBe(false)
  })

  it('shows a server 422 message and re-enables the button', async () => {
    mockApi({
      'GET /api/cars/available': cars,
      'POST /api/trips': () => ({ status: 422, body: { error: 'A single trip cannot exceed 3000 km; check the end mileage' } }),
    })
    renderTrip()
    await fill('X', '9000')
    const save = screen.getByRole('button', { name: /record trip/i })
    await userEvent.click(save)
    expect(await screen.findByRole('alert')).toHaveTextContent(/cannot exceed 3000 km/i)
    await waitFor(() => expect(save).not.toBeDisabled())
  })

  it('a car deactivated mid-session gives the 409 message and a way back to the picker', async () => {
    mockApi({
      'GET /api/cars/available': cars,
      'POST /api/trips': () => ({ status: 409, body: { error: 'That car is no longer available' } }),
    })
    renderTrip()
    await fill()
    await userEvent.click(screen.getByRole('button', { name: /record trip/i }))
    expect(await screen.findByRole('alert')).toHaveTextContent(/no longer available/i)
    await userEvent.click(screen.getByRole('button', { name: /choose another vehicle/i }))
    expect(await screen.findByText('VEHICLE PICKER')).toBeInTheDocument()
  })

  it('a car that is no longer in the active list at load time offers the picker instead of a form', async () => {
    mockApi({ 'GET /api/cars/available': () => ({ status: 200, body: { items: [], total: 0, page: 1, pageSize: 100 } }) })
    renderTrip()
    expect(await screen.findByText(/no longer available/i)).toBeInTheDocument()
    expect(screen.queryByLabelText(/^destination$/i)).not.toBeInTheDocument()
  })

  it('sends the chosen client from the searchable picker', async () => {
    const calls = mockApi({
      'GET /api/cars/available': cars,
      'GET /api/clients': () => ({ status: 200, body: { items: [{ _id: 'k1', name: 'Econet Wireless' }], total: 1, page: 1, pageSize: 20 } }),
      'POST /api/trips': () => ({ status: 201, body: { _id: 't1' } }),
    })
    renderTrip()
    await userEvent.type(await screen.findByLabelText(/^client$/i), 'econ')
    await userEvent.click(await screen.findByRole('option', { name: 'Econet Wireless' }))
    await fill()
    await userEvent.click(screen.getByRole('button', { name: /record trip/i }))
    await screen.findByText('MY TRIPS')
    expect(calls.find((c) => c.method === 'POST')!.body).toMatchObject({ clientId: 'k1' })
  })
})

describe('NewTrip map picker', () => {
  vi.mock('@/components/MapPicker', () => ({
    default: (p: { onPick: (c: { lat: number; lon: number }) => void }) => (
      <button type="button" onClick={() => p.onPick({ lat: -17.7, lon: 31.1 })}>
        DROP PIN
      </button>
    ),
  }))
  vi.mock('@/components/MapView', () => ({ default: () => <div data-testid="map" /> }))

  it('fills the address from a pin and saves the point with the trip', async () => {
    const calls = mockApi({
      'GET /api/cars/available': cars,
      'GET /api/places/reverse': () => ({ status: 200, body: { label: 'Borrowdale, Harare' } }),
      'POST /api/trips': () => ({ status: 201, body: { _id: 't1' } }),
    })
    renderTrip()
    await userEvent.click(await screen.findByRole('button', { name: /choose on map/i }))
    await userEvent.click(await screen.findByRole('button', { name: 'DROP PIN' }))
    await waitFor(() => expect(screen.getByLabelText(/^destination$/i)).toHaveValue('Borrowdale, Harare'))
    await userEvent.type(screen.getByLabelText(/^end mileage$/i), '1022')
    await userEvent.click(screen.getByRole('button', { name: /record trip/i }))
    await screen.findByText('MY TRIPS')
    expect(calls.find((c) => c.method === 'POST')!.body).toMatchObject({ destination: 'Borrowdale, Harare', location: { lat: -17.7, lon: 31.1 } })
  })

  it('saves where the driver started when they ask for the route', async () => {
    const calls = mockApi({
      'GET /api/cars/available': cars,
      'GET /api/places/reverse': () => ({ status: 200, body: { label: 'Borrowdale' } }),
      'GET /api/route': () => ({ status: 200, body: { distanceKm: 12, durationMin: 15, path: [[-17.78, 31.01], [-17.7, 31.1]] } }),
      'POST /api/trips': () => ({ status: 201, body: { _id: 't1' } }),
    })
    vi.stubGlobal('navigator', { ...navigator, geolocation: { getCurrentPosition: (ok: PositionCallback) => ok({ coords: { latitude: -17.78, longitude: 31.01 } } as GeolocationPosition) } })
    renderTrip()
    await userEvent.click(await screen.findByRole('button', { name: /choose on map/i }))
    await userEvent.click(await screen.findByRole('button', { name: 'DROP PIN' }))
    await userEvent.click(screen.getByRole('button', { name: /done choosing/i }))
    await userEvent.click(await screen.findByRole('button', { name: /show route from my location/i }))
    await screen.findByText(/by road/i)
    await userEvent.type(screen.getByLabelText(/^end mileage$/i), '1022')
    await userEvent.click(screen.getByRole('button', { name: /record trip/i }))
    await screen.findByText('MY TRIPS')
    expect(calls.find((c) => c.method === 'POST')!.body).toMatchObject({ origin: { lat: -17.78, lon: 31.01 }, location: { lat: -17.7, lon: 31.1 } })
  })

  it('still works when the address lookup is down: the pin is labelled with its coordinates', async () => {
    const calls = mockApi({
      'GET /api/cars/available': cars,
      'GET /api/places/reverse': () => ({ status: 200, body: { label: null } }),
      'POST /api/trips': () => ({ status: 201, body: { _id: 't1' } }),
    })
    renderTrip()
    await userEvent.click(await screen.findByRole('button', { name: /choose on map/i }))
    await userEvent.click(await screen.findByRole('button', { name: 'DROP PIN' }))
    expect(screen.getByLabelText(/^destination$/i)).toHaveValue('Pinned location -17.70000, 31.10000')
    await userEvent.type(screen.getByLabelText(/^end mileage$/i), '1022')
    await userEvent.click(screen.getByRole('button', { name: /record trip/i }))
    await screen.findByText('MY TRIPS')
    expect(calls.find((c) => c.method === 'POST')!.body).toMatchObject({ location: { lat: -17.7, lon: 31.1 } })
  })

  it('keeps the pin when the address text is edited by hand', async () => {
    const calls = mockApi({
      'GET /api/cars/available': cars,
      'GET /api/places/reverse': () => ({ status: 200, body: { label: 'Borrowdale' } }),
      'POST /api/trips': () => ({ status: 201, body: { _id: 't1' } }),
    })
    renderTrip()
    await userEvent.click(await screen.findByRole('button', { name: /choose on map/i }))
    await userEvent.click(await screen.findByRole('button', { name: 'DROP PIN' }))
    await waitFor(() => expect(screen.getByLabelText(/^destination$/i)).toHaveValue('Borrowdale'))
    await userEvent.type(screen.getByLabelText(/^destination$/i), ', gate 2')
    await userEvent.type(screen.getByLabelText(/^end mileage$/i), '1022')
    await userEvent.click(screen.getByRole('button', { name: /record trip/i }))
    await screen.findByText('MY TRIPS')
    expect(calls.find((c) => c.method === 'POST')!.body).toMatchObject({ destination: 'Borrowdale, gate 2', location: { lat: -17.7, lon: 31.1 } })
  })
})
