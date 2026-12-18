import type { ReactNode } from 'react'
import { cn } from '@/lib/cn'

export function StatCard({
  label,
  value,
  hint,
  icon,
  alert = false,
}: {
  label: string
  value: ReactNode
  hint?: string
  icon?: ReactNode
  /** Highlights numbers that need attention (late items, pending balances). */
  alert?: boolean
}) {
  return (
    <div
      className={cn(
        'flex items-start justify-between gap-4 rounded-xl border bg-white p-5 shadow-royal',
        alert ? 'border-maroon/40' : 'border-ink/10',
      )}
    >
      <div>
        <p className="text-xs font-semibold uppercase tracking-wide text-ink/70">{label}</p>
        <p className={cn('mt-2 font-display text-4xl font-semibold', alert ? 'text-maroon' : 'text-emerald-deep')}>
          {value}
        </p>
        {hint && <p className="mt-1 text-xs text-ink/65">{hint}</p>}
      </div>
      {icon && <div className="rounded-lg bg-cream p-2.5 text-emerald">{icon}</div>}
    </div>
  )
}
