import { Loader2 } from 'lucide-react'
import { useEffect, useRef, useState, type ComponentProps, type MouseEvent } from 'react'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'

type Props = Omit<ComponentProps<typeof Button>, 'onClick'> & {
  /** Controlled pending state, e.g. for form submits. */
  loading?: boolean
  /** If this returns a promise the button manages its own pending state until it settles. */
  onClick?: (e: MouseEvent<HTMLButtonElement>) => unknown
}

/**
 * Every call-to-action uses this: spinner while pending, disabled so it can't be
 * double-submitted, and the label stays mounted (hidden) so the width never jumps.
 */
export function LoadingButton({ loading, onClick, disabled, className, children, ...props }: Props) {
  const [pending, setPending] = useState(false)
  const mounted = useRef(true)
  useEffect(() => {
    mounted.current = true
    return () => {
      mounted.current = false
    }
  }, [])

  const busy = loading ?? pending

  async function handleClick(e: MouseEvent<HTMLButtonElement>) {
    if (busy) return
    const result = onClick?.(e)
    if (result && typeof (result as Promise<unknown>).then === 'function') {
      setPending(true)
      try {
        await result
      } catch (err) {
        console.error(err) // callers show their own error UI; this just avoids an unhandled rejection
      } finally {
        if (mounted.current) setPending(false)
      }
    }
  }

  return (
    <Button
      {...props}
      aria-busy={busy}
      disabled={disabled || busy}
      onClick={handleClick}
      className={cn('relative', className)}
    >
      <span className={cn('inline-flex items-center gap-1.5', busy && 'invisible')}>{children}</span>
      {busy && (
        <Loader2
          data-testid="button-spinner"
          aria-hidden="true"
          className="absolute size-4 animate-spin motion-reduce:animate-none"
        />
      )}
    </Button>
  )
}
