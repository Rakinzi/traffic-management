import { Calendar } from 'lucide-react'
import { useRef } from 'react'
import { Label } from '@/components/ui/label'
import { formatDay } from '@/lib/format'

/**
 * A date that reads "1 Dec 2026" whatever the browser's locale, with the calendar opening on a click anywhere on it.
 * Underneath is a real date input, so keyboard entry and screen readers work as usual.
 */
export function DateField({ id, label, value, onChange }: { id: string; label: string; value: string; onChange: (value: string) => void }) {
  const input = useRef<HTMLInputElement>(null)
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id} className="font-normal text-muted-foreground">
        {label}
      </Label>
      <div className="relative">
        <input
          ref={input}
          id={id}
          type="date"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onClick={() => {
            try {
              input.current?.showPicker()
            } catch {
              /* some browsers only open it from the calendar icon */
            }
          }}
          className="peer absolute inset-0 z-10 cursor-pointer opacity-0"
        />
        <div
          aria-hidden="true"
          className="flex h-11 w-full sm:min-w-44 items-center justify-between gap-3 rounded-lg border bg-card px-3 text-sm peer-focus-visible:ring-2 peer-focus-visible:ring-ring"
        >
          {value ? formatDay(`${value}T00:00:00Z`) : 'Choose a date'}
          <Calendar className="size-4 text-muted-foreground" />
        </div>
      </div>
    </div>
  )
}
