import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { mockApi } from '@/test/mockApi'
import Drivers from './Drivers'

const users = [
  { _id: 'u1', name: 'Tinashe Karodza', username: 'tkarodza', role: 'driver', isActive: true, mustChangePassword: false },
  { _id: 'u2', name: 'Old Driver', username: 'olddriver', role: 'driver', isActive: false, mustChangePassword: false },
]
const list = () => ({ status: 200, body: { items: users, total: 2, page: 1, pageSize: 20 } })

function renderDrivers() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={qc}>
      <MemoryRouter>
        <Drivers />
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

afterEach(() => vi.unstubAllGlobals())

describe('Admin Drivers', () => {
  it('shows a skeleton, then drivers with status badges and the right action per row', async () => {
    mockApi({ 'GET /api/users': list })
    renderDrivers()
    expect(screen.getByRole('status', { name: /loading/i })).toBeInTheDocument()
    await screen.findByText('Tinashe Karodza')
    expect(screen.getByRole('button', { name: 'Deactivate Tinashe Karodza' })).toBeInTheDocument()
    const row = screen.getByText('Old Driver').closest('tr')!
    expect(within(row).getByText('Inactive')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Reactivate Old Driver' })).toBeInTheDocument()
  })

  it('deactivating a driver PATCHes /api/users/:id/status and refetches', async () => {
    const calls = mockApi({
      'GET /api/users': list,
      'PATCH /api/users/u1/status': () => ({ status: 200, body: { ...users[0], isActive: false } }),
    })
    renderDrivers()
    await userEvent.click(await screen.findByRole('button', { name: 'Deactivate Tinashe Karodza' }))
    expect(screen.getByText(/signed out and unable to sign in/i)).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: /yes, deactivate/i }))
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect(calls.find((c) => c.method === 'PATCH')!.body).toEqual({ active: false })
    expect(calls.filter((c) => c.method === 'GET' && c.path === '/api/users').length).toBeGreaterThanOrEqual(2)
  })

  it('shows the server refusal when deactivating yourself', async () => {
    mockApi({
      'GET /api/users': list,
      'PATCH /api/users/u1/status': () => ({ status: 409, body: { error: 'You cannot deactivate your own account' } }),
    })
    renderDrivers()
    await userEvent.click(await screen.findByRole('button', { name: 'Deactivate Tinashe Karodza' }))
    await userEvent.click(screen.getByRole('button', { name: /yes, deactivate/i }))
    expect(await screen.findByRole('alert')).toHaveTextContent('You cannot deactivate your own account')
  })

  it('reset password sends the new temporary password with a pending spinner', async () => {
    let release!: () => void
    const gate = new Promise<void>((r) => (release = r))
    const calls = mockApi({
      'GET /api/users': list,
      'POST /api/users/u1/reset-password': async () => {
        await gate
        return { status: 200, body: { ok: true } }
      },
    })
    renderDrivers()
    await userEvent.click(await screen.findByRole('button', { name: 'Reset password for Tinashe Karodza' }))
    await userEvent.type(screen.getByLabelText(/temporary password/i), 'ResetPass123')
    const save = screen.getByRole('button', { name: /reset password$/i })
    await userEvent.click(save)
    expect(within(save).getByTestId('button-spinner')).toBeInTheDocument()
    release()
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect(calls.find((c) => c.method === 'POST')!.body).toEqual({ password: 'ResetPass123' })
  })

  it('adds a driver with a temporary password', async () => {
    const calls = mockApi({
      'GET /api/users': list,
      'POST /api/users': () => ({ status: 201, body: users[0] }),
    })
    renderDrivers()
    await userEvent.click(await screen.findByRole('button', { name: /add driver/i }))
    await userEvent.type(screen.getByLabelText(/^name$/i), 'New Driver')
    await userEvent.type(screen.getByLabelText(/^username$/i), 'newdriver')
    await userEvent.type(screen.getByLabelText(/temporary password/i), 'TempPass123')
    await userEvent.click(screen.getByRole('button', { name: /^add driver$/i }))
    await waitFor(() => expect(calls.some((c) => c.method === 'POST')).toBe(true))
    expect(calls.find((c) => c.method === 'POST')!.body).toEqual({
      name: 'New Driver',
      username: 'newdriver',
      password: 'TempPass123',
      role: 'driver',
    })
  })

  it('edits name, email and role with a PATCH and refetches', async () => {
    const calls = mockApi({
      'GET /api/users': list,
      'PATCH /api/users/u1': () => ({ status: 200, body: { ...users[0], name: 'Tinashe K', role: 'admin' } }),
    })
    renderDrivers()
    await userEvent.click(await screen.findByRole('button', { name: 'Edit Tinashe Karodza' }))
    const name = screen.getByLabelText('Name')
    expect(name).toHaveValue('Tinashe Karodza')
    await userEvent.clear(name)
    await userEvent.type(name, 'Tinashe K')
    await userEvent.type(screen.getByLabelText('Email'), 'tk@x.com')
    await userEvent.selectOptions(screen.getByLabelText('Role'), 'admin')
    await userEvent.click(screen.getByRole('button', { name: /save changes/i }))
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect(calls.find((c) => c.method === 'PATCH')!.body).toEqual({ name: 'Tinashe K', email: 'tk@x.com', role: 'admin' })
    expect(calls.filter((c) => c.method === 'GET' && c.path === '/api/users').length).toBeGreaterThanOrEqual(2)
  })

  it('deleting asks first, sends DELETE, and shows the server refusal when the person has trips', async () => {
    const calls = mockApi({
      'GET /api/users': list,
      'DELETE /api/users/u1': () => ({ status: 409, body: { error: 'This person has recorded trips. Deactivate them instead.' } }),
      'DELETE /api/users/u2': () => ({ status: 204, body: null }),
    })
    renderDrivers()
    await userEvent.click(await screen.findByRole('button', { name: 'Delete Tinashe Karodza' }))
    expect(screen.getByText(/cannot be undone/i)).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: /yes, delete/i }))
    expect(await screen.findByRole('alert')).toHaveTextContent(/deactivate them instead/i)
    await userEvent.click(screen.getByRole('button', { name: /cancel/i }))
    await userEvent.click(screen.getByRole('button', { name: 'Delete Old Driver' }))
    await userEvent.click(screen.getByRole('button', { name: /yes, delete/i }))
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect(calls.filter((c) => c.method === 'DELETE').map((c) => c.path)).toEqual(['/api/users/u1', '/api/users/u2'])
  })
})

describe('Drivers list details', () => {
  it('shows initials, each person\'s trips and distance, tab counts and a summary line', async () => {
    mockApi({
      'GET /api/users': () => ({
        status: 200,
        body: {
          items: [
            { ...users[0], tripCount: 1, totalKm: 15 },
            { ...users[1], tripCount: 0, totalKm: 0 },
          ],
          total: 2,
          page: 1,
          pageSize: 20,
          counts: { all: 2, active: 1, inactive: 1 },
        },
      }),
    })
    renderDrivers()
    await screen.findByText('Tinashe Karodza')
    expect(screen.getByText('TK')).toBeInTheDocument()
    expect(screen.getByText(/1 trip,/)).toHaveTextContent('1 trip, 15 km')
    expect(screen.getByText('No trips')).toBeInTheDocument()
    expect(screen.getByText(/2 people, 1 active\./)).toBeInTheDocument()
    expect(within(screen.getByRole('group', { name: 'Status filter' })).getByRole('button', { name: /Inactive\s*1/ })).toBeInTheDocument()
    expect(screen.getByText('Sorted by name')).toBeInTheDocument()
  })
})
