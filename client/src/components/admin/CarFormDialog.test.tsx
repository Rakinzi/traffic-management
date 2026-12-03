import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { mockApi } from '@/test/mockApi'
import { CarFormDialog } from './CarFormDialog'

const file = (name: string) => new File([new Uint8Array([1, 2, 3])], name, { type: 'image/jpeg' })
afterEach(() => vi.unstubAllGlobals())

const photos = (n: number) => Array.from({ length: n }, (_, i) => ({ _id: `p${i + 1}`, v: i + 1 }))
const existing = (n: number) => ({ _id: 'c1', name: 'Allex', plate: 'AAA1', currentMileage: 0, isActive: true, imageVersion: 1, photos: photos(n) })

describe('CarFormDialog photos', () => {
  it('stages photos for a new car and uploads them in order once the car exists', async () => {
    const calls = mockApi({
      'POST /api/cars': () => ({ status: 201, body: { _id: 'c9' } }),
      'POST /api/cars/c9/photos': () => ({ status: 201, body: { _id: 'c9', photos: photos(1) } }),
    })
    const done = vi.fn()
    render(<CarFormDialog car={null} open onOpenChange={() => {}} onDone={done} />)
    await userEvent.type(screen.getByLabelText('Name'), 'Toyota Allex')
    await userEvent.type(screen.getByLabelText('Plate'), 'AEQ9639')
    await userEvent.upload(screen.getByLabelText(/^photos$/i), [file('a.jpg'), file('b.jpg')])
    expect(screen.getAllByRole('img', { name: /new photo/i })).toHaveLength(2)
    expect(screen.getByText('Cover')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Add car' }))
    await vi.waitFor(() => expect(done).toHaveBeenCalled())
    expect(calls.filter((c) => c.method === 'POST' && c.path === '/api/cars/c9/photos')).toHaveLength(2)
    expect(calls.find((c) => c.path === '/api/cars/c9/photos')!.body).toBeInstanceOf(Blob)
  })

  it('rejects a non-image file before uploading', async () => {
    mockApi({})
    render(<CarFormDialog car={null} open onOpenChange={() => {}} onDone={() => {}} />)
    await userEvent.upload(screen.getByLabelText(/^photos$/i), new File(['x'], 'notes.pdf', { type: 'application/pdf' }), { applyAccept: false })
    expect(await screen.findByRole('alert')).toHaveTextContent(/JPEG, PNG or WebP/)
  })

  it('on an existing car, adding a photo uploads straight away and shows it', async () => {
    const calls = mockApi({ 'POST /api/cars/c1/photos': () => ({ status: 201, body: { ...existing(3) } }) })
    render(<CarFormDialog car={existing(2)} open onOpenChange={() => {}} onDone={() => {}} />)
    expect(screen.getAllByRole('img', { name: /^photo \d/i })).toHaveLength(2)
    await userEvent.upload(screen.getByLabelText(/^photos$/i), file('c.jpg'))
    await vi.waitFor(() => expect(screen.getAllByRole('img', { name: /^photo \d/i })).toHaveLength(3))
    expect(calls.filter((c) => c.method === 'POST')).toHaveLength(1)
  })

  it('removes a photo straight away', async () => {
    const calls = mockApi({ 'DELETE /api/cars/c1/photos/p2': () => ({ status: 200, body: existing(1) }) })
    render(<CarFormDialog car={existing(2)} open onOpenChange={() => {}} onDone={() => {}} />)
    await userEvent.click(screen.getByRole('button', { name: 'Remove photo 2' }))
    await vi.waitFor(() => expect(screen.getAllByRole('img', { name: /^photo \d/i })).toHaveLength(1))
    expect(calls[0].method).toBe('DELETE')
  })

  it('makes another photo the cover', async () => {
    const reordered = { ...existing(2), photos: [photos(2)[1], photos(2)[0]] }
    const calls = mockApi({ 'PATCH /api/cars/c1/photos/p2/cover': () => ({ status: 200, body: reordered }) })
    render(<CarFormDialog car={existing(2)} open onOpenChange={() => {}} onDone={() => {}} />)
    expect(screen.queryByRole('button', { name: 'Make photo 1 the cover' })).not.toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Make photo 2 the cover' }))
    await vi.waitFor(() => expect(calls).toHaveLength(1))
    const first = (await screen.findAllByRole('img', { name: /^photo \d/i }))[0]
    expect(first).toHaveAttribute('src', expect.stringContaining('/photos/p2'))
  })

  it('stops offering uploads at 8 photos', () => {
    mockApi({})
    render(<CarFormDialog car={existing(8)} open onOpenChange={() => {}} onDone={() => {}} />)
    expect(screen.getByRole('button', { name: /add photos/i })).toBeDisabled()
    expect(within(screen.getByRole('dialog')).getByText(/8 of 8/i)).toBeInTheDocument()
  })
})
