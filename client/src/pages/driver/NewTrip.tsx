import { useQuery, useQueryClient } from '@tanstack/react-query'
import { ArrowLeft, MapPin } from 'lucide-react'
import { useRef, useState, type FormEvent } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import type { Car } from '@/components/admin/CarFormDialog'
import { ClientPicker, type ClientOption } from '@/components/ClientPicker'
import { DestinationInput, type Place } from '@/components/DestinationInput'
import { DestinationMap } from '@/components/DestinationMap'
import { CarPhoto } from '@/components/CarPhoto'
import { MapPicker, MapUnavailable, SafeMap } from '@/components/SafeMap'
import { LoadingButton } from '@/components/LoadingButton'
import { NavButton } from '@/components/NavButton'
import { PageHeader } from '@/components/PageHeader'
import { PlateChip } from '@/components/PlateChip'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Skeleton } from '@/components/ui/skeleton'
import { Textarea } from '@/components/ui/textarea'
import { api, ApiError, type Paginated } from '@/lib/api'
import { usePhone } from '@/lib/useMediaQuery'

function today() {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

const num = (s: string) => (s.trim() === '' ? undefined : Number(s))

/** A titled group of fields: a heading over a rule, as in the design. */
function Section({ title, hint, children }: { title: string; hint?: string; children: React.ReactNode }) {
  return (
    <section className="space-y-4">
      <div className="flex items-baseline justify-between gap-3 border-b-2 border-foreground pb-2 md:border-b md:border-border">
        <h2 className="text-lg font-semibold">{title}</h2>
        {hint && <span className="text-sm text-muted-foreground">{hint}</span>}
      </div>
      {children}
    </section>
  )
}

function Field({ id, label, children }: { id: string; label: string; children: React.ReactNode }) {
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id}>{label}</Label>
      {children}
    </div>
  )
}

export default function NewTrip() {
  const phone = usePhone()
  const [params] = useSearchParams()
  const carId = params.get('car')
  const navigate = useNavigate()
  const qc = useQueryClient()

  const { data, isPending } = useQuery({
    queryKey: ['cars-available'],
    queryFn: () => api<Paginated<Car>>('/api/cars/available?pageSize=100'),
  })
  const car = data?.items.find((c) => c._id === carId)

  async function pickOnMap(p: { lat: number; lon: number }) {
    pinned.current = true
    const fallback = `Pinned location ${p.lat.toFixed(5)}, ${p.lon.toFixed(5)}`
    setPlace({ ...p, label: fallback })
    setF((s) => ({ ...s, destination: fallback }))
    // Name the spot. If the lookup is down the coordinates label stays, so the pin is never lost.
    try {
      const { label } = await api<{ label: string | null }>(
        `/api/places/reverse?${new URLSearchParams({ lat: String(p.lat), lon: String(p.lon) })}`,
      )
      if (!label) return
      setPlace((cur) => (cur && cur.lat === p.lat && cur.lon === p.lon ? { ...cur, label } : cur))
      setF((s) => (s.destination === fallback ? { ...s, destination: label } : s))
    } catch {
      /* keep the coordinates label */
    }
  }

  const [client, setClient] = useState<ClientOption | null>(null)
  const [f, setF] = useState({
    date: today(),
    jobNumber: '',
    description: '',
    destination: '',
    fuelMileage: '',
    fuelAmount: '',
    fuelLitres: '',
    l1s: '',
    l1e: '',
    l2s: '',
    l2e: '',
    start: '',
    end: '',
  })
  const [place, setPlace] = useState<Place | null>(null)
  const [picking, setPicking] = useState(false)
  // Where the driver was when they asked for the route: saved with the trip so the route can be drawn later.
  const [origin, setOrigin] = useState<{ lat: number; lon: number } | null>(null)
  // A pin the driver placed on the map is deliberate: editing the address text afterwards must not throw it away.
  const pinned = useRef(false)
  const [error, setError] = useState<string | null>(null)
  const [conflict, setConflict] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF((s) => ({ ...s, [k]: e.target.value }))

  if (isPending) {
    return (
      <div role="status" aria-label="Loading" className="max-w-3xl space-y-3">
        <Skeleton className="h-10 w-1/2" />
        <Skeleton className="h-72 w-full" />
      </div>
    )
  }

  if (!car) {
    return (
      <Card className="max-w-md">
        <CardContent className="space-y-3 text-center">
          <p>That vehicle is no longer available.</p>
          <NavButton to="/vehicles">Choose another vehicle</NavButton>
        </CardContent>
      </Card>
    )
  }

  const startValue = f.start === '' ? car.currentMileage : Number(f.start)

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    setError(null)
    setConflict(false)
    if (!f.destination.trim()) return setError('Enter a destination')
    if (f.end.trim() === '') return setError('Enter the end mileage')
    const end = Number(f.end)
    if (!Number.isInteger(end) || !Number.isInteger(startValue)) return setError('Mileage must be a whole number')
    if (end < startValue) return setError('End mileage cannot be below start mileage')

    const legs = [
      { start: f.l1s, end: f.l1e },
      { start: f.l2s, end: f.l2e },
    ].filter((l) => l.start || l.end)
    if (legs.some((l) => !l.start || !l.end)) return setError('Give both a start and end time for each leg you fill in')

    const fuel = { mileage: num(f.fuelMileage), amount: num(f.fuelAmount), litres: num(f.fuelLitres) }
    const hasFuel = Object.values(fuel).some((v) => v !== undefined)

    setSubmitting(true)
    try {
      await api('/api/trips', {
        method: 'POST',
        body: {
          carId: car!._id,
          clientId: client?._id,
          jobNumber: num(f.jobNumber),
          description: f.description.trim() || undefined,
          destination: f.destination.trim(),
          location: place ? { lat: place.lat, lon: place.lon } : undefined,
          origin: place && origin ? origin : undefined,
          fuel: hasFuel ? fuel : undefined,
          legs: legs.length ? legs : undefined,
          startMileage: startValue,
          endMileage: end,
          date: f.date,
        },
      })
      await qc.invalidateQueries({ queryKey: ['trips-mine'] })
      navigate('/trips')
    } catch (err) {
      if (err instanceof ApiError && err.status === 409) {
        setConflict(true)
        void qc.invalidateQueries({ queryKey: ['cars-available'] })
      }
      setError(err instanceof ApiError ? err.message : 'Could not reach the server. Please try again.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <form onSubmit={onSubmit} noValidate className="max-w-3xl space-y-6">
      {phone && (
        <Link to="/vehicles" className="inline-flex items-center gap-1.5 text-muted-foreground hover:text-foreground">
          <ArrowLeft className="size-4" aria-hidden /> Change car
        </Link>
      )}
      <div className="flex items-center gap-4">
        <CarPhoto car={car} showPlate className="h-20 w-28 shrink-0 overflow-hidden rounded-lg object-cover max-md:hidden" />
        <PageHeader title="Record a journey">
          <span className="md:hidden">Odometer {car.currentMileage.toLocaleString()} km</span>
          <span className="max-md:hidden">
            You are using <span className="font-medium text-foreground">{car.name}</span> <span className="font-mono">{car.plate}</span>
          </span>
        </PageHeader>
      </div>
      {phone && (
        <div className="flex items-center gap-4">
          <PlateChip plate={car.plate} spaced className="px-3 py-1.5 text-lg" />
          <p className="min-w-0 truncate text-lg font-semibold">{car.name}</p>
        </div>
      )}

      <Section title="Where to">
        <Field id="dest" label="Destination">
          <div className="space-y-3">
            <DestinationInput
              id="dest"
              value={f.destination}
              onChange={(destination) => setF((s) => ({ ...s, destination }))}
              onPlace={(p) => {
                if (p === null && pinned.current) return
                pinned.current = false
                setPlace(p)
              }}
            />
            <div className="flex flex-wrap gap-2">
              <Button type="button" variant="outline" size="sm" aria-expanded={picking} onClick={() => setPicking((v) => !v)}>
                <MapPin /> {picking ? 'Done choosing' : place ? 'Move pin on map' : 'Choose on map'}
              </Button>
              {place && pinned.current && !picking && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    pinned.current = false
                    setPlace(null)
                  }}
                >
                  Remove pin
                </Button>
              )}
            </div>
            {picking && (
              <div className="space-y-2">
                <SafeMap height="h-64 sm:h-80" fallback={<MapUnavailable label="You can still type the destination above." />}>
                  <MapPicker value={place} onPick={pickOnMap} />
                </SafeMap>
                <p className="text-sm text-muted-foreground">
                  Tap the map to drop a pin, then drag it to adjust. The address is filled in for you.
                </p>
              </div>
            )}
            {place && !picking && (
              <DestinationMap
                place={place}
                onOrigin={setOrigin}
                onUseDistance={(km) => setF((s) => ({ ...s, end: String(startValue + Math.round(km)) }))}
              />
            )}
          </div>
        </Field>

        <ClientPicker value={client} onChange={setClient} />

        <div className="grid gap-4 sm:grid-cols-2">
          <Field id="date" label="Date">
            <Input id="date" type="date" value={f.date} onChange={set('date')} />
          </Field>
          <Field id="job" label="Job number">
            <Input id="job" inputMode="numeric" value={f.jobNumber} onChange={set('jobNumber')} className="font-mono" />
          </Field>
        </div>
        <Field id="desc" label="Description">
          <Textarea id="desc" value={f.description} onChange={set('description')} />
        </Field>
      </Section>

      <Section title="Mileage">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field id="sm" label="Start mileage">
            <Input
              id="sm"
              type="number"
              value={f.start === '' ? car.currentMileage : f.start}
              onChange={set('start')}
              className="font-mono"
            />
          </Field>
          <Field id="em" label="End mileage">
            <Input id="em" type="number" value={f.end} onChange={set('end')} className="font-mono" />
          </Field>
        </div>

        <p className="flex items-center justify-between rounded-lg bg-muted px-4 py-3 text-muted-foreground">
          Distance
          <span className="font-mono text-foreground">
            {f.end.trim() === '' || Number.isNaN(Number(f.end)) ? (
              <span className="font-sans text-muted-foreground">Enter the end mileage</span>
            ) : (
              `${(Number(f.end) - startValue).toLocaleString()} km`
            )}
          </span>
        </p>
      </Section>

      <Section title="Journey times">
        <div className="grid grid-cols-2 gap-4">
          <Field id="l1s" label="First leg start">
            <Input id="l1s" type="time" value={f.l1s} onChange={set('l1s')} />
          </Field>
          <Field id="l1e" label="First leg end">
            <Input id="l1e" type="time" value={f.l1e} onChange={set('l1e')} />
          </Field>
          <Field id="l2s" label="Second leg start">
            <Input id="l2s" type="time" value={f.l2s} onChange={set('l2s')} />
          </Field>
          <Field id="l2e" label="Second leg end">
            <Input id="l2e" type="time" value={f.l2e} onChange={set('l2e')} />
          </Field>
        </div>
      </Section>

      <Section title="Fuelling" hint="If you refuelled">
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
          <div className="grid gap-4 sm:grid-cols-3">
            <Field id="fm" label="Fuel odometer">
              <Input id="fm" inputMode="numeric" value={f.fuelMileage} onChange={set('fuelMileage')} className="font-mono" />
            </Field>
            <Field id="fa" label="Fuel amount">
              <Input id="fa" inputMode="decimal" value={f.fuelAmount} onChange={set('fuelAmount')} className="font-mono" />
            </Field>
            <Field id="fl" label="Litres">
              <Input id="fl" inputMode="decimal" value={f.fuelLitres} onChange={set('fuelLitres')} className="font-mono" />
            </Field>
          </div>
        </div>
      </Section>

      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
      <div className="flex flex-wrap gap-3">
        <LoadingButton
          type="submit"
          loading={submitting}
          size="lg"
          className="max-md:sticky max-md:bottom-24 max-md:z-10 max-md:h-14 max-md:w-full max-md:rounded-full max-md:shadow-lg"
        >
          Record trip
        </LoadingButton>
        {conflict && (
          <NavButton type="button" variant="outline" size="lg" to="/vehicles">
            Choose another vehicle
          </NavButton>
        )}
      </div>
    </form>
  )
}
