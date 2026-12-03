import { MoreHorizontal } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'

export interface MenuAction {
  label: string
  onSelect: () => void
  /** Takes access or availability away: shown in red. */
  danger?: boolean
}

/** The "⋯" on a phone row: the same actions the desktop row shows as buttons, in a menu that is easy to hit with a thumb. */
export function RowMenu({ name, actions }: { name: string; actions: MenuAction[] }) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button variant="ghost" size="icon" className="size-11 shrink-0 text-muted-foreground" aria-label={`Actions for ${name}`} />
        }
      >
        <MoreHorizontal aria-hidden="true" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-52">
        {actions.map((a) => (
          <DropdownMenuItem
            key={a.label}
            variant={a.danger ? 'destructive' : 'default'}
            className="min-h-11 px-3 text-base"
            onClick={a.onSelect}
          >
            {a.label}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
