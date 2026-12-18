import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { CatalogPage } from '@/components/shop/CatalogPage'
import { GARMENT_PLURALS, GARMENT_SLUGS } from '@/lib/catalog-routes'
import { filtersFromQuery } from '@/lib/catalog-filters'
import { listStyles } from '@/lib/data/catalog'

export async function generateMetadata({ params }: PageProps<'/collections/[type]'>): Promise<Metadata> {
  const garment = GARMENT_SLUGS[(await params).type]
  return garment ? { title: GARMENT_PLURALS[garment] } : {}
}

export default async function GarmentCollectionPage({ params, searchParams }: PageProps<'/collections/[type]'>) {
  const garment = GARMENT_SLUGS[(await params).type]
  if (!garment) notFound()
  const { filters, values } = filtersFromQuery(await searchParams)
  const styles = await listStyles({ ...filters, garmentType: garment })
  return (
    <CatalogPage
      eyebrow="Collections"
      title={GARMENT_PLURALS[garment]}
      intro="Made to your measurements. Every one can be changed in the design studio."
      styles={styles}
      values={values}
      hide={['garment']}
    />
  )
}
