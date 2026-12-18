import type { Metadata } from 'next'
import { StyleGrid } from '@/components/shop/StyleCard'
import { Studio } from '@/components/studio/Studio'
import { getCustomer } from '@/lib/auth/session'
import { GARMENT_PLURALS } from '@/lib/catalog-routes'
import { listMeasurementProfiles } from '@/lib/data/account'
import { listStyles } from '@/lib/data/catalog'
import { getSavedDesign, loadStudioCatalog, quoteDesign, styleStartDesign } from '@/lib/data/studio'
import { istDate } from '@/lib/dates'
import { GARMENT_TYPES, type DesignConfig } from '@/lib/domain/types'
import { getSettings } from '@/lib/settings'

export const metadata: Metadata = {
  title: 'Design studio',
  description: 'Design your sherwani step by step: fabric, collar, embroidery, buttons and add-ons, with a live drawing and price.',
}

type Start = { design: DesignConfig; styleName: string; saved: { token: string; title: string; isOwner: boolean } | null }

export default async function DesignPage({ searchParams }: PageProps<'/design'>) {
  const params = await searchParams
  const customer = await getCustomer()
  const start = await startingPoint(params.saved, params.style, customer?.id)
  if (!start) return <ChooseStyle />

  const [catalog, initialQuote, settings, profiles] = await Promise.all([
    loadStudioCatalog(start.design.garmentType),
    quoteDesign(start.design),
    getSettings(),
    customer ? listMeasurementProfiles(customer.id) : [],
  ])
  return (
    <Studio
      catalog={catalog}
      initialDesign={start.design}
      initialQuote={initialQuote.ok ? { ok: true, price: initialQuote.price } : initialQuote}
      styleName={start.styleName}
      saved={start.saved}
      signedIn={Boolean(customer)}
      profiles={profiles.map((p) => ({ id: p.id, name: p.relation ? `${p.name} (${p.relation})` : p.name }))}
      appUrl={process.env.APP_URL ?? 'http://localhost:3000'}
      shopName={settings.shop.name}
      advancePercent={settings.payments.advancePercent}
      rushPercent={settings.deadline.rushPercent}
      today={istDate(new Date())}
    />
  )
}

/** A saved design (?saved=), else a style's own design (?style=), else nothing yet. */
async function startingPoint(saved: unknown, style: unknown, customerId: string | undefined): Promise<Start | null> {
  if (typeof saved === 'string') {
    const row = await getSavedDesign(saved)
    if (row) {
      const fromStyle = row.design.styleSlug ? await styleStartDesign(row.design.styleSlug) : null
      return {
        design: row.design,
        styleName: fromStyle?.name ?? row.title,
        saved: { token: row.shareToken, title: row.title, isOwner: Boolean(customerId) && row.customerId === customerId },
      }
    }
  }
  if (typeof style === 'string') {
    const fromStyle = await styleStartDesign(style)
    if (fromStyle) return { design: fromStyle.design, styleName: fromStyle.name, saved: null }
  }
  return null
}

async function ChooseStyle() {
  const styles = await listStyles({ sort: 'featured' })
  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6">
      <p className="font-label-caps text-xs text-emerald">Design studio</p>
      <h1 className="mt-1 text-4xl sm:text-5xl">Choose a style to start from</h1>
      <p className="mt-3 max-w-2xl text-ink/80">
        Pick the closest design, then change the fabric, collar, length, embroidery, buttons and more. You see the drawing
        and the price change as you go.
      </p>
      {GARMENT_TYPES.map((g) => {
        const ofType = styles.filter((s) => s.garmentType === g)
        if (!ofType.length) return null
        return (
          <section key={g} className="mt-12">
            <h2 className="text-3xl">{GARMENT_PLURALS[g]}</h2>
            <div className="mt-5">
              <StyleGrid styles={ofType} linkTo="design" />
            </div>
          </section>
        )
      })}
    </div>
  )
}
