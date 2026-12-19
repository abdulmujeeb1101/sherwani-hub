// Ask for a quote from reference photos (design §5.4), and see earlier requests.
import type { Metadata } from 'next'
import Link from 'next/link'
import { QuoteRequestForm } from '@/components/shop/QuoteRequestForm'
import { Badge } from '@/components/ui/Badge'
import { LinkButton } from '@/components/ui/Button'
import { getCustomer } from '@/lib/auth/session'
import { myQuotes } from '@/lib/data/quotes'
import { istDate } from '@/lib/dates'
import { formatINR } from '@/lib/money'
import { QUOTE_STATUS_LABELS, QUOTE_STATUS_TONES } from '@/lib/quote-labels'

export const metadata: Metadata = {
  title: 'Get a quote from a photo',
  description: 'Seen an outfit you love? Send us photos and we will tell you what it costs to make it for you.',
}

export default async function QuotePage() {
  const customer = await getCustomer()
  const quotes = customer ? await myQuotes(customer.id) : []
  return (
    <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6">
      <p className="font-label-caps text-xs text-emerald">Quote from a photo</p>
      <h1 className="mt-1 text-4xl sm:text-5xl">Seen something you love?</h1>
      <p className="mt-3 max-w-2xl text-ink/80">
        Send us a photo and tell us what you&apos;d like. We reply with a price and how long it takes to make, usually within a day. Accept it and it goes
        straight into your cart.
      </p>

      {quotes.length > 0 && (
        <section aria-labelledby="mine" className="mt-8">
          <h2 id="mine" className="text-2xl">
            Your requests
          </h2>
          <ul className="mt-3 flex flex-col gap-2">
            {quotes.map((q) => (
              <li key={q.id}>
                <Link href={`/quotes/${q.id}`} className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-ink/10 bg-white px-4 py-3 hover:border-emerald">
                  <span className="line-clamp-1 max-w-md">{q.description}</span>
                  <span className="flex items-center gap-3">
                    {q.price !== null && q.status !== 'NEW' && <span className="font-semibold">{formatINR(q.price)}</span>}
                    <Badge tone={QUOTE_STATUS_TONES[q.status]}>{QUOTE_STATUS_LABELS[q.status]}</Badge>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section aria-labelledby="ask" className="mt-10">
        <h2 id="ask" className="text-2xl">
          Ask for a quote
        </h2>
        <div className="mt-4">
          {customer ? (
            <QuoteRequestForm today={istDate(new Date())} />
          ) : (
            <div className="flex flex-col items-start gap-3">
              <p className="text-ink/80">Sign in with your phone number first, so we can send you the price and keep your photos private.</p>
              <LinkButton href="/login?next=/quote">Sign in to continue</LinkButton>
            </div>
          )}
        </div>
      </section>
    </div>
  )
}
