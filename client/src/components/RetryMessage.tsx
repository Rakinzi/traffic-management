import { LoadingButton } from '@/components/LoadingButton'

/** A load error with a "Try again" that spins while the retry runs. */
export function RetryMessage({ children, onRetry }: { children: React.ReactNode; onRetry: () => unknown }) {
  return (
    <p role="alert" className="flex flex-wrap items-center gap-x-1 text-sm text-destructive">
      {children}
      <LoadingButton variant="link" className="h-auto p-0" onClick={onRetry}>
        Try again
      </LoadingButton>
    </p>
  )
}
