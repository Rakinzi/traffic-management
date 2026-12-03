import { fireEvent, render, screen } from '@testing-library/react'
import { CarPhoto } from './CarPhoto'

const car = { _id: 'c1', name: 'Toyota Allex', plate: 'AEQ9639', currentMileage: 0, isActive: true }

describe('CarPhoto', () => {
  it('shows the photo, cache-busted by version', () => {
    render(<CarPhoto car={{ ...car, imageVersion: 42 }} />)
    expect(screen.getByRole('img', { name: /Toyota Allex/ })).toHaveAttribute('src', '/api/cars/c1/image?v=42')
  })
  it('shows a placeholder when there is no photo or it fails to load', () => {
    const { rerender } = render(<CarPhoto car={car} />)
    expect(screen.queryByRole('img')).not.toBeInTheDocument()
    rerender(<CarPhoto car={{ ...car, imageVersion: 1 }} />)
    fireEvent.error(screen.getByRole('img'))
    expect(screen.queryByRole('img')).not.toBeInTheDocument()
  })
  it('can show the plate on the placeholder so a car without a photo is still recognisable', () => {
    render(<CarPhoto car={car} showPlate />)
    expect(screen.getByText('AEQ9639')).toBeInTheDocument()
  })
})
