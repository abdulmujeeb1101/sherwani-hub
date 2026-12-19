// One quote request and its answer. Only its customer can see it.
import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { ArrowLeft } from 'lucide-react'
import { QuoteButtons } from '@/components/shop/QuoteButtons'
import { Badge } from '@/components/ui/Badge'
import { Card, CardBody } from '@/components/ui/Card'
import { requireCustomer } from '@/lib/auth/session'
import { quoteOrdered } from '@/lib/data/cart'
import { myQuote } from '@/lib/data/quotes'
import { db } from '@/lib/db'
import { GARMENT_LABELS } from '@/lib/domain/types'
import { formatINR } from '@/lib/money'
import { QUOTE_STATUS_LABELS, QUOTE_STATUS_TONES } from '@/lib/quote-labels'

export const metadata: Metadata = { title: 'Your quote', robots: { index: false } }

const day = (d: Date) => d.toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Asia/Kolkata' })

export default async function QuoteDetailPage({ params }: PageProps<'/quotes/[id]'>) {
  const { id } = await params
  const customer = await requireCustomer(`/quotes/${id}`)
  const quote = await myQuote(id, customer.id)
  if (!quote) notFound()
  const live = quote.validUntil !== null && quote.validUntil > new Date()
  const ordered = quote.status === 'ACCEPTED' && (await quoteOrdered(db, quote.id))
  const status = (quote.status === 'QUOTED' || quote.status === 'ACCEPTED') && !live && !ordered ? 'EXPIRED' : quote.status

  return (
    <div className="mx-auto max-w-3xl px-4 py-12 sm:px-6">
      <Link href="/quote" className="inline-flex items-center gap-1 text-sm font-semibold text-emerald hover:underline">
        <ArrowLeft className="h-4 w-4" aria-hidden /> All your requests
      </Link>
      <div className="mt-4 flex flex-wrap items-center gap-3">
        <h1 className="text-4xl">Your quote</h1>
        <Badge tone={QUOTE_STATUS_TONES[status]}>{ordered ? 'Ordered' : QUOTE_STATUS_LABELS[status]}</Badge>
      </div>

      {quote.price !== null && status !== 'NEW' && status !== 'DECLINED' && (
        <Card className="mt-6">
          <CardBody className="flex flex-col gap-3">
            <p className="text-3xl font-semibold">{formatINR(quote.price)}</p>
            <p className="text-sm text-ink/75">Including GST. Made in about {quote.makingDays} days once you order.</p>
            {quote.staffNote && <p>{quote.staffNote}</p>}
            {quote.validUntil && !ordered && (
              <p className="text-sm">{live ? `This price holds until ${day(quote.validUntil)}.` : 'This quote has expired. Ask us for a new one.'}</p>
            )}
            {live && !ordered && (status === 'QUOTED' || status === 'ACCEPTED') && <QuoteButtons id={quote.id} accepted={status === 'ACCEPTED'} />}
          </CardBody>
        </Card>
      )}
      {status === 'NEW' && <p className="mt-6 text-ink/80">Thank you. We&apos;ll look at your photos and send you a price on WhatsApp, usually within a day.</p>}

      <section aria-labelledby="request" className="mt-8">
        <h2 id="request" className="text-2xl">
          What you asked for
        </h2>
        {quote.files.length > 0 && (
          <ul className="mt-3 flex flex-wrap gap-3">
            {quote.files.map((f, i) => (
              <li key={f.fileId}>
                {/* eslint-disable-next-line @next/next/no-img-element -- private files, served by our own route */}
                <img src={`/api/files/${f.fileId}`} alt={`Your reference photo ${i + 1}`} className="h-32 w-32 rounded-lg object-cover ring-1 ring-ink/10" />
              </li>
            ))}
          </ul>
        )}
        <p className="mt-3 whitespace-pre-line">{quote.description}</p>
        <dl className="mt-3 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
          {quote.garmentType && (
            <>
              <dt className="text-ink/70">Garment</dt>
              <dd>{GARMENT_LABELS[quote.garmentType]}</dd>
            </>
          )}
          {(quote.budgetMin !== null || quote.budgetMax !== null) && (
            <>
              <dt className="text-ink/70">Budget</dt>
              <dd>{[quote.budgetMin, quote.budgetMax].map((v) => (v === null ? '…' : formatINR(v))).join(' to ')}</dd>
            </>
          )}
          {quote.eventDate && (
            <>
              <dt className="text-ink/70">Event</dt>
              <dd>{day(quote.eventDate)}</dd>
            </>
          )}
          <dt className="text-ink/70">Sent</dt>
          <dd>{day(quote.createdAt)}</dd>
        </dl>
      </section>
    </div>
  )
}
