import type { Metadata } from 'next'
import Link from 'next/link'
import { GarmentSvg } from '@/components/garment/GarmentSvg'
import { defaultSpec } from '@/components/garment/spec'
import { CatalogPage } from '@/components/shop/CatalogPage'
import { GARMENT_PLURALS, slugForGarment } from '@/lib/catalog-routes'
import { filtersFromQuery } from '@/lib/catalog-filters'
import { listStyles } from '@/lib/data/catalog'
import { GARMENT_TYPES } from '@/lib/domain/types'

export const metadata: Metadata = {
  title: 'All styles',
  description: 'Made-to-measure sherwanis, Indo-western, bandhgalas, kurta sets, Nehru jackets and suits.',
}

export default async function CollectionsPage({ searchParams }: PageProps<'/collections'>) {
  const { filters, values } = filtersFromQuery(await searchParams)
  const styles = await listStyles(filters)
  return (
    <CatalogPage
      eyebrow="Collections"
      title="All styles"
      intro="Every style is a starting point: change the fabric, collar, length and embroidery in the design studio."
      styles={styles}
      values={values}
      before={
        <nav aria-label="Garment types" className="mt-8 flex gap-3 overflow-x-auto pb-2">
          {GARMENT_TYPES.map((g) => (
            <Link
              key={g}
              href={`/collections/${slugForGarment(g)}`}
              className="flex w-28 shrink-0 flex-col items-center rounded-lg border border-ink/10 bg-white p-2 text-center text-xs font-semibold text-emerald-deep hover:border-gold/60"
            >
              <GarmentSvg spec={defaultSpec(g)} title={GARMENT_PLURALS[g]} className="h-24 w-auto" />
              {GARMENT_PLURALS[g]}
            </Link>
          ))}
        </nav>
      }
    />
  )
}
