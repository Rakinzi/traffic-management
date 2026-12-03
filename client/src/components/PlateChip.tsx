import { cn } from '@/lib/utils'

/** A number plate, set apart from the car's name so it can be matched against the real one. */
export function PlateChip({ plate, className }: { plate: string; className?: string }) {
  return (
    <span className={cn('inline-block rounded-md border bg-background px-2 py-0.5 font-mono text-xs font-medium tracking-wider', className)}>
      {plate}
    </span>
  )
}
