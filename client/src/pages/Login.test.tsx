import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { AuthProvider } from '@/auth/AuthProvider'
import Login from './Login'

type Handler = (init?: RequestInit) => { status: number; body: unknown } | Promise<{ status: number; body: unknown }>

function mockApi(routes: Record<string, Handler>) {
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string, init?: RequestInit) => {
      const handler = routes[`${init?.method ?? 'GET'} ${url}`]
      if (!handler) throw new Error(`unmocked ${init?.method ?? 'GET'} ${url}`)
      const { status, body } = await handler(init)
      return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })
    }),
  )
}

function renderLogin() {
  return render(
    <MemoryRouter initialEntries={['/login']}>
      <AuthProvider>
        <Routes>
          <Route path="/login" element={<Login />} />
          <Route path="/admin/cars" element={<div>ADMIN HOME</div>} />
          <Route path="/vehicles" element={<div>DRIVER HOME</div>} />
          <Route path="/change-password" element={<div>CHANGE PASSWORD</div>} />
        </Routes>
      </AuthProvider>
    </MemoryRouter>,
  )
}

const signedOut = { 'GET /api/auth/me': () => ({ status: 401, body: { error: 'Not signed in' } }) }

afterEach(() => vi.unstubAllGlobals())

describe('Login', () => {
  it('uses a typed username field, not a dropdown', async () => {
    mockApi(signedOut)
    renderLogin()
    expect(await screen.findByLabelText(/username or email/i)).toBeInstanceOf(HTMLInputElement)
    expect(screen.queryByRole('combobox')).not.toBeInTheDocument()
  })

  it('shows the generic server error on 401', async () => {
    mockApi({
      ...signedOut,
      'POST /api/auth/login': () => ({ status: 401, body: { error: 'Invalid username or password' } }),
    })
    renderLogin()
    await userEvent.type(await screen.findByLabelText(/username or email/i), 'ghost')
    await userEvent.type(screen.getByLabelText(/^password$/i), 'nope')
    await userEvent.click(screen.getByRole('button', { name: /sign in/i }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Invalid username or password')
  })

  it('shows the spinner on Sign in while the request is pending', async () => {
    let release!: () => void
    const gate = new Promise<void>((r) => (release = r))
    mockApi({
      ...signedOut,
      'POST /api/auth/login': async () => {
        await gate
        return { status: 401, body: { error: 'Invalid username or password' } }
      },
    })
    renderLogin()
    await userEvent.type(await screen.findByLabelText(/username or email/i), 'a')
    await userEvent.type(screen.getByLabelText(/^password$/i), 'b')
    await userEvent.click(screen.getByRole('button', { name: /sign in/i }))
    expect(screen.getByTestId('button-spinner')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /sign in/i })).toBeDisabled()
    release()
    await waitFor(() => expect(screen.queryByTestId('button-spinner')).not.toBeInTheDocument())
  })

  it.each([
    ['admin', false, 'ADMIN HOME'],
    ['driver', false, 'DRIVER HOME'],
    ['driver', true, 'CHANGE PASSWORD'],
  ])('navigates after sign in: role=%s mustChange=%s -> %s', async (role, mustChangePassword, text) => {
    mockApi({
      ...signedOut,
      'POST /api/auth/login': () => ({
        status: 200,
        body: { id: '1', name: 'T', username: 't', role, mustChangePassword },
      }),
    })
    renderLogin()
    await userEvent.type(await screen.findByLabelText(/username or email/i), 't')
    await userEvent.type(screen.getByLabelText(/^password$/i), 'pw')
    await userEvent.click(screen.getByRole('button', { name: /sign in/i }))
    expect(await screen.findByText(text)).toBeInTheDocument()
  })
})
