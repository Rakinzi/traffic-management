import { dayBars, monthBars } from './series'

describe('dayBars', () => {
  const daily = Array.from({ length: 31 }, (_, i) => ({
    date: `2026-12-${String(i + 1).padStart(2, '0')}`,
    distance: i,
    trips: 0,
  }))
  it('names each day in UTC and ticks the 1st and every 5th day', () => {
    const bars = dayBars(daily)
    expect(bars[1].name).toBe('2 Dec')
    expect(bars.filter((b) => b.tick).map((b) => b.tick)).toEqual(['1', '5', '10', '15', '20', '25', '30'])
    expect(bars[4].value).toBe(4)
  })
})

describe('monthBars', () => {
  it('names months in full and ticks with the short name', () => {
    const bars = monthBars([
      { month: '2026-07', distance: 10, trips: 1 },
      { month: '2026-12', distance: 20, trips: 2 },
    ])
    expect(bars[0]).toMatchObject({ key: '2026-07', name: 'July 2026', tick: 'Jul', value: 10 })
    expect(bars[1].name).toBe('December 2026')
  })
})
