import { useState, type FormEvent } from 'react'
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
}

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

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    setError(null)
    const currentMileage = Number(mileage)
    if (!Number.isInteger(currentMileage) || currentMileage < 0) return setError('Mileage must be a whole number')
    setSaving(true)
    try {
      await api(car ? `/api/cars/${car._id}` : '/api/cars', {
        method: car ? 'PATCH' : 'POST',
        body: { name, plate, currentMileage },
      })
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
