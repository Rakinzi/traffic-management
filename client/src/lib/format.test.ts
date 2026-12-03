import { changeLabel, dayHeading, formatDay, km, rangeLabel, relativeDay, shortDate } from './format'

describe('km', () => {
  it('groups thousands and appends the unit', () => {
    expect(km(99750)).toBe('99,750 km')
    expect(km(0)).toBe('0 km')
  })
})

describe('changeLabel', () => {
  it('says up or down with a rounded percentage', () => {
    expect(changeLabel(150, 100)).toBe('Up 50% on last month')
    expect(changeLabel(40, 100)).toBe('Down 60% on last month')
  })
  it('says same when unchanged', () => {
    expect(changeLabel(10, 10)).toBe('Same as last month')
  })
  it('does not divide by zero when there was no distance last month', () => {
    expect(changeLabel(25, 0)).toBe('No trips last month')
    expect(changeLabel(0, 0)).toBe('No trips yet')
  })
})

describe('dates read the same everywhere', () => {
  it('spells every month with three letters, September included', () => {
    expect(formatDay('2025-09-12T00:00:00.000Z')).toBe('12 Sep 2025')
    expect(shortDate('2025-09-02T00:00:00.000Z')).toBe('2 Sep')
    expect(formatDay('2026-12-02T23:30:00.000Z')).toBe('2 Dec 2026')
  })
})

describe('relativeDay', () => {
  const now = new Date('2026-12-10T15:00:00.000Z')
  it('says today, yesterday and days ago, then falls back to the date', () => {
    expect(relativeDay('2026-12-10T08:00:00.000Z', now)).toBe('today')
    expect(relativeDay('2026-12-09T23:00:00.000Z', now)).toBe('yesterday')
    expect(relativeDay('2026-12-07T08:00:00.000Z', now)).toBe('3 days ago')
    expect(relativeDay('2026-11-10T08:00:00.000Z', now)).toBe('30 days ago')
    expect(relativeDay('2026-11-01T08:00:00.000Z', now)).toBe('1 Nov 2026')
  })
})

describe('dayHeading', () => {
  const now = new Date('2026-12-03T10:00:00Z')
  it('says Today and Yesterday, then the weekday, with the month in full', () => {
    expect(dayHeading('2026-12-03T00:00:00.000Z', now)).toBe('Today, 3 December 2026')
    expect(dayHeading('2026-12-02T00:00:00.000Z', now)).toBe('Yesterday, 2 December 2026')
    expect(dayHeading('2026-11-26T00:00:00.000Z', now)).toBe('Thursday, 26 November 2026')
    expect(dayHeading('2025-09-12T00:00:00.000Z', now)).toBe('Friday, 12 September 2025')
  })
})

describe('rangeLabel', () => {
  it('writes the shortest clear range', () => {
    expect(rangeLabel('2026-12-01', '2026-12-03')).toBe('1 to 3 December 2026')
    expect(rangeLabel('2026-11-28', '2026-12-03')).toBe('28 Nov to 3 Dec 2026')
    expect(rangeLabel('2025-12-28', '2026-01-03')).toBe('28 Dec 2025 to 3 Jan 2026')
    expect(rangeLabel('2026-12-03', '2026-12-03')).toBe('3 December 2026')
  })
})
