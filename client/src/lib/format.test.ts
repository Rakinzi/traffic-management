import { changeLabel, km } from './format'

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
