import { cn } from '@/lib/cn'

/** A row of numbered steps; the current one is announced to screen readers. */
export function Stepper({
  steps,
  current,
  className,
}: {
  steps: string[]
  /** Index of the current step (0-based). */
  current: number
  className?: string
}) {
  return (
    <ol className={cn('flex flex-wrap items-center gap-x-2 gap-y-2 text-sm', className)}>
      {steps.map((step, i) => {
        const done = i < current
        const active = i === current
        return (
          <li key={step} aria-current={active ? 'step' : undefined} className="flex items-center gap-2">
            <span
              aria-hidden
              className={cn(
                'flex h-7 w-7 items-center justify-center rounded-full border text-xs font-semibold',
                done && 'border-emerald bg-emerald text-ivory',
                active && 'border-gold bg-gold-light text-ink',
                !done && !active && 'border-ink/25 text-ink/60',
              )}
            >
              {done ? '✓' : i + 1}
            </span>
            <span className={cn(active ? 'font-semibold text-ink' : 'text-ink/70')}>
              {step}
              {done && <span className="sr-only"> (done)</span>}
            </span>
            {i < steps.length - 1 && <span aria-hidden className="mx-1 h-px w-6 bg-ink/20" />}
          </li>
        )
      })}
    </ol>
  )
}
