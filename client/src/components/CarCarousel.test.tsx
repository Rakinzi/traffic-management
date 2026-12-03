import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { CarCarousel } from './CarCarousel'

const car = { _id: 'c1', name: 'Allex', plate: 'AAA1', imageVersion: 1, photos: [{ _id: 'p1' }, { _id: 'p2' }, { _id: 'p3' }] }

describe('CarCarousel', () => {
  it('starts on the first photo and steps with the buttons, wrapping at both ends', async () => {
    render(<CarCarousel car={car} />)
    expect(screen.getByAltText('Allex, photo 1 of 3')).toHaveAttribute('src', '/api/cars/c1/photos/p1')
    await userEvent.click(screen.getByRole('button', { name: 'Next photo' }))
    expect(screen.getByAltText('Allex, photo 2 of 3')).toHaveAttribute('src', '/api/cars/c1/photos/p2')
    await userEvent.click(screen.getByRole('button', { name: 'Previous photo' }))
    await userEvent.click(screen.getByRole('button', { name: 'Previous photo' }))
    expect(screen.getByAltText('Allex, photo 3 of 3')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Next photo' }))
    expect(screen.getByAltText('Allex, photo 1 of 3')).toBeInTheDocument()
  })

  it('steps with the arrow keys', async () => {
    render(<CarCarousel car={car} />)
    screen.getByRole('group', { name: 'Photos of Allex' }).focus()
    await userEvent.keyboard('{ArrowRight}')
    expect(screen.getByAltText('Allex, photo 2 of 3')).toBeInTheDocument()
    await userEvent.keyboard('{ArrowLeft}{ArrowLeft}')
    expect(screen.getByAltText('Allex, photo 3 of 3')).toBeInTheDocument()
  })

  it('has no buttons for a single photo or no photo', () => {
    const { rerender } = render(<CarCarousel car={{ ...car, photos: [{ _id: 'p1' }] }} />)
    expect(screen.queryByRole('button')).not.toBeInTheDocument()
    expect(screen.getByAltText('Photo of Allex')).toBeInTheDocument()
    rerender(<CarCarousel car={{ ...car, imageVersion: undefined, photos: [] }} />)
    expect(screen.queryByRole('button')).not.toBeInTheDocument()
    expect(screen.getByText('AAA1')).toBeInTheDocument()
  })
})
