// The shared layout of a listing page: heading, filters, results.
import type { ReactNode } from 'react'
import { FilterBar } from '@/components/shop/FilterBar'
import { StyleGrid } from '@/components/shop/StyleCard'
import { LinkButton } from '@/components/ui/Button'
import { EmptyState } from '@/components/ui/EmptyState'
import type { StyleCardData } from '@/lib/data/catalog'

export function CatalogPage({
  eyebrow,
  title,
  intro,
  styles,
  values,
  hide,
  before,
}: {
  eyebrow: string
  title: string
  intro?: string
  styles: StyleCardData[]
  values: Record<string, string | undefined>
  hide?: ('garment' | 'occasion')[]
  before?: ReactNode
}) {
  return (
    <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6">
      <p className="font-label-caps text-xs text-emerald">{eyebrow}</p>
      <h1 className="mt-2 text-5xl">{title}</h1>
      {intro && <p className="mt-3 max-w-2xl text-ink/80">{intro}</p>}
      {before}
      <div className="mt-8">
        <FilterBar values={values} hide={hide} />
      </div>
      <p className="mt-6 text-sm text-ink/70" aria-live="polite">
        {styles.length} {styles.length === 1 ? 'style' : 'styles'}
      </p>
      <div className="mt-4">
        {styles.length > 0 ? (
          <StyleGrid styles={styles} />
        ) : (
          <EmptyState
            title="No styles match these filters"
            action={
              <LinkButton href="/design" variant="outline">
                Design your own instead
              </LinkButton>
            }
          >
            Try fewer filters, or start from scratch in the design studio.
          </EmptyState>
        )}
      </div>
    </div>
  )
}
