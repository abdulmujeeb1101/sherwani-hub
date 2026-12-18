// A shared design: read-only. Opening it in the studio starts the visitor's own copy.
import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { MessageCircle } from 'lucide-react'
import { GarmentSvg } from '@/components/garment/GarmentSvg'
import { defaultSpec } from '@/components/garment/spec'
import { LinkButton } from '@/components/ui/Button'
import { ArchFrame, GoldDivider } from '@/components/ui/motifs'
import { Price } from '@/components/ui/Price'
import { getSavedDesign, loadStudioCatalog, quoteDesign } from '@/lib/data/studio'
import { designSummary } from '@/lib/domain/design'
import { GARMENT_LABELS } from '@/lib/domain/types'
import { getSettings } from '@/lib/settings'

export const metadata: Metadata = { title: 'A shared design', robots: { index: false, follow: false } }

export default async function SharedDesignPage({ params }: PageProps<'/design/s/[token]'>) {
  const saved = await getSavedDesign((await params).token)
  if (!saved) notFound()
  const [catalog, quote, settings] = await Promise.all([
    loadStudioCatalog(saved.design.garmentType),
    quoteDesign(saved.design),
    getSettings(),
  ])
  const garment = GARMENT_LABELS[saved.design.garmentType].toLowerCase()
  const pageUrl = `${process.env.APP_URL ?? 'http://localhost:3000'}/design/s/${saved.shareToken}`

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
      <div className="grid gap-10 md:grid-cols-2">
        <ArchFrame className="mx-auto aspect-[5/7] w-full max-w-sm">
          <div className="h-full w-full bg-[radial-gradient(circle_at_50%_35%,#fbf7ee,#efe6d2_75%)]">
            <GarmentSvg
              spec={quote.ok ? quote.spec : defaultSpec(saved.design.garmentType)}
              title={`Drawing of ${saved.title}`}
              className="h-full w-full p-6"
            />
          </div>
        </ArchFrame>

        <div>
          <p className="font-label-caps text-xs text-emerald">A design made in our studio</p>
          <h1 className="mt-2 text-4xl leading-tight sm:text-5xl">{saved.title}</h1>
          {quote.ok ? (
            <>
              <p className="mt-4 text-2xl">
                <Price paise={quote.price.total} />
              </p>
              <p className="mt-1 text-xs text-ink/65">Today&apos;s price, including GST.</p>
            </>
          ) : (
            <p className="mt-4 rounded-md bg-maroon/10 px-3 py-2 text-sm text-maroon">
              Some choices in this design are no longer available. Open it in the studio to pick others.
            </p>
          )}

          <GoldDivider className="my-6" />
          <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-2 text-sm">
            {designSummary(saved.design, catalog).map((line) => (
              <div key={line.label} className="contents">
                <dt className="text-ink/65">{line.label}</dt>
                <dd>{line.value}</dd>
              </div>
            ))}
          </dl>

          <div className="mt-8 flex flex-wrap gap-3">
            <LinkButton href={`/design?saved=${saved.shareToken}`} size="lg">
              Open in the design studio
            </LinkButton>
            <a
              href={`https://wa.me/?text=${encodeURIComponent(`A ${garment} design from ${settings.shop.name}: ${pageUrl}`)}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex h-13 items-center gap-2 rounded-md border border-emerald px-7 text-base font-semibold text-emerald hover:bg-emerald/5"
            >
              <MessageCircle className="h-5 w-5" aria-hidden /> Share on WhatsApp
            </a>
          </div>
          <p className="mt-3 text-xs text-ink/60">Changes you make in the studio are saved as your own copy.</p>
        </div>
      </div>
    </div>
  )
}
