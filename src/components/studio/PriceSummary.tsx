'use client'
// The live price, as the server worked it out.
import type { StudioQuote } from '@/actions/studio'
import { formatINR } from '@/lib/money'

export function PriceSummary({ quote, stale, advancePercent }: { quote: StudioQuote; stale: boolean; advancePercent: number }) {
  return (
    <section aria-label="Price" className="rounded-xl border border-gold/40 bg-white p-5">
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="font-label-caps text-xs text-emerald">Price</h2>
        <span aria-live="polite" className="text-xs text-ink/60">
          {stale ? 'Updating…' : ''}
        </span>
      </div>
      {quote.ok ? (
        <>
          <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-1 text-sm">
            <Row label="Stitching" paise={quote.price.parts.stitching} />
            <Row label="Fabric" paise={quote.price.parts.fabric} empty="Your own" />
            <Row label="Your choices" paise={quote.price.parts.options} empty="Included" />
            {quote.price.parts.addOns > 0 && <Row label="Add-ons" paise={quote.price.parts.addOns} />}
            {quote.price.parts.rush > 0 && <Row label="Rush" paise={quote.price.parts.rush} />}
          </dl>
          <div className="mt-3 flex items-baseline justify-between border-t border-ink/10 pt-3">
            <span className="font-semibold">Total</span>
            <span className={stale ? 'text-2xl font-semibold opacity-60' : 'text-2xl font-semibold'}>{formatINR(quote.price.total)}</span>
          </div>
          <p className="mt-1 text-xs text-ink/65">
            Includes GST. Pay {advancePercent}% to start, the rest when it&apos;s ready.
          </p>
        </>
      ) : (
        <p className="mt-3 text-sm text-maroon">Finish the marked choices to see the price.</p>
      )}
    </section>
  )
}

function Row({ label, paise, empty }: { label: string; paise: number; empty?: string }) {
  return (
    <>
      <dt className="text-ink/70">{label}</dt>
      <dd className="text-right">{paise === 0 && empty ? empty : formatINR(paise)}</dd>
    </>
  )
}
