import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { LoadingButton } from './LoadingButton'

function deferred() {
  let resolve!: () => void
  const promise = new Promise<void>((r) => {
    resolve = r
  })
  return { promise, resolve }
}

describe('LoadingButton', () => {
  it('shows a spinner, is busy and disabled while the click handler is pending, and keeps its label', async () => {
    const d = deferred()
    render(<LoadingButton onClick={() => d.promise}>Save</LoadingButton>)
    const btn = screen.getByRole('button', { name: /save/i })
    await userEvent.click(btn)
    expect(btn).toHaveAttribute('aria-busy', 'true')
    expect(btn).toBeDisabled()
    expect(screen.getByText('Save')).toBeInTheDocument()
    expect(screen.getByTestId('button-spinner')).toBeInTheDocument()
    d.resolve()
    await waitFor(() => expect(btn).not.toBeDisabled())
    expect(btn).toHaveAttribute('aria-busy', 'false')
    expect(screen.queryByTestId('button-spinner')).not.toBeInTheDocument()
  })

  it('does not call the handler twice for a second click while pending', async () => {
    const d = deferred()
    const handler = vi.fn(() => d.promise)
    render(<LoadingButton onClick={handler}>Save</LoadingButton>)
    const btn = screen.getByRole('button', { name: /save/i })
    await userEvent.click(btn)
    await userEvent.click(btn)
    expect(handler).toHaveBeenCalledTimes(1)
    d.resolve()
  })

  it('restores the button when the handler rejects', async () => {
    const handler = vi.fn().mockRejectedValue(new Error('boom'))
    render(<LoadingButton onClick={handler}>Save</LoadingButton>)
    const btn = screen.getByRole('button', { name: /save/i })
    await userEvent.click(btn).catch(() => {})
    await waitFor(() => expect(btn).not.toBeDisabled())
  })

  it('honours the controlled loading prop', () => {
    render(<LoadingButton loading>Enter</LoadingButton>)
    expect(screen.getByRole('button', { name: /enter/i })).toBeDisabled()
    expect(screen.getByTestId('button-spinner')).toBeInTheDocument()
  })
})
