import type { ReactNode } from 'react'

/** The title block every page starts with. Optional actions sit on the right and wrap under the title on a phone. */
export function PageHeader({
  title,
  children,
  actions,
  count,
}: {
  title: string
  children?: ReactNode
  actions?: ReactNode
  count?: number
}) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-3">
      <div>
        <h1 className="flex items-center gap-3 text-2xl font-semibold">
          {title}
          {count !== undefined && (
            <span
              className="rounded-full border bg-card px-2.5 py-0.5 text-sm font-medium tabular-nums text-muted-foreground"
              aria-label={`${count} in total`}
            >
              {count}
            </span>
          )}
        </h1>
        {children && <p className="max-w-2xl text-sm text-muted-foreground">{children}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  )
}
