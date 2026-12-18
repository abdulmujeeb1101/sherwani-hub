// Reads the filter query string (?garment=…&occasion=…&colour=…&embroidery=…&price=a-b&sort=…).
import type { StyleFilters } from '@/lib/data/catalog'
import { GARMENT_TYPES, type GarmentType } from '@/lib/domain/types'

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) || undefined

export function filtersFromQuery(q: Record<string, string | string[] | undefined>): {
  filters: StyleFilters
  values: Record<string, string | undefined>
} {
  const garment = one(q.garment)
  const price = one(q.price)
  const [min, max] = (price ?? '').split('-')
  const sort = one(q.sort)
  const filters: StyleFilters = {
    garmentType: GARMENT_TYPES.includes(garment as GarmentType) ? (garment as GarmentType) : undefined,
    occasion: one(q.occasion),
    colourFamily: one(q.colour),
    embroideryLevel: one(q.embroidery),
    minPrice: min ? Number(min) || undefined : undefined,
    maxPrice: max ? Number(max) || undefined : undefined,
    sort: sort === 'price_asc' || sort === 'price_desc' || sort === 'newest' ? sort : 'featured',
  }
  return {
    filters,
    values: { garment, occasion: one(q.occasion), colour: one(q.colour), embroidery: one(q.embroidery), price, sort },
  }
}
