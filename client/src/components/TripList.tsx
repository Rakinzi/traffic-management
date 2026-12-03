import { TripRow } from '@/components/TripRow'
import type { Trip } from '@/components/TripDetail'
import { dayHeading } from '@/lib/format'

/** Trips grouped under a heading for each day, in the order given (the server sends newest first). */
export function TripList({
  trips,
  detail,
  onOpen,
}: {
  trips: Trip[]
  detail: (trip: Trip) => React.ReactNode
  onOpen: (trip: Trip) => void
}) {
  const groups: { key: string; date: string; trips: Trip[] }[] = []
  for (const t of trips) {
    const key = new Date(t.date).toISOString().slice(0, 10)
    const last = groups[groups.length - 1]
    if (last?.key === key) last.trips.push(t)
    else groups.push({ key, date: t.date, trips: [t] })
  }
  return (
    <div className="space-y-8">
      {groups.map((g) => {
        const heading = dayHeading(g.date)
        return (
          <section key={g.key} aria-label={heading}>
            <h2 className="border-b border-foreground pb-3 text-sm font-semibold">{heading}</h2>
            <ul className="divide-y">
              {g.trips.map((t) => (
                <li key={t._id}>
                  <TripRow trip={t} detail={detail(t)} onOpen={onOpen} />
                </li>
              ))}
            </ul>
          </section>
        )
      })}
      <p className="text-sm text-muted-foreground">Newest first</p>
    </div>
  )
}
