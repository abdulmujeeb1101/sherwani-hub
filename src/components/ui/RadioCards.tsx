// A radio group shown as selectable cards. Works without JavaScript; the chosen card is
// styled with `has-checked:`.
import type { ReactNode } from 'react'
import { cn } from '@/lib/cn'

export type RadioCardOption = {
  value: string
  label: string
  hint?: string
  /** Optional picture or swatch shown above the label. */
  media?: ReactNode
  disabled?: boolean
}

export function RadioCards({
  legend,
  name,
  options,
  defaultValue,
  value,
  onChange,
  columns = 'grid-cols-2 sm:grid-cols-3',
  className,
}: {
  legend: string
  name: string
  options: RadioCardOption[]
  defaultValue?: string
  /** Controlled use (client components): the chosen value and a change handler. */
  value?: string
  onChange?: (value: string) => void
  columns?: string
  className?: string
}) {
  return (
    <fieldset className={cn('min-w-0', className)}>
      <legend className="mb-3 font-label-caps text-xs text-emerald">{legend}</legend>
      <div className={cn('grid gap-3', columns)}>
        {options.map((o) => (
          <label
            key={o.value}
            className={cn(
              'relative flex cursor-pointer flex-col gap-1 rounded-lg border border-ink/15 bg-white p-3 shadow-sm transition',
              'hover:border-emerald/60 has-checked:border-emerald has-checked:bg-emerald/5 has-checked:ring-2 has-checked:ring-emerald/30',
              'has-focus-visible:outline-2 has-focus-visible:outline-emerald',
              o.disabled && 'cursor-not-allowed opacity-50',
            )}
          >
            <input
              type="radio"
              name={name}
              value={o.value}
              defaultChecked={value === undefined ? defaultValue === o.value : undefined}
              checked={value === undefined ? undefined : value === o.value}
              onChange={onChange ? () => onChange(o.value) : undefined}
              disabled={o.disabled}
              className="sr-only"
            />
            {o.media}
            <span className="text-sm font-semibold text-ink">{o.label}</span>
            {o.hint && <span className="text-xs text-ink/70">{o.hint}</span>}
          </label>
        ))}
      </div>
    </fieldset>
  )
}
