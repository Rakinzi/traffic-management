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

const LONG_MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']

/** "Today, 3 December 2026", "Yesterday, 2 December 2026", otherwise "Thursday, 26 November 2026". UTC days, like the trip dates. */
export function dayHeading(iso: string, now: Date = new Date()): string {
  const d = new Date(iso)
  const date = `${d.getUTCDate()} ${LONG_MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}`
  const days = Math.floor(now.getTime() / 86_400_000) - Math.floor(d.getTime() / 86_400_000)
  if (days === 0) return `Today, ${date}`
  if (days === 1) return `Yesterday, ${date}`
  return `${WEEKDAYS[d.getUTCDay()]}, ${date}`
}

/** "1 to 3 December 2026", "28 Nov to 3 Dec 2026", or the single day, from two YYYY-MM-DD dates. */
export function rangeLabel(from: string, to: string): string {
  const [fy, fm, fd] = from.split('-').map(Number)
  const [ty, tm, td] = to.split('-').map(Number)
  if (from === to) return `${td} ${LONG_MONTHS[tm - 1]} ${ty}`
  if (fy === ty && fm === tm) return `${fd} to ${td} ${LONG_MONTHS[tm - 1]} ${ty}`
  if (fy === ty) return `${fd} ${MONTHS[fm - 1]} to ${td} ${MONTHS[tm - 1]} ${ty}`
  return `${fd} ${MONTHS[fm - 1]} ${fy} to ${td} ${MONTHS[tm - 1]} ${ty}`
}
