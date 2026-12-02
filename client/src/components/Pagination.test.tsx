import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Pagination, pageItems } from './Pagination'

describe('pageItems', () => {
  it('shows every page when there are few', () => {
    expect(pageItems(2, 5)).toEqual([1, 2, 3, 4, 5])
  })
  it('collapses the middle with ellipses around the current page', () => {
    expect(pageItems(1, 20)).toEqual([1, 2, 3, '…', 20])
    expect(pageItems(10, 20)).toEqual([1, '…', 9, 10, 11, '…', 20])
    expect(pageItems(20, 20)).toEqual([1, '…', 18, 19, 20])
  })
})

describe('Pagination', () => {
  it('renders nothing for a single page', () => {
    const { container } = render(<Pagination page={1} total={5} pageSize={20} onPage={() => {}} />)
    expect(container).toBeEmptyDOMElement()
  })

  it('marks the current page, jumps to a page, and disables Previous on page 1', async () => {
    const onPage = vi.fn()
    render(<Pagination page={1} total={100} pageSize={20} onPage={onPage} />)
    expect(screen.getByRole('button', { name: 'Previous' })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Page 1' })).toHaveAttribute('aria-current', 'page')
    expect(screen.getByText('100 total')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Page 4' }))
    expect(onPage).toHaveBeenCalledWith(4)
    await userEvent.click(screen.getByRole('button', { name: 'Next' }))
    expect(onPage).toHaveBeenCalledWith(2)
  })
})
