import type { ReactNode } from 'react'
import logo from '@/assets/dicom-logo-transparent.png'
// Unsplash: https://unsplash.com/photos/the-interior-of-a-car-with-a-steering-wheel-a6vyY0yV_bc
import carInterior from '@/assets/login-car-interior.jpg'

const step = (i: number) => ({ '--i': i }) as React.CSSProperties

/** The signed-out frame: brand and form on the left, the car on the right. Shared by sign in and choosing a new password. */
export function AuthLayout({ title, subtitle, children }: { title: string; subtitle: ReactNode; children: ReactNode }) {
  return (
    <div className="flex min-h-screen">
      <div className="flex flex-1 flex-col justify-center px-8 py-12 sm:px-12 lg:flex-none lg:basis-2/5 lg:px-16">
        <div className="mx-auto w-full max-w-sm">
          <img
            src={logo}
            alt="Dicomm McCann"
            style={step(0)}
            className="enter mb-10 h-7 w-auto dark:rounded-md dark:bg-white dark:px-2.5 dark:py-1.5"
          />
          <h1 style={step(1)} className="enter text-3xl font-bold leading-tight">
            {title}
          </h1>
          <p style={step(2)} className="enter mt-2 text-sm text-muted-foreground">
            {subtitle}
          </p>
          {children}
        </div>
      </div>

      <aside className="relative hidden flex-1 overflow-hidden bg-[#101010] lg:block">
        <img src={carInterior} alt="" className="absolute inset-0 h-full w-full object-cover" />
        <div className="absolute inset-0 bg-black/40" />
      </aside>
    </div>
  )
}
