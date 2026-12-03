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

  describe('PDF download', () => {
    const renderReports = () =>
      render(
        <MemoryRouter>
          <Reports />
        </MemoryRouter>,
      )

    it('offers the PDF only once a report with trips has run, and downloads the range that was run', async () => {
      const calls = mockApi({
        'GET /api/reports/mileage': () => ({ status: 200, body: rows }),
        'GET /api/reports/mileage.pdf': () => ({ status: 200, body: {} }),
      })
      const created = vi.fn(() => 'blob:report')
      vi.stubGlobal('URL', Object.assign(URL, { createObjectURL: created, revokeObjectURL: vi.fn() }))
      const clicked: string[] = []
      vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) {
        clicked.push(this.download)
      })

      renderReports()
      expect(screen.queryByRole('button', { name: /download pdf/i })).not.toBeInTheDocument()
      setDates('2025-05-01', '2025-05-31')
      await userEvent.click(screen.getByRole('button', { name: /^car$/i }))
      await userEvent.click(screen.getByRole('button', { name: /run report/i }))
      await screen.findByText('Active Car')

      // Editing the dates afterwards must not change what the PDF contains: it matches the table on screen.
      setDates('2024-01-01', '2024-01-31')
      await userEvent.click(screen.getByRole('button', { name: /download pdf/i }))
      await vi.waitFor(() => expect(clicked).toHaveLength(1))
      const pdfCall = calls.find((c) => c.path === '/api/reports/mileage.pdf')!
      expect(pdfCall.search.get('from')).toBe('2025-05-01')
      expect(pdfCall.search.get('to')).toBe('2025-05-31')
      expect(pdfCall.search.get('groupBy')).toBe('car')
      expect(clicked[0]).toBe('mileage-by-car-2025-05-01-to-2025-05-31.pdf')
    })

    it('hides the PDF button when the range has no trips', async () => {
      mockApi({ 'GET /api/reports/mileage': () => ({ status: 200, body: [] }) })
      renderReports()
      setDates('2025-05-01', '2025-05-31')
      await userEvent.click(screen.getByRole('button', { name: /run report/i }))
      await screen.findByText(/no trips in that range/i)
      expect(screen.queryByRole('button', { name: /download pdf/i })).not.toBeInTheDocument()
    })

    it('says so when the PDF cannot be made', async () => {
      mockApi({
        'GET /api/reports/mileage': () => ({ status: 200, body: rows }),
        'GET /api/reports/mileage.pdf': () => ({ status: 500, body: { error: 'Server error' } }),
      })
      renderReports()
      setDates('2025-05-01', '2025-05-31')
      await userEvent.click(screen.getByRole('button', { name: /run report/i }))
      await screen.findByText('Active Car')
      await userEvent.click(screen.getByRole('button', { name: /download pdf/i }))
      expect(await screen.findByRole('alert')).toHaveTextContent(/could not make the pdf/i)
    })
  })
})

describe('Reports paging', () => {
  const many = Array.from({ length: 45 }, (_, i) => ({
    id: `id${i}`, name: `Car ${String(i).padStart(2, '0')}`, plate: `P${i}`, isActive: true, trips: 1, distance: 10,
  }))

  it('shows 10 rows a page, keeps the total for every row, and goes back to page 1 on a new run', async () => {
    mockApi({ 'GET /api/reports/mileage': () => ({ status: 200, body: many }) })
    render(<MemoryRouter><Reports /></MemoryRouter>)
    setDates('2025-05-01', '2025-05-31')
    await userEvent.click(screen.getByRole('button', { name: /run report/i }))
    await screen.findByText('Car 00')
    expect(screen.getByText('Car 09')).toBeInTheDocument()
    expect(screen.queryByText('Car 10')).not.toBeInTheDocument()
    const totalRow = screen.getByText('Total').closest('tr')!
    expect(totalRow).toHaveTextContent('450 km')
    expect(totalRow).toHaveTextContent('45')

    await userEvent.click(screen.getByRole('button', { name: 'Page 5' }))
    expect(await screen.findByText('Car 44')).toBeInTheDocument()
    expect(screen.queryByText('Car 00')).not.toBeInTheDocument()

    await userEvent.click(screen.getByRole('button', { name: /run report/i }))
    expect(await screen.findByText('Car 00')).toBeInTheDocument()
  })
})

describe('Reports summary', () => {
  it('names the range and grouping, and gives the total distance with trips and people', async () => {
    mockApi({
      'GET /api/reports/mileage': () => ({ status: 200, body: [{ id: 'd1', name: 'Demo Driver', username: 'demo.driver', isActive: true, trips: 1, distance: 15 }] }),
    })
    render(<MemoryRouter><Reports /></MemoryRouter>)
    setDates('2026-12-01', '2026-12-03')
    await userEvent.click(screen.getByRole('button', { name: /run report/i }))
    const results = await screen.findByRole('region', { name: 'Report results' })
    expect(within(results).getByRole('heading', { name: '1 to 3 December 2026, by driver' })).toBeInTheDocument()
    expect(results).toHaveTextContent('15 km')
    expect(results).toHaveTextContent('1 trip by 1 driver')
    expect(within(results).getByText('demo.driver')).toBeInTheDocument()
  })

  it('shows dates as "1 Dec 2026" whatever the browser locale', () => {
    render(<MemoryRouter><Reports /></MemoryRouter>)
    setDates('2026-12-01', '2026-12-03')
    expect(screen.getByText('1 Dec 2026')).toBeInTheDocument()
    expect(screen.getByText('3 Dec 2026')).toBeInTheDocument()
  })
})
