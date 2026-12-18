import type { ReactNode } from 'react'
import { cn } from '@/lib/cn'

type Tone = 'emerald' | 'gold' | 'maroon' | 'neutral'

const tones: Record<Tone, string> = {
  emerald: 'bg-emerald/10 text-emerald-deep ring-emerald/25',
  gold: 'bg-gold-light/40 text-ink ring-gold/40',
  maroon: 'bg-maroon/10 text-maroon ring-maroon/25',
  neutral: 'bg-ink/5 text-ink/80 ring-ink/15',
}

export function Badge({
  tone = 'neutral',
  className,
  children,
}: {
  tone?: Tone
  className?: string
  children: ReactNode
}) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ring-inset',
        tones[tone],
        className,
      )}
    >
      {children}
    </span>
  )
}
