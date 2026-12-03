import { useRef, useState, type FormEvent } from 'react'
import { CarPhotoManager, MAX_PHOTOS } from '@/components/admin/CarPhotoManager'
import type { CarPhotoRef } from '@/components/CarGallery'
import { LoadingButton } from '@/components/LoadingButton'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { api, ApiError } from '@/lib/api'

export interface Car {
  _id: string
  name: string
  plate: string
  currentMileage: number
  isActive: boolean
  /** Present while the car has a cover photo; changes whenever the cover does. */
  imageVersion?: number
  photos?: CarPhotoRef[]
}

const ACCEPTED = ['image/jpeg', 'image/png', 'image/webp']
const MAX_BYTES = 12 * 1024 * 1024

export function CarFormDialog({
  car,
  open,
  onOpenChange,
  onDone,
}: {
  car: Car | null
  open: boolean
  onOpenChange: (open: boolean) => void
  onDone: () => void
}) {
  const [name, setName] = useState(car?.name ?? '')
  const [plate, setPlate] = useState(car?.plate ?? '')
  const [mileage, setMileage] = useState(String(car?.currentMileage ?? 0))
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const [photos, setPhotos] = useState<CarPhotoRef[]>(car?.photos ?? [])
  const [staged, setStaged] = useState<File[]>([])
  const [busy, setBusy] = useState(false)
  // Once the car exists, a retry after a failed photo upload must not create it a second time.
  const savedId = useRef<string | null>(car?._id ?? null)

  const fail = (err: unknown) => (err instanceof ApiError ? err.message : 'could not reach the server')

  async function addPhotos(chosen: File[]) {
    setError(null)
    const bad = chosen.find((f) => !ACCEPTED.includes(f.type) || f.size > MAX_BYTES)
    if (bad) return setError(!ACCEPTED.includes(bad.type) ? 'Use a JPEG, PNG or WebP photo.' : 'That photo is over 12 MB. Choose a smaller one.')
    const room = MAX_PHOTOS - photos.length - staged.length
    const files = chosen.slice(0, Math.max(room, 0))
    if (files.length < chosen.length) setError(`A car can have up to ${MAX_PHOTOS} photos.`)
    if (!files.length) return
    if (!savedId.current) return setStaged((s) => [...s, ...files])
    setBusy(true)
    try {
      for (const f of files) setPhotos((await api<Car>(`/api/cars/${savedId.current}/photos`, { method: 'POST', body: f })).photos ?? [])
      onDone()
    } catch (err) {
      onDone()
      setError(`A photo was not added: ${fail(err)}`)
    } finally {
      setBusy(false)
    }
  }

  async function changePhotos(request: () => Promise<Car>) {
    setError(null)
    setBusy(true)
    try {
      setPhotos((await request()).photos ?? [])
      onDone()
    } catch (err) {
      setError(`Could not change the photos: ${fail(err)}`)
    } finally {
      setBusy(false)
    }
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    setError(null)
    const currentMileage = Number(mileage)
    if (!Number.isInteger(currentMileage) || currentMileage < 0) return setError('Mileage must be a whole number')
    setSaving(true)
    try {
      if (!savedId.current) {
        const created = await api<{ _id: string }>('/api/cars', { method: 'POST', body: { name, plate, currentMileage } })
        savedId.current = created._id
      } else {
        await api(`/api/cars/${savedId.current}`, { method: 'PATCH', body: { name, plate, currentMileage } })
      }
      // Photos chosen before the car existed go up now, in the order they were chosen (the first becomes the cover).
      for (const file of staged) {
        try {
          await api(`/api/cars/${savedId.current}/photos`, { method: 'POST', body: file })
        } catch (err) {
          onDone()
          return setError(`The car was saved, but a photo was not: ${fail(err)}`)
        }
        // Drop it from the staged list as it goes up, so a retry only sends what is left.
        setStaged((s) => s.slice(1))
      }
      onDone()
      onOpenChange(false)
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not reach the server. Please try again.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <form onSubmit={onSubmit} className="space-y-4" noValidate>
          <DialogHeader>
            <DialogTitle>{car ? `Edit ${car.name}` : 'Add a car'}</DialogTitle>
            <DialogDescription>
              {car ? 'Correct the details or the odometer reading.' : 'New cars are active straight away.'}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-1.5">
            <Label htmlFor="car-name">Name</Label>
            <Input id="car-name" value={name} onChange={(e) => setName(e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="car-plate">Plate</Label>
            <Input id="car-plate" value={plate} onChange={(e) => setPlate(e.target.value)} className="font-mono uppercase" />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="car-mileage">Current mileage (km)</Label>
            <Input id="car-mileage" inputMode="numeric" value={mileage} onChange={(e) => setMileage(e.target.value)} className="font-mono" />
          </div>
          <CarPhotoManager
            carId={savedId.current}
            photos={photos}
            staged={staged}
            busy={busy}
            onAdd={addPhotos}
            onRemove={(p) => changePhotos(() => api<Car>(`/api/cars/${savedId.current}/photos/${p._id}`, { method: 'DELETE' }))}
            onMakeCover={(p) => changePhotos(() => api<Car>(`/api/cars/${savedId.current}/photos/${p._id}/cover`, { method: 'PATCH' }))}
            onRemoveStaged={(i) => setStaged((s) => s.filter((_, k) => k !== i))}
          />
          {error && (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          )}
          <DialogFooter>
            <LoadingButton type="submit" loading={saving}>
              {car ? 'Save changes' : 'Add car'}
            </LoadingButton>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
