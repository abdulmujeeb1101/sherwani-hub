import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { CatalogPage } from '@/components/shop/CatalogPage'
import { OCCASIONS } from '@/lib/catalog-routes'
import { filtersFromQuery } from '@/lib/catalog-filters'
import { listStyles } from '@/lib/data/catalog'

export async function generateMetadata({ params }: PageProps<'/occasions/[occasion]'>): Promise<Metadata> {
  const label = OCCASIONS[(await params).occasion]
  return label ? { title: `${label} outfits` } : {}
}

export default async function OccasionPage({ params, searchParams }: PageProps<'/occasions/[occasion]'>) {
  const occasion = (await params).occasion
  const label = OCCASIONS[occasion]
  if (!label) notFound()
  const { filters, values } = filtersFromQuery(await searchParams)
  const styles = await listStyles({ ...filters, occasion })
  return (
    <CatalogPage
      eyebrow="Shop by occasion"
      title={`${label} outfits`}
      styles={styles}
      values={values}
      hide={['occasion']}
    />
  )
}
