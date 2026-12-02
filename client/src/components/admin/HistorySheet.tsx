import { useQuery } from '@tanstack/react-query'
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet'
import { Skeleton } from '@/components/ui/skeleton'
import { api } from '@/lib/api'

interface Entry {
  _id: string
  active: boolean
  reason?: string
  at: string
  changedBy?: { name: string } | null
}

export function HistorySheet({
  open,
  onOpenChange,
  title,
  endpoint,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  endpoint: string
}) {
  const { data, isPending, isError } = useQuery({
    queryKey: ['history', endpoint],
    queryFn: () => api<{ items: Entry[] }>(endpoint),
    enabled: open,
    gcTime: 0,
  })

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent>
        <SheetHeader>
          <SheetTitle>{title}</SheetTitle>
          <SheetDescription>Every deactivation and reactivation, newest first.</SheetDescription>
        </SheetHeader>
        <div className="space-y-3 px-4">
          {isPending ? (
            <div role="status" aria-label="Loading" className="space-y-3">
              {[0, 1, 2].map((i) => (
                <Skeleton key={i} className="h-14 w-full" />
              ))}
            </div>
          ) : isError ? (
            <p role="alert" className="text-sm text-destructive">
              Could not load the history.
            </p>
          ) : data.items.length === 0 ? (
            <p className="text-sm text-muted-foreground">No status changes yet.</p>
          ) : (
            <ol className="space-y-3">
              {data.items.map((h) => (
                <li key={h._id} className="rounded-lg border p-3 text-sm">
                  <p className="font-medium">{h.active ? 'Reactivated' : 'Deactivated'}</p>
                  <p className="text-muted-foreground">
                    {h.changedBy?.name ?? 'Unknown'} · {new Date(h.at).toLocaleString()}
                  </p>
                  {h.reason && <p className="mt-1">{h.reason}</p>}
                </li>
              ))}
            </ol>
          )}
        </div>
      </SheetContent>
    </Sheet>
  )
}
