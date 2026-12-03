import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { AuthContext } from '@/auth/AuthProvider'
import { mockApi } from '@/test/mockApi'
import ChangePassword from './ChangePassword'

const admin = { id: 'u1', name: 'Admin', username: 'admin', role: 'admin' as const, mustChangePassword: true }

function renderPage(user = admin) {
  const refresh = vi.fn(async () => {})
  const logout = vi.fn(async () => {})
  render(
    <AuthContext.Provider value={{ user, loading: false, login: vi.fn(), logout, refresh } as never}>
      <MemoryRouter initialEntries={['/change-password']}>
        <Routes>
          <Route path="/change-password" element={<ChangePassword />} />
          <Route path="/admin" element={<div>ADMIN HOME</div>} />
          <Route path="/login" element={<div>LOGIN PAGE</div>} />
        </Routes>
      </MemoryRouter>
    </AuthContext.Provider>,
  )
  return { refresh, logout }
}

afterEach(() => vi.unstubAllGlobals())

describe('ChangePassword', () => {
  it('explains why, branded like the sign in page, and calls the first password temporary', () => {
    renderPage()
    expect(screen.getByAltText('Dicomm McCann')).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Choose a new password' })).toBeInTheDocument()
    expect(screen.getByLabelText('Temporary password')).toBeInTheDocument()
  })

  it('ticks the rules off as the new password is typed', async () => {
    renderPage()
    expect(screen.getByText('At least 8 characters').closest('li')).toHaveTextContent('(not yet)')
    await userEvent.type(screen.getByLabelText('New password'), 'longenough1')
    expect(screen.getByText('At least 8 characters').closest('li')).toHaveTextContent('(done)')
    await userEvent.type(screen.getByLabelText('Confirm new password'), 'longenough1')
    expect(screen.getByText('Both passwords match').closest('li')).toHaveTextContent('(done)')
  })

  it('shows or hides each password on request', async () => {
    renderPage()
    const field = screen.getByLabelText('New password')
    expect(field).toHaveAttribute('type', 'password')
    await userEvent.click(screen.getByRole('button', { name: 'Show new password' }))
    expect(field).toHaveAttribute('type', 'text')
  })

  it('refuses a short or mismatched password without calling the server', async () => {
    const calls = mockApi({})
    renderPage()
    await userEvent.type(screen.getByLabelText('Temporary password'), 'old-password')
    await userEvent.type(screen.getByLabelText('New password'), 'short')
    await userEvent.click(screen.getByRole('button', { name: 'Save password' }))
    expect(await screen.findByRole('alert')).toHaveTextContent(/at least 8 characters/i)
    await userEvent.type(screen.getByLabelText('New password'), 'longer-now')
    await userEvent.type(screen.getByLabelText('Confirm new password'), 'different')
    await userEvent.click(screen.getByRole('button', { name: 'Save password' }))
    expect(await screen.findByRole('alert')).toHaveTextContent(/do not match/i)
    expect(calls).toHaveLength(0)
  })

  it('saves, then goes to the admin home', async () => {
    const calls = mockApi({ 'POST /api/auth/change-password': () => ({ status: 200, body: { ok: true } }) })
    const { refresh } = renderPage()
    await userEvent.type(screen.getByLabelText('Temporary password'), 'old-password')
    await userEvent.type(screen.getByLabelText('New password'), 'a-new-password')
    await userEvent.type(screen.getByLabelText('Confirm new password'), 'a-new-password')
    await userEvent.click(screen.getByRole('button', { name: 'Save password' }))
    expect(await screen.findByText('ADMIN HOME')).toBeInTheDocument()
    expect(refresh).toHaveBeenCalled()
    expect(calls[0].body).toEqual({ currentPassword: 'old-password', newPassword: 'a-new-password' })
  })

  it('shows the server message when the temporary password is wrong', async () => {
    mockApi({ 'POST /api/auth/change-password': () => ({ status: 401, body: { error: 'Current password is incorrect' } }) })
    renderPage()
    await userEvent.type(screen.getByLabelText('Temporary password'), 'nope')
    await userEvent.type(screen.getByLabelText('New password'), 'a-new-password')
    await userEvent.type(screen.getByLabelText('Confirm new password'), 'a-new-password')
    await userEvent.click(screen.getByRole('button', { name: 'Save password' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Current password is incorrect')
  })

  it('lets someone who opened the wrong account sign out', async () => {
    const { logout } = renderPage()
    await userEvent.click(screen.getByRole('button', { name: 'Not you? Sign out' }))
    await waitFor(() => expect(logout).toHaveBeenCalled())
    expect(await screen.findByText('LOGIN PAGE')).toBeInTheDocument()
  })
})
