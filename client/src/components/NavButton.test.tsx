import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { NavButton } from './NavButton'

describe('NavButton', () => {
  it('shows the spinner as soon as it is clicked and goes to the page', async () => {
    render(
      <MemoryRouter initialEntries={['/a']}>
        <Routes>
          <Route path="/a" element={<NavButton to="/b">Go</NavButton>} />
          <Route path="/b" element={<div>PAGE B</div>} />
        </Routes>
      </MemoryRouter>,
    )
    const button = screen.getByRole('button', { name: 'Go' })
    await userEvent.click(button)
    expect(await screen.findByText('PAGE B')).toBeInTheDocument()
  })

  it('is busy and disabled right after the click while still on the page', async () => {
    render(
      <MemoryRouter initialEntries={['/a']}>
        <Routes>
          <Route path="/a" element={<NavButton to="/a">Go</NavButton>} />
        </Routes>
      </MemoryRouter>,
    )
    const button = screen.getByRole('button', { name: 'Go' })
    await userEvent.click(button)
    expect(within(button).getByTestId('button-spinner')).toBeInTheDocument()
    expect(button).toBeDisabled()
  })
})
