'use client'
// Filters as a plain GET form (works without JavaScript); with JavaScript it applies on change.
import { EMBROIDERY_LABELS, GARMENT_PLURALS, OCCASIONS } from '@/lib/catalog-routes'
import { GARMENT_TYPES } from '@/lib/domain/types'

const COLOURS = ['green', 'ivory', 'red', 'pink', 'gold', 'blue', 'black', 'grey']
const PRICES = [
  { value: '', label: 'Any price' },
  { value: '0-1000000', label: 'Under ₹10,000' },
  { value: '1000000-2500000', label: '₹10,000 – ₹25,000' },
  { value: '2500000-4000000', label: '₹25,000 – ₹40,000' },
  { value: '4000000-', label: 'Over ₹40,000' },
]

const selectClass =
  'rounded-md border border-ink/20 bg-white px-2.5 py-2 text-sm text-ink focus:border-emerald focus:outline-none'

export function FilterBar({
  values,
  hide = [],
}: {
  values: Record<string, string | undefined>
  /** Filters fixed by the page (e.g. garment type on its own collection page). */
  hide?: ('garment' | 'occasion')[]
}) {
  return (
    <form
      method="get"
      onChange={(e) => e.currentTarget.requestSubmit()}
      className="flex flex-wrap items-end gap-3 rounded-xl border border-ink/10 bg-white p-4"
      aria-label="Filter styles"
    >
      {!hide.includes('garment') && (
        <label className="flex flex-col gap-1 text-xs font-semibold text-ink/75">
          Garment
          <select name="garment" defaultValue={values.garment ?? ''} className={selectClass}>
            <option value="">All</option>
            {GARMENT_TYPES.map((g) => (
              <option key={g} value={g}>
                {GARMENT_PLURALS[g]}
              </option>
            ))}
          </select>
        </label>
      )}
      {!hide.includes('occasion') && (
        <label className="flex flex-col gap-1 text-xs font-semibold text-ink/75">
          Occasion
          <select name="occasion" defaultValue={values.occasion ?? ''} className={selectClass}>
            <option value="">Any</option>
            {Object.entries(OCCASIONS).map(([v, l]) => (
              <option key={v} value={v}>
                {l}
              </option>
            ))}
          </select>
        </label>
      )}
      <label className="flex flex-col gap-1 text-xs font-semibold text-ink/75">
        Colour
        <select name="colour" defaultValue={values.colour ?? ''} className={selectClass}>
          <option value="">Any</option>
          {COLOURS.map((c) => (
            <option key={c} value={c}>
              {c[0]!.toUpperCase() + c.slice(1)}
            </option>
          ))}
        </select>
      </label>
      <label className="flex flex-col gap-1 text-xs font-semibold text-ink/75">
        Embroidery
        <select name="embroidery" defaultValue={values.embroidery ?? ''} className={selectClass}>
          <option value="">Any</option>
          {Object.entries(EMBROIDERY_LABELS).map(([v, l]) => (
            <option key={v} value={v}>
              {l}
            </option>
          ))}
        </select>
      </label>
      <label className="flex flex-col gap-1 text-xs font-semibold text-ink/75">
        Price
        <select name="price" defaultValue={values.price ?? ''} className={selectClass}>
          {PRICES.map((p) => (
            <option key={p.value} value={p.value}>
              {p.label}
            </option>
          ))}
        </select>
      </label>
      <label className="flex flex-col gap-1 text-xs font-semibold text-ink/75">
        Sort
        <select name="sort" defaultValue={values.sort ?? 'featured'} className={selectClass}>
          <option value="featured">Featured</option>
          <option value="price_asc">Price: low to high</option>
          <option value="price_desc">Price: high to low</option>
          <option value="newest">Newest</option>
        </select>
      </label>
      <noscript>
        <button type="submit" className="rounded-md bg-emerald px-4 py-2 text-sm font-semibold text-ivory">
          Apply
        </button>
      </noscript>
    </form>
  )
}
