import { useNavigate } from 'react-router-dom'
import { LoadingButton } from '@/components/LoadingButton'
import type { ComponentProps } from 'react'

type Props = Omit<ComponentProps<typeof LoadingButton>, 'onClick' | 'loading'> & { to: string }

/**
 * A button that goes to another page. It shows the spinner from the click until the new page replaces it,
 * so a slow phone never sits on a button that looks like it did nothing.
 */
export function NavButton({ to, ...props }: Props) {
  const navigate = useNavigate()
  return (
    <LoadingButton
      {...props}
      onClick={() =>
        new Promise<void>((resolve) => {
          navigate(to)
          // Normally this button is gone by then; the timeout only frees it if navigation did not leave the page.
          setTimeout(resolve, 2000)
        })
      }
    />
  )
}
