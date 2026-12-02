import { useEffect, useRef, useState } from 'react'
import { Input } from '@/components/ui/input'
import { api } from '@/lib/api'
import { cn } from '@/lib/utils'

interface Place {
  label: string
}

/**
 * Free-text destination with optional OpenStreetMap suggestions. Typing always works; if place search is
 * down or finds nothing, the field simply behaves like a normal input.
 */
export function DestinationInput({
  id,
  value,
  onChange,
  debounceMs = 400,
}: {
  id: string
  value: string
  onChange: (value: string) => void
  debounceMs?: number
}) {
  const [items, setItems] = useState<Place[]>([])
  const [active, setActive] = useState(-1)
  const typed = useRef(false)
  const listId = `${id}-places`

  useEffect(() => {
    const q = value.trim()
    // Only search for what the person typed, not for a value we filled in from a suggestion.
    if (!typed.current || q.length < 3) {
      setItems([])
      return
    }
    let stale = false
    const t = setTimeout(async () => {
      try {
        const res = await api<{ items: Place[] }>(`/api/places?${new URLSearchParams({ q })}`)
        if (!stale) {
          setItems(res.items)
          setActive(-1)
        }
      } catch {
        if (!stale) setItems([])
      }
    }, debounceMs)
    return () => {
      stale = true
      clearTimeout(t)
    }
  }, [value, debounceMs])

  const pick = (p: Place) => {
    typed.current = false
    setItems([])
    onChange(p.label)
  }
  const open = items.length > 0

  return (
    <div className="relative">
      <Input
        id={id}
        value={value}
        autoComplete="off"
        role="combobox"
        aria-expanded={open}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={active >= 0 ? `${listId}-${active}` : undefined}
        onChange={(e) => {
          typed.current = true
          onChange(e.target.value)
        }}
        onKeyDown={(e) => {
          if (!open) return
          if (e.key === 'ArrowDown') {
            e.preventDefault()
            setActive((a) => (a + 1) % items.length)
          } else if (e.key === 'ArrowUp') {
            e.preventDefault()
            setActive((a) => (a <= 0 ? items.length - 1 : a - 1))
          } else if (e.key === 'Enter' && active >= 0) {
            e.preventDefault()
            pick(items[active])
          } else if (e.key === 'Escape') {
            setItems([])
          }
        }}
      />
      {open && (
        <div className="absolute inset-x-0 top-full z-30 mt-1 overflow-hidden rounded-lg border bg-popover shadow-lg">
          <ul id={listId} role="listbox" aria-label="Suggested places">
            {items.map((p, i) => (
              <li
                key={p.label}
                id={`${listId}-${i}`}
                role="option"
                aria-selected={i === active}
                // mousedown keeps focus in the input so the pick is not lost to a blur.
                onMouseDown={(e) => {
                  e.preventDefault()
                  pick(p)
                }}
                className={cn('min-h-11 cursor-pointer px-3 py-2.5 text-sm', i === active ? 'bg-accent' : 'hover:bg-accent')}
              >
                {p.label}
              </li>
            ))}
          </ul>
          <p className="border-t px-3 py-1.5 text-xs text-muted-foreground">Place search by © OpenStreetMap contributors</p>
        </div>
      )}
    </div>
  )
}
