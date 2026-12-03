import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen } from '@testing-library/react'
import { mockApi } from '@/test/mockApi'
import { TripMap } from './TripMap'

let breakMap = false
vi.mock('./MapView', () => ({
  default: (p: { destination: { lat: number; lon: number; label: string }; origin?: unknown; path?: unknown[] }) => {
    if (breakMap) throw new Error('leaflet failed to load')
    return (
      <div data-testid="map" data-origin={p.origin ? 'yes' : 'no'} data-path={p.path ? p.path.length : 'none'}>
        {`${p.destination.lat},${p.destination.lon}`}
      </div>
    )
  },
}))

function show(ui: React.ReactNode) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(<QueryClientProvider client={qc}>{ui}</QueryClientProvider>)
}

beforeEach(() => {
  breakMap = false
  vi.spyOn(console, 'error').mockImplementation(() => {})
})
afterEach(() => vi.unstubAllGlobals())

describe('TripMap', () => {
  it('shows a recorded point exactly, without looking anything up', async () => {
    const calls = mockApi({})
    show(<TripMap destination="Eastgate Mall" location={{ lat: -17.83, lon: 31.05 }} />)
    expect(await screen.findByTestId('map')).toHaveTextContent('-17.83,31.05')
    expect(screen.getByText(/destination as recorded/i)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Open in OpenStreetMap' })).toHaveAttribute('href', expect.stringContaining('mlat=-17.83'))
    expect(calls).toHaveLength(0)
  })

  it('draws the road from the recorded start to the destination', async () => {
    mockApi({ 'GET /api/route': () => ({ status: 200, body: { distanceKm: 12.4, durationMin: 18, path: [[-17.78, 31.01], [-17.8, 31.03], [-17.83, 31.05]] } }) })
    show(<TripMap destination="Eastgate Mall" location={{ lat: -17.83, lon: 31.05 }} origin={{ lat: -17.78, lon: 31.01 }} />)
    await vi.waitFor(() => expect(screen.getByTestId('map')).toHaveAttribute('data-path', '3'))
    expect(screen.getByTestId('map')).toHaveAttribute('data-origin', 'yes')
    expect(screen.getByText('Expected road from the start point, 12.4 km')).toBeInTheDocument()
  })

  it('falls back to a straight line when the road route is unavailable', async () => {
    mockApi({ 'GET /api/route': () => ({ status: 502, body: { error: 'down' } }) })
    show(<TripMap destination="Eastgate Mall" location={{ lat: -17.83, lon: 31.05 }} origin={{ lat: -17.78, lon: 31.01 }} />)
    await vi.waitFor(() => expect(screen.getByTestId('map')).toHaveAttribute('data-path', '2'), { timeout: 4000 })
    expect(screen.getByText(/straight line from the start point/i)).toBeInTheDocument()
  })

  it('places an older trip from its destination text and says it is approximate', async () => {
    mockApi({ 'GET /api/places': () => ({ status: 200, body: { items: [{ label: 'Eastgate Mall, Harare', lat: -17.8, lon: 31.1 }] } }) })
    show(<TripMap destination="Eastgate Mall" />)
    expect(await screen.findByTestId('map')).toHaveTextContent('-17.8,31.1')
    expect(screen.getByText(/approximate/i)).toBeInTheDocument()
  })

  it('says so plainly when the place cannot be found or the lookup is down', async () => {
    mockApi({ 'GET /api/places': () => ({ status: 502, body: { error: 'down' } }) })
    show(<TripMap destination="Some farm road" />)
    expect(await screen.findByText(/no map for this trip/i, {}, { timeout: 4000 })).toBeInTheDocument()
    expect(screen.queryByTestId('map')).not.toBeInTheDocument()
  })

  it('falls back to the coordinates and a link when the map itself cannot load', async () => {
    breakMap = true
    show(<TripMap destination="Eastgate Mall" location={{ lat: -17.83, lon: 31.05 }} />)
    expect(await screen.findByText('The map could not load.')).toBeInTheDocument()
    expect(screen.getByText('-17.83000, 31.05000')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Open in OpenStreetMap' })).toBeInTheDocument()
  })
})

describe('TripMap filling its panel', () => {
  it('puts a legend over the map: start, destination and the road distance', async () => {
    mockApi({ 'GET /api/route': () => ({ status: 200, body: { distanceKm: 0.7, durationMin: 2, path: [[-17.78, 31.01], [-17.83, 31.05]] } }) })
    show(<TripMap layout="fill" destination="Eastgate Mall, Harare" location={{ lat: -17.83, lon: 31.05 }} origin={{ lat: -17.78, lon: 31.01 }} />)
    expect(await screen.findByText('Expected road, 0.7 km')).toBeInTheDocument()
    expect(screen.getByText('Start')).toBeInTheDocument()
    expect(screen.getByText('Eastgate Mall')).toBeInTheDocument()
  })
})
