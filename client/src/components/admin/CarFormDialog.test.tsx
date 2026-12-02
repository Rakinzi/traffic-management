import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { mockApi } from '@/test/mockApi'
import { CarFormDialog } from './CarFormDialog'

const photo = new File([new Uint8Array([1, 2, 3])], 'allex.jpg', { type: 'image/jpeg' })
afterEach(() => vi.unstubAllGlobals())

describe('CarFormDialog photo', () => {
  it('creates the car then uploads the chosen photo', async () => {
    const calls = mockApi({
      'POST /api/cars': () => ({ status: 201, body: { _id: 'c9' } }),
      'PUT /api/cars/c9/image': () => ({ status: 200, body: { _id: 'c9', imageVersion: 5 } }),
    })
    const done = vi.fn()
    render(<CarFormDialog car={null} open onOpenChange={() => {}} onDone={done} />)
    await userEvent.type(screen.getByLabelText('Name'), 'Toyota Allex')
    await userEvent.type(screen.getByLabelText('Plate'), 'AEQ9639')
    await userEvent.upload(screen.getByLabelText(/car photo/i), photo)
    expect(screen.getByRole('img', { name: /preview/i })).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Add car' }))
    await vi.waitFor(() => expect(done).toHaveBeenCalled())
    const put = calls.find((c) => c.method === 'PUT')!
    expect(put.body).toBeInstanceOf(Blob)
  })

  it('rejects a non-image file before uploading', async () => {
    mockApi({})
    render(<CarFormDialog car={null} open onOpenChange={() => {}} onDone={() => {}} />)
    const input = screen.getByLabelText(/car photo/i)
    await userEvent.upload(input, new File(['x'], 'notes.pdf', { type: 'application/pdf' }), { applyAccept: false })
    expect(await screen.findByRole('alert')).toHaveTextContent(/JPEG, PNG or WebP/)
  })

  it('removes an existing photo', async () => {
    const calls = mockApi({
      'PATCH /api/cars/c1': () => ({ status: 200, body: { _id: 'c1' } }),
      'DELETE /api/cars/c1/image': () => ({ status: 204, body: null }),
    })
    const car = { _id: 'c1', name: 'A', plate: 'AAA1', currentMileage: 0, isActive: true, imageVersion: 3 }
    render(<CarFormDialog car={car} open onOpenChange={() => {}} onDone={() => {}} />)
    await userEvent.click(screen.getByRole('button', { name: /remove photo/i }))
    await userEvent.click(screen.getByRole('button', { name: 'Save changes' }))
    await vi.waitFor(() => expect(calls.some((c) => c.method === 'DELETE')).toBe(true))
  })
})
