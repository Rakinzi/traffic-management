const numbers = new Intl.NumberFormat('en-GB')

export const km = (n: number) => `${numbers.format(n)} km`

export const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

// Built by hand, not with toLocaleDateString: some ICU versions spell September "Sept", which would make
// the same date read differently from one browser to the next. Read in UTC because trip dates are UTC days.
function parts(iso: string) {
  const d = new Date(iso)
  return { day: d.getUTCDate(), month: MONTHS[d.getUTCMonth()], year: d.getUTCFullYear() }
}

/** "2 Dec" */
export const shortDate = (iso: string) => {
  const { day, month } = parts(iso)
  return `${day} ${month}`
}

export const dateTime = (iso: string) =>
  new Date(iso).toLocaleString('en-GB', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })

export function changeLabel(current: number, previous: number): string {
  if (previous === 0) return current === 0 ? 'No trips yet' : 'No trips last month'
  const pct = Math.round(((current - previous) / previous) * 100)
  if (pct === 0) return 'Same as last month'
  return `${pct > 0 ? 'Up' : 'Down'} ${Math.abs(pct)}% on last month`
}

/** "20 Nov 2026" */
export const formatDay = (iso: string) => {
  const { day, month, year } = parts(iso)
  return `${day} ${month} ${year}`
}

/** "today", "yesterday", "3 days ago"; past a month it gives the date. Whole UTC days, like the trip dates. */
export const relativeDay = (iso: string, now: Date = new Date()) => {
  const day = (d: Date) => Math.floor(d.getTime() / 86_400_000)
  const days = day(now) - day(new Date(iso))
  if (days <= 0) return 'today'
  if (days === 1) return 'yesterday'
  if (days <= 30) return `${days} days ago`
  return formatDay(iso)
}
