import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { mockApi } from '@/test/mockApi'
import { DestinationInput } from './DestinationInput'

function Harness() {
  const [v, setV] = useState('')
  return (
    <>
      <label htmlFor="dest">Destination</label>
      <DestinationInput id="dest" value={v} onChange={setV} debounceMs={0} />
    </>
  )
}

const places = (items: { label: string }[]) => () => ({ status: 200, body: { items: items.map((i) => ({ ...i, lat: 0, lon: 0 })) } })
afterEach(() => vi.unstubAllGlobals())

describe('DestinationInput', () => {
  it('suggests places from OpenStreetMap and fills the field on pick', async () => {
    const calls = mockApi({ 'GET /api/places': places([{ label: 'Eastgate Mall, Harare' }, { label: 'Eastlea, Harare' }]) })
    render(<Harness />)
    await userEvent.type(screen.getByLabelText('Destination'), 'East')
    await userEvent.click(await screen.findByRole('option', { name: /Eastgate Mall/ }))
    expect(screen.getByLabelText('Destination')).toHaveValue('Eastgate Mall, Harare')
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument()
    expect(calls.at(-1)!.search.get('q')).toBe('East')
  })

  it('credits OpenStreetMap while suggestions are showing', async () => {
    mockApi({ 'GET /api/places': places([{ label: 'Eastgate Mall, Harare' }]) })
    render(<Harness />)
    await userEvent.type(screen.getByLabelText('Destination'), 'East')
    expect(await screen.findByText(/OpenStreetMap contributors/)).toBeInTheDocument()
  })

  it('works with the keyboard', async () => {
    mockApi({ 'GET /api/places': places([{ label: 'Eastgate Mall, Harare' }, { label: 'Eastlea, Harare' }]) })
    render(<Harness />)
    await userEvent.type(screen.getByLabelText('Destination'), 'East')
    await screen.findByRole('listbox')
    await userEvent.keyboard('{ArrowDown}{ArrowDown}{Enter}')
    expect(screen.getByLabelText('Destination')).toHaveValue('Eastlea, Harare')
  })

  it('stays a plain text field when search fails or is too short', async () => {
    mockApi({ 'GET /api/places': () => ({ status: 502, body: { error: 'down' } }) })
    render(<Harness />)
    await userEvent.type(screen.getByLabelText('Destination'), 'Econet Centers')
    expect(screen.getByLabelText('Destination')).toHaveValue('Econet Centers')
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument()
  })

  it('tells the person what is happening instead of staying silent', async () => {
    let release!: () => void
    const gate = new Promise<void>((r) => (release = r))
    mockApi({ 'GET /api/places': async () => { await gate; return { status: 200, body: { items: [] } } } })
    render(<Harness />)
    await userEvent.type(screen.getByLabelText('Destination'), 'Nowhere')
    expect(await screen.findByText(/searching places/i)).toBeInTheDocument()
    release()
    expect(await screen.findByText(/no places found/i)).toBeInTheDocument()
  })

  it('says when place search is unavailable and keeps the typed text', async () => {
    mockApi({ 'GET /api/places': () => ({ status: 502, body: { error: 'down' } }) })
    render(<Harness />)
    await userEvent.type(screen.getByLabelText('Destination'), 'Econet Centers')
    expect(await screen.findByText(/place search is unavailable/i)).toBeInTheDocument()
    expect(screen.getByLabelText('Destination')).toHaveValue('Econet Centers')
  })

  it('reports the picked place with coordinates, and clears it when the text is edited', async () => {
    mockApi({ 'GET /api/places': () => ({ status: 200, body: { items: [{ label: 'Eastgate Mall, Harare', lat: -17.83, lon: 31.05 }] } }) })
    const onPlace = vi.fn()
    function H() {
      const [v, setV] = useState('')
      return <DestinationInput id="dest" value={v} onChange={setV} onPlace={onPlace} debounceMs={0} />
    }
    render(<H />)
    await userEvent.type(screen.getByRole('combobox'), 'East')
    await userEvent.click(await screen.findByRole('option', { name: /Eastgate/ }))
    expect(onPlace).toHaveBeenLastCalledWith({ label: 'Eastgate Mall, Harare', lat: -17.83, lon: 31.05 })
    await userEvent.type(screen.getByRole('combobox'), 'x')
    expect(onPlace).toHaveBeenLastCalledWith(null)
  })
})
