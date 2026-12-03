const numbers = new Intl.NumberFormat('en-GB')

export const km = (n: number) => `${numbers.format(n)} km`

/** "02 Dec", read in UTC because trip dates are stored as UTC days. */
export const shortDate = (iso: string) =>
  new Date(iso).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', timeZone: 'UTC' })

export const dateTime = (iso: string) =>
  new Date(iso).toLocaleString('en-GB', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })

export function changeLabel(current: number, previous: number): string {
  if (previous === 0) return current === 0 ? 'No trips yet' : 'No trips last month'
  const pct = Math.round(((current - previous) / previous) * 100)
  if (pct === 0) return 'Same as last month'
  return `${pct > 0 ? 'Up' : 'Down'} ${Math.abs(pct)}% on last month`
}

/** "20 Nov 2026", read in UTC for the same reason as shortDate. */
export const formatDay = (iso: string) =>
  new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' })
