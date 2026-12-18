import type { Metadata } from 'next'
import Link from 'next/link'
import { FabricSwatch } from '@/components/shop/FabricSwatch'
import { Badge } from '@/components/ui/Badge'
import { LinkButton } from '@/components/ui/Button'
import { Price } from '@/components/ui/Price'
import { GARMENT_PLURALS } from '@/lib/catalog-routes'
import { listFabrics } from '@/lib/data/catalog'
import { GARMENT_TYPES, type GarmentType } from '@/lib/domain/types'

export const metadata: Metadata = {
  title: 'Fabric library',
  description: 'Raw silk, brocade, velvet, jacquard, silk, linen and more, priced per metre.',
}

const TYPE_LABELS: Record<string, string> = {
  RAW_SILK: 'Raw silk',
  BROCADE: 'Brocade',
  VELVET: 'Velvet',
  JACQUARD: 'Jacquard',
  SILK: 'Silk',
  COTTON_SILK: 'Cotton silk',
  LINEN: 'Linen',
  SUITING: 'Suiting',
  CHANDERI: 'Chanderi',
  KHADI: 'Khadi',
}

export default async function FabricsPage({ searchParams }: PageProps<'/fabrics'>) {
  const params = await searchParams
  const garment = typeof params.garment === 'string' && GARMENT_TYPES.includes(params.garment as GarmentType)
    ? (params.garment as GarmentType)
    : undefined
  const fabrics = await listFabrics({ garmentType: garment })
  const byType = Object.entries(Object.groupBy(fabrics, (f) => f.type))

  return (
    <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6">
      <p className="font-label-caps text-xs text-emerald">Fabric library</p>
      <h1 className="mt-2 text-5xl">Choose your fabric</h1>
      <p className="mt-3 max-w-2xl text-ink/80">
        Prices are per metre and include GST. A sherwani needs about 3 to 3.5 metres; the design studio works it out for
        you. You can also bring your own fabric and pay for stitching only.
      </p>

      <nav aria-label="Filter by garment" className="mt-6 flex flex-wrap gap-2 text-sm">
        <Link href="/fabrics" className={`rounded-full px-3 py-1.5 font-semibold ${garment ? 'bg-white text-ink/75 ring-1 ring-ink/15' : 'bg-emerald text-ivory'}`}>
          All
        </Link>
        {GARMENT_TYPES.map((g) => (
          <Link
            key={g}
            href={`/fabrics?garment=${g}`}
            className={`rounded-full px-3 py-1.5 font-semibold ${garment === g ? 'bg-emerald text-ivory' : 'bg-white text-ink/75 ring-1 ring-ink/15'}`}
          >
            {GARMENT_PLURALS[g]}
          </Link>
        ))}
      </nav>

      {byType.map(([type, list]) => (
        <section key={type} className="mt-10">
          <h2 className="text-3xl">{TYPE_LABELS[type] ?? type}</h2>
          <ul className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
            {(list ?? []).map((f) => (
              <li key={f.id} className="overflow-hidden rounded-xl border border-ink/10 bg-white">
                <FabricSwatch hex={f.colourHex} texture={f.texture} label={`${f.name} swatch`} className="aspect-square w-full" />
                <div className="p-3">
                  <p className="font-semibold text-ink">{f.name}</p>
                  <p className="text-sm">
                    <Price paise={f.pricePerMetre} /> <span className="text-ink/65">/ metre</span>
                  </p>
                  {f.lowStock && (
                    <Badge tone="maroon" className="mt-2">
                      Only a little left
                    </Badge>
                  )}
                </div>
              </li>
            ))}
          </ul>
        </section>
      ))}

      <div className="mt-12 text-center">
        <LinkButton href="/design" size="lg">
          Start designing
        </LinkButton>
      </div>
    </div>
  )
}
