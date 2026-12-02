import { ImagePlus, Trash2 } from 'lucide-react'
import { useEffect, useRef, useState, type FormEvent } from 'react'
import { CarPhoto } from '@/components/CarPhoto'
import { LoadingButton } from '@/components/LoadingButton'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { api, ApiError } from '@/lib/api'

export interface Car {
  _id: string
  name: string
  plate: string
  currentMileage: number
  isActive: boolean
  /** Present when the car has a photo; changes whenever the photo does. */
  imageVersion?: number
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
  const [photo, setPhoto] = useState<File | null>(null)
  const [removePhoto, setRemovePhoto] = useState(false)
  const [preview, setPreview] = useState<string | null>(null)
  // Once the car exists, a retry after a failed photo upload must not create it a second time.
  const savedId = useRef<string | null>(car?._id ?? null)
  const fileInput = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (!photo) return setPreview(null)
    const url = URL.createObjectURL(photo)
    setPreview(url)
    return () => URL.revokeObjectURL(url)
  }, [photo])

  function choose(file: File | undefined) {
    if (!file) return
    setError(null)
    if (!ACCEPTED.includes(file.type)) return setError('Use a JPEG, PNG or WebP photo.')
    if (file.size > MAX_BYTES) return setError('That photo is over 12 MB. Choose a smaller one.')
    setPhoto(file)
    setRemovePhoto(false)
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
      try {
        if (photo) await api(`/api/cars/${savedId.current}/image`, { method: 'PUT', body: photo })
        else if (removePhoto && car?.imageVersion) await api(`/api/cars/${savedId.current}/image`, { method: 'DELETE' })
      } catch (err) {
        onDone()
        return setError(`The car was saved, but the photo was not: ${err instanceof ApiError ? err.message : 'could not reach the server'}`)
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
      <DialogContent>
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
          <div className="space-y-1.5">
            <Label htmlFor="car-photo">Car photo</Label>
            <div className="flex items-center gap-3">
              {preview ? (
                <img src={preview} alt="Preview of the chosen photo" className="h-16 w-24 rounded-md object-cover" />
              ) : (
                <CarPhoto car={removePhoto ? { _id: car?._id ?? '', name: name || 'car' } : { _id: car?._id ?? '', name: name || 'car', imageVersion: car?.imageVersion }} className="h-16 w-24 rounded-md" />
              )}
              <div className="flex flex-wrap gap-2">
                <Button type="button" variant="outline" size="sm" onClick={() => fileInput.current?.click()}>
                  <ImagePlus /> {photo || (car?.imageVersion && !removePhoto) ? 'Replace photo' : 'Upload photo'}
                </Button>
                {(photo || (car?.imageVersion && !removePhoto)) && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      setPhoto(null)
                      setRemovePhoto(true)
                      if (fileInput.current) fileInput.current.value = ''
                    }}
                  >
                    <Trash2 /> Remove photo
                  </Button>
                )}
              </div>
            </div>
            <input
              ref={fileInput}
              id="car-photo"
              type="file"
              accept="image/jpeg,image/png,image/webp"
              className="sr-only"
              onChange={(e) => choose(e.target.files?.[0])}
            />
            <p className="text-xs text-muted-foreground">JPEG, PNG or WebP. It is resized for you.</p>
          </div>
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
