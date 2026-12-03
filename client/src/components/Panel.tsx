import type { ReactNode } from 'react'

/** A titled section with a border. Not a card: it is never nested and carries no shadow. */
export function Panel({
  title,
  subtitle,
  action,
  children,
}: {
  title: string
  subtitle?: string
  action?: ReactNode
  children: ReactNode
}) {
  return (
    <section aria-label={title} className="rounded-xl border bg-card max-md:rounded-none max-md:border-0 max-md:bg-transparent">
      <header className="flex items-start justify-between gap-3 px-4 pt-4 pb-2 max-md:mb-3 max-md:items-center max-md:border-b max-md:px-0 max-md:pt-0 max-md:pb-3 sm:px-5">
        <div>
          <h2 className="text-base font-semibold">{title}</h2>
          {subtitle && <p className="text-sm text-muted-foreground">{subtitle}</p>}
        </div>
        {action}
      </header>
      <div className="px-4 pb-4 max-md:px-0 sm:px-5">{children}</div>
    </section>
  )
}
