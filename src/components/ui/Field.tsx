// Label, hint and error around one form control, wired up for screen readers.
import type { ReactNode } from 'react'
import { cn } from '@/lib/cn'

export type FieldProps = {
  label: string
  /** Also the control's id, so the label points at it. */
  name: string
  hint?: string
  error?: string
  className?: string
}

/** ids and ARIA attributes the control itself needs. */
export function fieldAria(name: string, hint?: string, error?: string) {
  const describedBy = [hint && `${name}-hint`, error && `${name}-error`].filter(Boolean).join(' ')
  return {
    id: name,
    name,
    'aria-invalid': error ? true : undefined,
    'aria-describedby': describedBy || undefined,
  } as const
}

export function Field({
  label,
  name,
  hint,
  error,
  className,
  children,
}: FieldProps & { children: ReactNode }) {
  return (
    <div className={cn('flex flex-col gap-1.5', className)}>
      <label htmlFor={name} className="text-sm font-semibold text-ink">
        {label}
      </label>
      {children}
      {hint && (
        <p id={`${name}-hint`} className="text-xs text-ink/70">
          {hint}
        </p>
      )}
      {error && (
        <p id={`${name}-error`} className="text-sm font-medium text-maroon">
          {error}
        </p>
      )}
    </div>
  )
}

export const controlClasses =
  'w-full rounded-md border border-ink/20 bg-white px-3 py-2.5 text-base text-ink shadow-sm ' +
  'placeholder:text-ink/45 transition-colors hover:border-ink/35 ' +
  'focus:border-emerald focus:outline-none focus-visible:outline-2 focus-visible:outline-emerald ' +
  'aria-invalid:border-maroon disabled:cursor-not-allowed disabled:bg-cream/60'
