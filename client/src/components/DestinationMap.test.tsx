import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { mockApi } from '@/test/mockApi'
import { DestinationMap } from './DestinationMap'

vi.mock('./MapView', () => ({
  default: (p: { destination: { label: string }; origin?: unknown; path?: unknown }) => (
    <div data-testid="map" data-origin={p.origin ? 'yes' : 'no'} data-route={p.path ? 'yes' : 'no'}>
      {p.destination.label}
    </div>
  ),
}))

const place = { label: 'Eastgate Mall, Harare, Zimbabwe', lat: -17.83, lon: 31.05 }
const route = { distanceKm: 12.4, durationMin: 18, path: [[-17.8, 31.0], [-17.83, 31.05]] }

function stubLocation(impl: (ok: PositionCallback, err: PositionErrorCallback) => void) {
  vi.stubGlobal('navigator', { ...navigator, geolocation: { getCurrentPosition: impl } })
}
afterEach(() => vi.unstubAllGlobals())

describe('DestinationMap', () => {
  it('shows the destination on a map straight away, and asks before using the location', async () => {
    const calls = mockApi({ 'GET /api/route': () => ({ status: 200, body: route }) })
    stubLocation(() => {})
    render(<DestinationMap place={place} onUseDistance={() => {}} />)
    expect(await screen.findByTestId('map')).toHaveTextContent('Eastgate Mall')
    expect(screen.getByRole('button', { name: /show route from my location/i })).toBeInTheDocument()
    expect(calls).toHaveLength(0)
  })

  it('routes from the device location and offers one way and return distances', async () => {
    const calls = mockApi({ 'GET /api/route': () => ({ status: 200, body: route }) })
    stubLocation((ok) => ok({ coords: { latitude: -17.8, longitude: 31.0 } } as GeolocationPosition))
    const use = vi.fn()
    render(<DestinationMap place={place} onUseDistance={use} />)
    await userEvent.click(await screen.findByRole('button', { name: /show route from my location/i }))
    expect(await screen.findByText('12.4 km')).toBeInTheDocument()
    expect(screen.getByText(/by road, about 18 min/i)).toBeInTheDocument()
    expect(screen.getByTestId('map')).toHaveAttribute('data-route', 'yes')
    expect(calls[0].search.get('fromLat')).toBe('-17.8')
    expect(calls[0].search.get('toLon')).toBe('31.05')

    await userEvent.click(screen.getByRole('button', { name: /one way/i }))
    expect(use).toHaveBeenLastCalledWith(12.4)
    await userEvent.click(screen.getByRole('button', { name: /return/i }))
    expect(use).toHaveBeenLastCalledWith(24.8)
  })

  it('explains a blocked location without breaking the form', async () => {
    const calls = mockApi({})
    stubLocation((_ok, err) => err({ code: 1, PERMISSION_DENIED: 1 } as GeolocationPositionError))
    render(<DestinationMap place={place} onUseDistance={() => {}} />)
    await userEvent.click(await screen.findByRole('button', { name: /show route from my location/i }))
    expect(await screen.findByRole('alert')).toHaveTextContent(/location is blocked/i)
    expect(calls).toHaveLength(0)
    expect(screen.getByTestId('map')).toBeInTheDocument()
  })

  it('shows the server message when the route cannot be found', async () => {
    mockApi({ 'GET /api/route': () => ({ status: 502, body: { error: 'Route lookup is unavailable. You can enter the mileage yourself.' } }) })
    stubLocation((ok) => ok({ coords: { latitude: -17.8, longitude: 31.0 } } as GeolocationPosition))
    render(<DestinationMap place={place} onUseDistance={() => {}} />)
    await userEvent.click(await screen.findByRole('button', { name: /show route from my location/i }))
    expect(await screen.findByRole('alert')).toHaveTextContent(/enter the mileage yourself/i)
  })
})
