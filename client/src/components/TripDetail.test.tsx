import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render as rtlRender, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { TripDetail, type Trip } from './TripDetail'

vi.mock('./TripMap', () => ({ TripMap: (p: { location?: unknown }) => <div data-testid="trip-map" data-exact={p.location ? 'yes' : 'no'} /> }))

const render = (ui: React.ReactElement) => rtlRender(<QueryClientProvider client={new QueryClient()}>{ui}</QueryClientProvider>)

const trip: Trip = {
  _id: 't1',
  date: '2026-03-04T00:00:00.000Z',
  destination: 'Eastgate Mall, Harare',
  jobNumber: 4521,
  description: 'Site visit',
  startMileage: 54090,
  endMileage: 54101,
  legs: [{ start: '08:00', end: '09:30' }],
  fuel: { mileage: 54000, amount: 40, litres: 28.5 },
  car: { _id: 'c9', name: 'Mercedes Benz', plate: 'AEF8596', isActive: true, imageVersion: 2 },
  client: { name: 'Delta' },
  driver: { name: 'Tinashe Karodza' },
}

describe('TripDetail', () => {
  it('shows the car row with its plate chip, name and photo', () => {
    render(<TripDetail trip={trip} onClose={() => {}} />)
    expect(screen.getByAltText('Photo of Mercedes Benz')).toHaveAttribute('src', '/api/cars/c9/image?v=2')
    expect(screen.getByText('AEF 8596')).toBeInTheDocument()
    expect(screen.getByText('Mercedes Benz')).toBeInTheDocument()
  })

  it('lets the viewer page through a car with several photos', async () => {
    const many = { ...trip, car: { ...trip.car!, photos: [{ _id: 'a' }, { _id: 'b' }] } }
    render(<TripDetail trip={many} onClose={() => {}} />)
    await userEvent.click(screen.getByRole('button', { name: 'Next photo' }))
    expect(screen.getByAltText('Mercedes Benz, photo 2 of 2')).toHaveAttribute('src', '/api/cars/c9/photos/b')
  })

  it('shows the plate in place of a photo when the car has none', () => {
    render(<TripDetail trip={{ ...trip, car: { ...trip.car!, imageVersion: undefined } }} onClose={() => {}} />)
    expect(screen.queryByAltText('Photo of Mercedes Benz')).not.toBeInTheDocument()
    expect(screen.getByText('AEF 8596')).toBeInTheDocument()
  })

  it('puts the distance up front, and the OpenStreetMap link only when the point was recorded', () => {
    const { rerender } = render(<TripDetail trip={trip} onClose={() => {}} />)
    expect(screen.getByRole('dialog')).toHaveTextContent('11 km')
    expect(screen.queryByRole('link', { name: 'Open in OpenStreetMap' })).not.toBeInTheDocument()
    rerender(
      <QueryClientProvider client={new QueryClient()}>
        <TripDetail trip={{ ...trip, location: { lat: -17.83, lon: 31.05 } }} onClose={() => {}} />
      </QueryClientProvider>,
    )
    expect(screen.getByRole('link', { name: 'Open in OpenStreetMap' })).toHaveAttribute('href', expect.stringContaining('mlat=-17.83'))
  })

  it('shows the map of the destination to whoever opens the trip', () => {
    render(<TripDetail trip={{ ...trip, location: { lat: -17.83, lon: 31.05 } }} onClose={() => {}} />)
    expect(screen.getByTestId('trip-map')).toHaveAttribute('data-exact', 'yes')
  })

  it('shows every recorded field of the trip', () => {
    render(<TripDetail trip={trip} onClose={() => {}} />)
    const d = screen.getByRole('dialog')
    expect(d).toHaveTextContent('Eastgate Mall, Harare')
    expect(d).toHaveTextContent('Wednesday, 4 March 2026')
    expect(d).toHaveTextContent('Mercedes Benz')
    expect(d).toHaveTextContent('AEF 8596')
    expect(d).toHaveTextContent('Delta')
    expect(d).toHaveTextContent('4521')
    expect(d).toHaveTextContent('Site visit')
    expect(d).toHaveTextContent('54,090')
    expect(d).toHaveTextContent('54,101')
    expect(d).toHaveTextContent('11 km')
    expect(d).toHaveTextContent('08:00 to 09:30')
    expect(d).toHaveTextContent('28.5 L')
    expect(d).toHaveTextContent('Tinashe Karodza')
  })

  it('leaves out what was not recorded and closes', async () => {
    const onClose = vi.fn()
    render(<TripDetail trip={{ ...trip, fuel: undefined, legs: [], description: undefined, jobNumber: undefined, client: null }} onClose={onClose} />)
    const d = screen.getByRole('dialog')
    expect(d).not.toHaveTextContent('Fuel')
    expect(d).not.toHaveTextContent('Job number')
    await userEvent.click(screen.getByRole('button', { name: /close/i }))
    expect(onClose).toHaveBeenCalled()
  })

  it('closes only from the X button, not from Escape or a click outside', async () => {
    const onClose = vi.fn()
    render(<TripDetail trip={trip} onClose={onClose} />)
    await userEvent.keyboard('{Escape}')
    await userEvent.click(document.body)
    expect(onClose).not.toHaveBeenCalled()
    expect(screen.getByRole('dialog')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Close' }))
    expect(onClose).toHaveBeenCalledTimes(1)
  })
})
