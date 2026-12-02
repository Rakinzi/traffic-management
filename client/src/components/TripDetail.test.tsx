import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { TripDetail, type Trip } from './TripDetail'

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
  car: { name: 'Mercedes Benz', plate: 'AEF8596', isActive: true },
  client: { name: 'Delta' },
  driver: { name: 'Tinashe Karodza' },
}

describe('TripDetail', () => {
  it('shows every recorded field of the trip', () => {
    render(<TripDetail trip={trip} onClose={() => {}} />)
    const d = screen.getByRole('dialog')
    expect(d).toHaveTextContent('Eastgate Mall, Harare')
    expect(d).toHaveTextContent('2026-03-04')
    expect(d).toHaveTextContent('Mercedes Benz AEF8596')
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
})
