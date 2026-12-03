import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { mockApi, type MockResult } from '@/test/mockApi'
import Cars from './Cars'

const cars = [
  { _id: 'c1', name: 'Toyota Allex', plate: 'AEQ9639', currentMileage: 1777817, isActive: true },
  { _id: 'c2', name: 'Toyota Hiace', plate: 'AFY7146', currentMileage: 5000, isActive: false },
]

function renderCars() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={qc}>
      <MemoryRouter>
        <Cars />
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

const list = () => ({ status: 200, body: { items: cars, total: 2, page: 1, pageSize: 20 } })

afterEach(() => {
  vi.unstubAllGlobals()
  localStorage.clear()
})

describe('Admin Cars', () => {
  it('shows a skeleton while loading, then the rows', async () => {
    let release!: () => void
    const gate = new Promise<void>((r) => (release = r))
    mockApi({
      'GET /api/cars': async () => {
        await gate
        return list()
      },
    })
    renderCars()
    expect(screen.getByRole('status', { name: /loading/i })).toBeInTheDocument()
    release()
    expect(await screen.findByText('Toyota Allex')).toBeInTheDocument()
    expect(screen.queryByRole('status', { name: /loading/i })).not.toBeInTheDocument()
  })

  it('active rows offer Deactivate; inactive rows show an Inactive badge and Reactivate', async () => {
    mockApi({ 'GET /api/cars': list })
    renderCars()
    await screen.findByText('Toyota Allex')
    expect(screen.getByRole('button', { name: 'Deactivate Toyota Allex' })).toBeInTheDocument()
    const hiaceRow = screen.getByText('Toyota Hiace').closest('tr')!
    expect(within(hiaceRow).getByText('Inactive')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Reactivate Toyota Hiace' })).toBeInTheDocument()
  })

  it('confirming sends PATCH status with the reason, with a pending spinner, then refetches', async () => {
    let release!: () => void
    const gate = new Promise<void>((r) => (release = r))
    const calls = mockApi({
      'GET /api/cars': list,
      'PATCH /api/cars/c1/status': async () => {
        await gate
        return { status: 200, body: { ...cars[0], isActive: false } }
      },
    })
    renderCars()
    await userEvent.click(await screen.findByRole('button', { name: 'Deactivate Toyota Allex' }))
    await userEvent.type(screen.getByLabelText(/reason/i), 'Sold')
    const confirm = screen.getByRole('button', { name: /yes, deactivate/i })
    await userEvent.click(confirm)
    expect(within(confirm).getByTestId('button-spinner')).toBeInTheDocument()
    expect(confirm).toBeDisabled()
    release()
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    const patch = calls.find((c) => c.method === 'PATCH')!
    expect(patch.body).toEqual({ active: false, reason: 'Sold' })
    expect(calls.filter((c) => c.method === 'GET' && c.path === '/api/cars').length).toBeGreaterThanOrEqual(2)
  })

  it('shows a server refusal in the dialog and leaves the row unchanged', async () => {
    mockApi({
      'GET /api/cars': list,
      'PATCH /api/cars/c1/status': (): MockResult => ({ status: 409, body: { error: 'Car is on an open trip' } }),
    })
    renderCars()
    await userEvent.click(await screen.findByRole('button', { name: 'Deactivate Toyota Allex' }))
    await userEvent.click(screen.getByRole('button', { name: /yes, deactivate/i }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Car is on an open trip')
    expect(screen.getByRole('dialog')).toBeInTheDocument()
    // the modal hides the page from the accessibility tree, so look past that
    expect(screen.getByRole('button', { name: 'Deactivate Toyota Allex', hidden: true })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Reactivate Toyota Allex', hidden: true })).not.toBeInTheDocument()
  })

  it('the status filter and search drive the request', async () => {
    const calls = mockApi({ 'GET /api/cars': list })
    renderCars()
    await screen.findByText('Toyota Allex')
    await userEvent.click(screen.getByRole('button', { name: 'Inactive' }))
    await waitFor(() => expect(calls.some((c) => c.search.get('status') === 'inactive')).toBe(true))
    await userEvent.type(screen.getByPlaceholderText(/search/i), 'hiace')
    await waitFor(() => expect(calls.some((c) => c.search.get('q') === 'hiace')).toBe(true))
  })
})

describe('Cars opened from the dashboard', () => {
  it('opens the add form straight away when the address says ?add=1', async () => {
    mockApi({ 'GET /api/cars': () => ({ status: 200, body: { items: [], total: 0, page: 1, pageSize: 20 } }) })
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    render(
      <QueryClientProvider client={qc}>
        <MemoryRouter initialEntries={['/admin/cars?add=1']}>
          <Cars />
        </MemoryRouter>
      </QueryClientProvider>,
    )
    expect(await screen.findByRole('dialog')).toBeInTheDocument()
  })
})

describe('Cars grid and list', () => {
  it('starts as a list, switches to a grid of cards with the same actions, and remembers the choice', async () => {
    mockApi({ 'GET /api/cars': list })
    renderCars()
    await screen.findByText('Toyota Allex')
    expect(screen.getByRole('table')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'List' })).toHaveAttribute('aria-pressed', 'true')

    await userEvent.click(screen.getByRole('button', { name: 'Grid' }))
    expect(screen.queryByRole('table')).not.toBeInTheDocument()
    const cards = screen.getAllByRole('article')
    expect(cards).toHaveLength(2)
    expect(within(cards[0]).getByText('1,777,817 km')).toBeInTheDocument()
    expect(within(cards[0]).getByRole('button', { name: 'Deactivate Toyota Allex' })).toBeInTheDocument()
    expect(within(cards[1]).getByRole('button', { name: 'Reactivate Toyota Hiace' })).toBeInTheDocument()
    expect(localStorage.getItem('fleet-logbook:view:cars')).toBe('grid')

    // A fresh visit opens in the grid.
    renderCars()
    await waitFor(() => expect(screen.getAllByRole('article').length).toBeGreaterThan(0))
  })

  it('keeps search and the status filter working in the grid', async () => {
    const calls = mockApi({ 'GET /api/cars': list })
    renderCars()
    await screen.findByText('Toyota Allex')
    await userEvent.click(screen.getByRole('button', { name: 'Grid' }))
    await userEvent.click(screen.getByRole('button', { name: 'Inactive' }))
    await waitFor(() => expect(calls.at(-1)!.search.get('status')).toBe('inactive'))
  })
})

describe('Cars list details', () => {
  it('shows counts on the status chips and in the heading, and a footer with how many are shown', async () => {
    mockApi({ 'GET /api/cars': () => ({ status: 200, body: { items: cars, total: 2, page: 1, pageSize: 20, counts: { all: 2, active: 1, inactive: 1 } } }) })
    renderCars()
    await screen.findByText('Toyota Allex')
    expect(await screen.findByLabelText('2 in total')).toBeInTheDocument()
    expect(within(screen.getByRole('group', { name: 'Status filter' })).getByRole('button', { name: /Inactive\s*1/ })).toBeInTheDocument()
    expect(screen.getByText('Showing 2 of 2 cars')).toBeInTheDocument()
    expect(screen.getByText('Sorted by name, A to Z')).toBeInTheDocument()
  })

  it('writes plates with a space and says Never driven for a car with no trips', async () => {
    mockApi({ 'GET /api/cars': list })
    renderCars()
    await screen.findByText('Toyota Allex')
    expect(screen.getByText('AEQ 9639')).toBeInTheDocument()
    expect(screen.getAllByText('Never driven')).toHaveLength(2)
  })

  it('the / key jumps to the search box', async () => {
    mockApi({ 'GET /api/cars': list })
    renderCars()
    await screen.findByText('Toyota Allex')
    await userEvent.keyboard('/')
    expect(screen.getByRole('textbox', { name: 'Search' })).toHaveFocus()
  })
})
