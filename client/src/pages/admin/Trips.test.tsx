import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { mockApi } from '@/test/mockApi'
import Trips from './Trips'

const trip = (i: number) => ({
  _id: `t${i}`, date: '2026-03-04T00:00:00.000Z', destination: `Place ${i}`, startMileage: 0, endMileage: 10,
  car: { name: 'Toyota', plate: 'AAA1', isActive: true }, driver: { name: 'Tinashe' },
})
const wrap = () =>
  render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}><Trips /></QueryClientProvider>)

afterEach(() => vi.unstubAllGlobals())

describe('Admin trips', () => {
  it('lists every driver\'s trips with the driver, total distance, and opens one', async () => {
    mockApi({ 'GET /api/trips': () => ({ status: 200, body: { items: [trip(1), trip(2)], total: 2, page: 1, pageSize: 20, totalMileage: 20 } }) })
    wrap()
    expect(await screen.findByText('Place 1')).toBeInTheDocument()
    expect(screen.getAllByText(/Tinashe/)).toHaveLength(2)
    expect(screen.getByText(/20 km/)).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: /place 2/i }))
    expect(await screen.findByRole('dialog')).toHaveTextContent('Place 2')
  })

  it('searches by destination from page 1 and pages', async () => {
    const calls = mockApi({ 'GET /api/trips': (req) => ({ status: 200, body: { items: [trip(1)], total: 60, page: Number(req.search.get('page')), pageSize: 20, totalMileage: 10 } }) })
    wrap()
    await screen.findByText('Place 1')
    await userEvent.click(screen.getByRole('button', { name: 'Page 2' }))
    await vi.waitFor(() => expect(calls.at(-1)!.search.get('page')).toBe('2'))
    await userEvent.type(screen.getByRole('searchbox', { name: /search trips/i }), 'Bulawayo')
    await vi.waitFor(() => expect(calls.at(-1)!.search.get('q')).toBe('Bulawayo'))
    expect(calls.at(-1)!.search.get('page')).toBe('1')
  })

  it('says when there are no trips', async () => {
    mockApi({ 'GET /api/trips': () => ({ status: 200, body: { items: [], total: 0, page: 1, pageSize: 20, totalMileage: 0 } }) })
    wrap()
    expect(await screen.findByText(/no trips/i)).toBeInTheDocument()
  })
})
