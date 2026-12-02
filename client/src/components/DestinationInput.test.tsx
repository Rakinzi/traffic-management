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
})
