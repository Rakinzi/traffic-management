import { fireEvent, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { mockApi } from '@/test/mockApi'
import Reports from './Reports'

const rows = [
  { id: 'a', name: 'Active Car', plate: 'AAA1', isActive: true, trips: 3, distance: 120 },
  { id: 'b', name: 'Old Car', plate: 'OLD1', isActive: false, trips: 2, distance: 35 },
]

const setDates = (from: string, to: string) => {
  fireEvent.change(screen.getByLabelText(/^from$/i), { target: { value: from } })
  fireEvent.change(screen.getByLabelText(/^to$/i), { target: { value: to } })
}

afterEach(() => vi.unstubAllGlobals())

describe('Reports', () => {
  it('Run report spins while pending, the results area shows a skeleton, then inactive items are badged', async () => {
    let release!: () => void
    const gate = new Promise<void>((r) => (release = r))
    const calls = mockApi({
      'GET /api/reports/mileage': async () => {
        await gate
        return { status: 200, body: rows }
      },
    })
    render(
      <MemoryRouter>
        <Reports />
      </MemoryRouter>,
    )
    setDates('2025-05-01', '2025-05-31')
    await userEvent.click(screen.getByRole('button', { name: /^car$/i }))
    const run = screen.getByRole('button', { name: /run report/i })
    await userEvent.click(run)
    expect(within(run).getByTestId('button-spinner')).toBeInTheDocument()
    expect(run).toBeDisabled()
    expect(screen.getByRole('status', { name: /loading/i })).toBeInTheDocument()
    release()
    expect(await screen.findByText('Active Car')).toBeInTheDocument()
    const oldRow = screen.getByText('Old Car').closest('tr')!
    expect(within(oldRow).getByText('Inactive')).toBeInTheDocument()
    expect(calls[0].search.get('from')).toBe('2025-05-01')
    expect(calls[0].search.get('to')).toBe('2025-05-31')
    expect(calls[0].search.get('groupBy')).toBe('car')
  })

  it('refuses a range over 366 days and an inverted range without calling the server', async () => {
    const calls = mockApi({ 'GET /api/reports/mileage': () => ({ status: 200, body: [] }) })
    render(
      <MemoryRouter>
        <Reports />
      </MemoryRouter>,
    )
    setDates('2023-01-01', '2025-01-01')
    await userEvent.click(screen.getByRole('button', { name: /run report/i }))
    expect(await screen.findByRole('alert')).toHaveTextContent(/cannot exceed 366 days/i)
    setDates('2025-05-10', '2025-05-01')
    await userEvent.click(screen.getByRole('button', { name: /run report/i }))
    expect(await screen.findByRole('alert')).toHaveTextContent(/start date must not be after/i)
    expect(calls).toHaveLength(0)
  })

  it('shows a server error and restores the button', async () => {
    mockApi({ 'GET /api/reports/mileage': () => ({ status: 500, body: { error: 'Server error' } }) })
    render(
      <MemoryRouter>
        <Reports />
      </MemoryRouter>,
    )
    setDates('2025-05-01', '2025-05-31')
    await userEvent.click(screen.getByRole('button', { name: /run report/i }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Server error')
    expect(screen.getByRole('button', { name: /run report/i })).not.toBeDisabled()
  })
})
