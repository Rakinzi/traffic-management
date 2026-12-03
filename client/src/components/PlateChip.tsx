import { cn } from '@/lib/utils'

// Plates are yellow with black characters whatever the theme, so these are fixed colours, not theme tokens.
const plate = 'border-[oklch(0.32_0.05_85)] bg-[oklch(0.86_0.17_92)] text-[oklch(0.2_0.02_85)]'

/** A number plate, set apart from the car's name so it can be matched against the real one. */
export function PlateChip({ plate: number, className, spaced }: { plate: string; className?: string; spaced?: boolean }) {
  return (
    <span className={cn('inline-block rounded-md border px-2 py-0.5 font-mono text-xs font-semibold tracking-wider', plate, className)}>
      {spaced ? number.replace(/^([A-Z]+)(\d)/, '$1 $2') : number}
    </span>
  )
}

/** The plate drawn large, like the real one, for a car that has no photo to show. */
export function BigPlate({ plate: number, className }: { plate: string; className?: string }) {
  return (
    <span
      className={cn(
        'inline-block rounded-md border-2 px-3 py-1 font-mono text-sm font-bold tracking-[0.18em] shadow-sm sm:px-5 sm:py-2 sm:text-2xl',
        plate,
        className,
      )}
    >
      {number}
    </span>
  )
}
