import { useQuery } from '@tanstack/react-query'
import { X } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { api, type Paginated } from '@/lib/api'

export interface ClientOption {
  _id: string
  name: string
}

/** Server-searched picker; there are ~90 clients, so no giant dropdown. */
export function ClientPicker({ value, onChange }: { value: ClientOption | null; onChange: (c: ClientOption | null) => void }) {
  const [text, setText] = useState('')
  const [q, setQ] = useState('')
  const [open, setOpen] = useState(false)

  useEffect(() => {
    const t = setTimeout(() => setQ(text.trim()), 250)
    return () => clearTimeout(t)
  }, [text])

  const { data, isFetching } = useQuery({
    queryKey: ['clients', q],
    queryFn: () => api<Paginated<ClientOption>>(`/api/clients?pageSize=20${q ? `&q=${encodeURIComponent(q)}` : ''}`),
    enabled: open && !value,
  })

  if (value) {
    return (
      <div className="space-y-1.5">
        <Label>Client</Label>
        <div className="flex items-center justify-between rounded-lg border px-3 py-1.5 text-sm">
          <span>{value.name}</span>
          <Button type="button" variant="ghost" size="icon-xs" aria-label="Clear client" onClick={() => onChange(null)}>
            <X />
          </Button>
        </div>
      </div>
    )
  }

  return (
    <div className="relative space-y-1.5">
      <Label htmlFor="client">Client</Label>
      <Input
        id="client"
        role="combobox"
        aria-expanded={open}
        aria-controls="client-options"
        autoComplete="off"
        placeholder="Search clients…"
        value={text}
        onFocus={() => setOpen(true)}
        onChange={(e) => {
          setText(e.target.value)
          setOpen(true)
        }}
        onKeyDown={(e) => e.key === 'Escape' && setOpen(false)}
      />
      {open && (
        <ul
          id="client-options"
          role="listbox"
          className="absolute z-20 mt-1 max-h-56 w-full overflow-auto rounded-lg border bg-popover p-1 text-sm shadow-md"
        >
          {isFetching && !data && <li className="px-2 py-1.5 text-muted-foreground">Searching…</li>}
          {data?.items.length === 0 && <li className="px-2 py-1.5 text-muted-foreground">No clients match.</li>}
          {data?.items.map((c) => {
            const pick = () => {
              onChange(c)
              setOpen(false)
              setText('')
            }
            return (
              <li
                key={c._id}
                role="option"
                aria-selected={false}
                tabIndex={0}
                className="cursor-pointer rounded-md px-2 py-1.5 hover:bg-muted focus-visible:bg-muted focus-visible:outline-none"
                onClick={pick}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault()
                    pick()
                  }
                }}
              >
                {c.name}
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}
