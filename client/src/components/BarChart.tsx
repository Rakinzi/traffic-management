import { useState } from 'react'
import { cn } from '@/lib/utils'

export interface Bar {
  key: string
  /** Full name for the tooltip and table, e.g. "2 Dec". */
  name: string
  /** Short x-axis label; leave empty to skip it on crowded axes. */
  tick: string
  value: number
}

/** Round the axis top up to 1, 2, 2.5, 4 or 5 times a power of ten. */
export function niceMax(max: number): number {
  if (max <= 0) return 1
  const pow = 10 ** Math.floor(Math.log10(max))
  const n = max / pow
  const step = [1, 2, 2.5, 4, 5, 10].find((s) => n <= s) ?? 10
  return step * pow
}

export function compact(n: number): string {
  return n >= 1000 ? `${Number((n / 1000).toFixed(1))}K` : String(n)
}

/**
 * One-series column chart. The emphasised bar (the peak, or the latest period) is red and directly labelled;
 * everything else is neutral. The plot is decorative for assistive tech: the table view carries every value.
 */
export function BarChart({
  title,
  bars,
  unit,
  emphasis,
  empty = 'Nothing to chart yet.',
  className,
}: {
  title: string
  bars: Bar[]
  unit: string
  emphasis: 'peak' | 'last'
  empty?: string
  className?: string
}) {
  const [active, setActive] = useState<number | null>(null)
  const peak = Math.max(0, ...bars.map((b) => b.value))
  if (peak === 0) return <p className="py-6 text-sm text-muted-foreground">{empty}</p>

  const top = niceMax(peak)
  const emphasised = emphasis === 'peak' ? bars.findIndex((b) => b.value === peak) : bars.length - 1
  const ticks = [top, top / 2, 0]
  const fmt = (n: number) => `${n.toLocaleString('en-GB')} ${unit}`

  return (
    <figure className={className}>
      <div className="flex gap-2" aria-hidden="true">
        <div className="relative w-9 shrink-0 text-right text-xs text-muted-foreground tabular-nums">
          {ticks.map((t, i) => (
            <span key={t} className="absolute right-0 -translate-y-1/2" style={{ top: `${i * 50}%` }}>
              {compact(t)}
            </span>
          ))}
        </div>
        <div className="min-w-0 flex-1">
          <div className="relative h-44 sm:h-52">
            {ticks.map((t, i) => (
              <div key={t} className="absolute inset-x-0 border-t border-border" style={{ top: `${i * 50}%` }} />
            ))}
            <div className="relative flex h-full items-end" onPointerLeave={() => setActive(null)}>
              {bars.map((b, i) => {
                const em = i === emphasised
                const align = i < 2 ? 'left-0' : i > bars.length - 3 ? 'right-0' : 'left-1/2 -translate-x-1/2'
                return (
                  <div
                    key={b.key}
                    data-testid={`slot-${b.key}`}
                    className="relative flex h-full min-w-0 flex-1 items-end justify-center px-px"
                    onPointerEnter={() => setActive(i)}
                    onPointerDown={() => setActive(i)}
                  >
                    {em && (
                      <span
                        data-testid="peak-label"
                        className="absolute left-1/2 -translate-x-1/2 whitespace-nowrap text-xs font-medium tabular-nums"
                        style={{ bottom: `calc(${(b.value / top) * 100}% + 4px)` }}
                      >
                        {fmt(b.value)}
                      </span>
                    )}
                    <div
                      data-emphasis={em}
                      className={cn(
                        'w-full max-w-6 rounded-t-[4px] transition-opacity duration-150',
                        em ? 'bg-primary' : 'bg-muted-foreground',
                        active === i && 'opacity-80',
                      )}
                      style={{ height: `${(b.value / top) * 100}%` }}
                    />
                    {active === i && (
                      <div
                        role="tooltip"
                        className={cn(
                          'pointer-events-none absolute z-10 whitespace-nowrap rounded-md border bg-popover px-2 py-1 text-xs shadow-md',
                          align,
                        )}
                        style={{ bottom: `calc(${(b.value / top) * 100}% + 6px)` }}
                      >
                        <span className="block font-medium text-foreground tabular-nums">{fmt(b.value)}</span>
                        <span className="text-muted-foreground">{b.name}</span>
                      </div>
                    )}
                  </div>
                )
              })}
            </div>
          </div>
          <div className="relative mt-1.5 flex h-4 text-xs text-muted-foreground">
            {bars.map((b) => (
              <div key={b.key} className="relative min-w-0 flex-1">
                {b.tick && <span className="absolute left-1/2 -translate-x-1/2 whitespace-nowrap">{b.tick}</span>}
              </div>
            ))}
          </div>
        </div>
      </div>

      <details className="mt-3 text-sm">
        <summary className="inline-flex min-h-8 cursor-pointer items-center text-muted-foreground underline-offset-4 hover:text-foreground hover:underline">
          View as table
        </summary>
        <div className="mt-2 max-h-64 overflow-auto rounded-lg border">
          <table className="w-full text-left">
            <caption className="sr-only">{title}</caption>
            <thead className="sticky top-0 bg-card">
              <tr className="border-b">
                <th scope="col" className="px-3 py-2 font-medium">
                  Period
                </th>
                <th scope="col" className="px-3 py-2 text-right font-medium">
                  Distance
                </th>
              </tr>
            </thead>
            <tbody>
              {bars.map((b) => (
                <tr key={b.key} className="border-b last:border-0">
                  <td className="px-3 py-1.5">{b.name}</td>
                  <td className="px-3 py-1.5 text-right font-mono tabular-nums">{fmt(b.value)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </figure>
  )
}
