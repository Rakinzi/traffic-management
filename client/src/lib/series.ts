import { MONTHS, shortDate } from '@/lib/format'
import type { Bar } from '@/components/BarChart'

export interface DayPoint {
  date: string
  distance: number
  trips: number
}
export interface MonthPoint {
  month: string
  distance: number
  trips: number
}

const utc = (iso: string, opts: Intl.DateTimeFormatOptions) =>
  new Date(iso).toLocaleDateString('en-GB', { ...opts, timeZone: 'UTC' })

/** One bar per day. Only the 1st and every 5th day get an axis label so a month fits on a phone. */
export function dayBars(daily: DayPoint[]): Bar[] {
  return daily.map((d) => {
    const day = Number(d.date.slice(8))
    return {
      key: d.date,
      name: shortDate(d.date),
      tick: day === 1 || day % 5 === 0 ? String(day) : '',
      value: d.distance,
    }
  })
}

export function monthBars(monthly: MonthPoint[]): Bar[] {
  return monthly.map((m) => ({
    key: m.month,
    name: utc(`${m.month}-01`, { month: 'long', year: 'numeric' }),
    tick: MONTHS[Number(m.month.slice(5)) - 1],
    value: m.distance,
  }))
}
