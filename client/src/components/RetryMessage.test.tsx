import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { RetryMessage } from './RetryMessage'

describe('RetryMessage', () => {
  it('shows the message and spins on Try again until the retry settles', async () => {
    let release!: () => void
    const retry = vi.fn(() => new Promise<void>((r) => (release = r)))
    render(<RetryMessage onRetry={retry}>Could not load trips.</RetryMessage>)
    expect(screen.getByRole('alert')).toHaveTextContent('Could not load trips.')
    const button = screen.getByRole('button', { name: 'Try again' })
    await userEvent.click(button)
    expect(within(button).getByTestId('button-spinner')).toBeInTheDocument()
    expect(retry).toHaveBeenCalledTimes(1)
    release()
    await vi.waitFor(() => expect(within(button).queryByTestId('button-spinner')).not.toBeInTheDocument())
  })
})
