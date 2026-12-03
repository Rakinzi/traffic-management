import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { CarGallery } from './CarGallery'

const car = (n: number) => ({
  _id: 'c1', name: 'Hilux', plate: 'AEF7146',
  photos: Array.from({ length: n }, (_, i) => ({ _id: `p${i + 1}`, v: i + 1 })),
})

describe('CarGallery', () => {
  it('shows the cover large with a thumbnail for every photo, and swaps on click', async () => {
    render(<CarGallery car={car(3)} />)
    expect(screen.getByRole('img', { name: 'Hilux, photo 1 of 3' })).toHaveAttribute('src', '/api/cars/c1/photos/p1')
    expect(screen.getByText('1 / 3')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Show photo 3' }))
    expect(screen.getByRole('img', { name: 'Hilux, photo 3 of 3' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Show photo 3' })).toHaveAttribute('aria-current', 'true')
  })

  it('steps with the arrow buttons and the keyboard, wrapping at the ends', async () => {
    render(<CarGallery car={car(3)} />)
    await userEvent.click(screen.getByRole('button', { name: 'Next photo' }))
    expect(screen.getByText('2 / 3')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Previous photo' }))
    await userEvent.click(screen.getByRole('button', { name: 'Previous photo' }))
    expect(screen.getByText('3 / 3')).toBeInTheDocument()
    screen.getByRole('group', { name: /photos of hilux/i }).focus()
    await userEvent.keyboard('{ArrowRight}')
    expect(screen.getByText('1 / 3')).toBeInTheDocument()
  })

  it('has no arrows or thumbnails for a single photo', () => {
    render(<CarGallery car={car(1)} />)
    expect(screen.queryByRole('button', { name: 'Next photo' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /show photo/i })).not.toBeInTheDocument()
  })

  it('shows the plate and a plain message when there are no photos', () => {
    render(<CarGallery car={car(0)} />)
    expect(screen.getByText('AEF7146')).toBeInTheDocument()
    expect(screen.getByText(/no photos yet/i)).toBeInTheDocument()
  })
})
