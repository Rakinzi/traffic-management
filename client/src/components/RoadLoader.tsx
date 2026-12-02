import logo from '@/assets/dicom-logo-transparent.png'

/** Full-area loader: the logo over a stretch of road with a car-sized dot driving along it. */
export function RoadLoader({ label = 'Loading' }: { label?: string }) {
  return (
    <div role="status" aria-label={label} className="flex min-h-[60vh] flex-col items-center justify-center gap-6">
      <img src={logo} alt="" className="road-logo h-8 w-auto dark:rounded-md dark:bg-white dark:px-2.5 dark:py-1.5" />
      <div aria-hidden className="relative h-1.5 w-48 overflow-hidden rounded-full bg-muted">
        <span className="road-dashes absolute inset-0" />
        <span className="road-car absolute top-1/2 size-3 -translate-y-1/2 rounded-full bg-primary" />
      </div>
    </div>
  )
}
