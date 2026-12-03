import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { CarCard } from './CarCard'

const car = { _id: 'c1', name: 'Hilux', plate: 'AEF7146', currentMileage: 88360, isActive: true, tripCount: 4, lastTripAt: new Date().toISOString() }

function renderCard(c = car) {
  return render(
    <MemoryRouter initialEntries={['/vehicles']}>
      <Routes>
        <Route path="/vehicles" element={<CarCard car={c} to="/trips/new?car=c1" detailsTo="/vehicles/c1" />} />
        <Route path="/trips/new" element={<div>TRIP FORM</div>} />
        <Route path="/vehicles/:id" element={<div>CAR PAGE</div>} />
      </Routes>
    </MemoryRouter>,
  )
}

describe('CarCard', () => {
  it('shows a spinner the moment the card is tapped', async () => {
    render(
      <MemoryRouter initialEntries={['/vehicles']}>
        <Routes>
          <Route path="/vehicles" element={<CarCard car={car} to="/vehicles" detailsTo="/vehicles/c1" />} />
        </Routes>
      </MemoryRouter>,
    )
    const card = screen.getByRole('button', { name: 'Record journey in Hilux' })
    await userEvent.click(card)
    expect(within(card).getByTestId('button-spinner')).toBeInTheDocument()
    expect(card).toBeDisabled()
  })

  it('tapping the card goes to the trip form for that car', async () => {
    renderCard()
    await userEvent.click(screen.getByRole('button', { name: 'Record journey in Hilux' }))
    expect(await screen.findByText('TRIP FORM')).toBeInTheDocument()
  })

  it('has a small Details link to the car page', async () => {
    renderCard()
    await userEvent.click(screen.getByRole('link', { name: 'Details for Hilux' }))
    expect(await screen.findByText('CAR PAGE')).toBeInTheDocument()
  })

  it('shows the odometer and how recently it was driven', () => {
    renderCard()
    expect(screen.getByText('88,360 km')).toBeInTheDocument()
    expect(screen.getByText('Driven today')).toBeInTheDocument()
  })

  it('says so when the car has never been driven, and shows the plate large when there is no photo', () => {
    renderCard({ ...car, lastTripAt: null as unknown as string, tripCount: 0 })
    expect(screen.getByText('Not driven yet')).toBeInTheDocument()
    expect(screen.getAllByText('AEF7146').length).toBeGreaterThan(0)
  })
})
