import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { BarChart, compact, niceMax } from './BarChart'

const bars = [
  { key: 'a', name: '1 Dec', tick: '1', value: 40 },
  { key: 'b', name: '2 Dec', tick: '', value: 240 },
  { key: 'c', name: '3 Dec', tick: '3', value: 0 },
]

describe('niceMax and compact', () => {
  it('rounds the axis top to a clean number', () => {
    expect(niceMax(240)).toBe(250)
    expect(niceMax(900)).toBe(1000)
    expect(niceMax(3)).toBe(4)
    expect(niceMax(0)).toBe(1)
  })
  it('compacts thousands', () => {
    expect(compact(0)).toBe('0')
    expect(compact(950)).toBe('950')
    expect(compact(1000)).toBe('1K')
    expect(compact(12500)).toBe('12.5K')
  })
})

describe('BarChart', () => {
  it('gives every value in a table view', () => {
    render(<BarChart title="Distance by day" bars={bars} unit="km" emphasis="peak" />)
    const rows = within(screen.getByRole('table')).getAllByRole('row')
    expect(rows).toHaveLength(4)
    expect(rows[2]).toHaveTextContent('2 Dec')
    expect(rows[2]).toHaveTextContent('240 km')
  })

  it('emphasises only the peak bar and labels it directly', () => {
    render(<BarChart title="Distance by day" bars={bars} unit="km" emphasis="peak" />)
    const marked = document.querySelectorAll('[data-emphasis="true"]')
    expect(marked).toHaveLength(1)
    expect(screen.getByTestId('peak-label')).toHaveTextContent('240 km')
  })

  it('can emphasise the latest period instead', () => {
    render(<BarChart title="By month" bars={bars} unit="km" emphasis="last" />)
    expect(document.querySelectorAll('[data-emphasis="true"]')).toHaveLength(1)
    expect(screen.queryByTestId('peak-label')).toBeInTheDocument()
  })

  it('shows a tooltip with the value first when hovering a column', async () => {
    render(<BarChart title="Distance by day" bars={bars} unit="km" emphasis="peak" />)
    await userEvent.hover(screen.getByTestId('slot-a'))
    const tip = screen.getByRole('tooltip', { hidden: true })
    expect(tip).toHaveTextContent('40 km')
    expect(tip).toHaveTextContent('1 Dec')
  })

  it('shows an empty message instead of a flat chart when there is nothing to plot', () => {
    render(<BarChart title="Distance by day" bars={bars.map((b) => ({ ...b, value: 0 }))} unit="km" emphasis="peak" empty="No trips yet." />)
    expect(screen.getByText('No trips yet.')).toBeInTheDocument()
    expect(screen.queryByTestId('slot-a')).not.toBeInTheDocument()
  })
})
