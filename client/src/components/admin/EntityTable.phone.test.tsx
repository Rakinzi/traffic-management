import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { EntityTable } from './EntityTable'

interface Row {
  id: string
  name: string
  plate: string
  active: boolean
}

vi.mock('@/lib/api', () => ({
  api: vi.fn().mockResolvedValue({ items: [{ id: '1', name: 'Toyota Allex', plate: 'AEO 1234', active: true }], total: 1 }),
}))

function renderTable() {
  return render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <EntityTable<Row>
        queryKey="rows"
        endpoint="/api/rows"
        rowKey={(r) => r.id}
        columns={[
          { header: 'Name', cell: (r) => r.name },
          { header: 'Plate', cell: (r) => r.plate },
          { header: 'Status', cell: (r) => (r.active ? 'Active' : 'Inactive'), badge: true },
        ]}
        actions={(r) => <button>{`Deactivate ${r.name}`}</button>}
      />
    </QueryClientProvider>,
  )
}

describe('EntityTable on a phone', () => {
  beforeEach(() => {
    vi.stubGlobal('matchMedia', (query: string) => ({
      matches: true,
      media: query,
      addEventListener: () => {},
      removeEventListener: () => {},
    }))
  })
  afterEach(() => vi.unstubAllGlobals())

  it('lists rows as cards with the first column as title and actions kept', async () => {
    renderTable()
    expect(await screen.findByRole('list')).toBeInTheDocument()
    expect(screen.queryByRole('table')).not.toBeInTheDocument()
    expect(screen.getByRole('listitem')).toHaveTextContent('Toyota Allex')
    expect(screen.getByRole('listitem')).toHaveTextContent('AEO 1234')
    expect(screen.getByRole('listitem')).toHaveTextContent('Active')
    expect(screen.getByRole('button', { name: 'Deactivate Toyota Allex' })).toBeInTheDocument()
  })
})
