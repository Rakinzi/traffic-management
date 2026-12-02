import { render, screen } from '@testing-library/react'
import { RoadLoader } from './RoadLoader'

describe('RoadLoader', () => {
  it('announces loading to assistive tech and takes a custom label', () => {
    const { rerender } = render(<RoadLoader />)
    expect(screen.getByRole('status', { name: 'Loading' })).toBeInTheDocument()
    rerender(<RoadLoader label="Checking your session" />)
    expect(screen.getByRole('status', { name: 'Checking your session' })).toBeInTheDocument()
  })
})
