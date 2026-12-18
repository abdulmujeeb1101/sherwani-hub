import type { ReactNode } from 'react'
import { cn } from '@/lib/cn'
import { Buta } from '@/components/ui/motifs'

export function EmptyState({
  title,
  children,
  action,
  className,
}: {
  title: string
  children?: ReactNode
  action?: ReactNode
  className?: string
}) {
  return (
    <div
      className={cn(
        'flex flex-col items-center gap-3 rounded-xl border border-dashed border-gold/50 bg-cream/40 px-6 py-12 text-center',
        className,
      )}
    >
      <Buta className="h-9 w-9 text-gold" />
      <h3 className="text-2xl">{title}</h3>
      {children && <div className="max-w-md text-sm text-ink/75">{children}</div>}
      {action}
    </div>
  )
}
