import { ImagePlus, Star, Trash2 } from 'lucide-react'
import { useEffect, useMemo, useRef } from 'react'
import type { CarPhotoRef } from '@/components/CarGallery'
import { Label } from '@/components/ui/label'
import { cn } from '@/lib/utils'

export const MAX_PHOTOS = 8

const tool = 'flex size-7 items-center justify-center rounded-md bg-background/90 text-foreground hover:bg-background focus-visible:outline-2 focus-visible:outline-ring disabled:opacity-50'

interface Props {
  carId: string | null
  photos: CarPhotoRef[]
  /** Chosen for a car that is not saved yet; uploaded when it is. */
  staged: File[]
  busy: boolean
  onAdd: (files: File[]) => void
  onRemove: (photo: CarPhotoRef) => void
  onMakeCover: (photo: CarPhotoRef) => void
  onRemoveStaged: (index: number) => void
}

/** The photos of one car: the first is the cover. Changes to a saved car apply at once; a new car's are held until it is saved. */
export function CarPhotoManager({ carId, photos, staged, busy, onAdd, onRemove, onMakeCover, onRemoveStaged }: Props) {
  const input = useRef<HTMLInputElement>(null)
  const urls = useMemo(() => staged.map((f) => URL.createObjectURL(f)), [staged])
  useEffect(() => () => urls.forEach((u) => URL.revokeObjectURL(u)), [urls])
  const total = photos.length + staged.length
  const full = total >= MAX_PHOTOS

  return (
    <div className="space-y-2">
      <div className="flex items-baseline justify-between">
        <Label htmlFor="car-photos">Photos</Label>
        <span className="text-xs text-muted-foreground">
          {total} of {MAX_PHOTOS}. The first is the cover.
        </span>
      </div>
      <div className="grid grid-cols-3 gap-2">
        {photos.map((p, i) => (
          <div key={p._id} className="relative aspect-[4/3] overflow-hidden rounded-md bg-muted">
            <img src={`/api/cars/${carId}/photos/${p._id}`} alt={`Photo ${i + 1}`} className="size-full object-cover" />
            {i === 0 && <span className="absolute left-1.5 top-1.5 rounded bg-foreground px-1.5 py-0.5 text-[11px] font-medium text-background">Cover</span>}
            <div className="absolute inset-x-1.5 bottom-1.5 flex justify-end gap-1">
              {i > 0 && (
                <button type="button" disabled={busy} aria-label={`Make photo ${i + 1} the cover`} onClick={() => onMakeCover(p)} className={tool}>
                  <Star className="size-3.5" />
                </button>
              )}
              <button type="button" disabled={busy} aria-label={`Remove photo ${i + 1}`} onClick={() => onRemove(p)} className={tool}>
                <Trash2 className="size-3.5" />
              </button>
            </div>
          </div>
        ))}
        {staged.map((f, i) => (
          <div key={`${f.name}-${i}`} className="relative aspect-[4/3] overflow-hidden rounded-md bg-muted">
            <img src={urls[i]} alt={`New photo ${i + 1}`} className="size-full object-cover" />
            {photos.length === 0 && i === 0 && (
              <span className="absolute left-1.5 top-1.5 rounded bg-foreground px-1.5 py-0.5 text-[11px] font-medium text-background">Cover</span>
            )}
            <div className="absolute inset-x-1.5 bottom-1.5 flex justify-end">
              <button type="button" aria-label={`Remove new photo ${i + 1}`} onClick={() => onRemoveStaged(i)} className={tool}>
                <Trash2 className="size-3.5" />
              </button>
            </div>
          </div>
        ))}
        <button
          type="button"
          disabled={full || busy}
          aria-label="Add photos"
          onClick={() => input.current?.click()}
          className={cn(
            'flex aspect-[4/3] flex-col items-center justify-center gap-1 rounded-md border border-dashed text-xs text-muted-foreground transition-colors',
            full || busy ? 'opacity-50' : 'hover:border-foreground/40 hover:text-foreground',
          )}
        >
          <ImagePlus className="size-5" aria-hidden />
          {busy ? 'Uploading…' : 'Add photos'}
        </button>
      </div>
      <input
        ref={input}
        id="car-photos"
        type="file"
        multiple
        accept="image/jpeg,image/png,image/webp"
        className="sr-only"
        onChange={(e) => {
          const files = [...(e.target.files ?? [])]
          e.target.value = ''
          if (files.length) onAdd(files)
        }}
      />
    </div>
  )
}
