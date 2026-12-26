// Staff quote inbox (design §5.4): requests with their photos, answered with a price, making days
// and a note. Owner and sales only.
import type { Metadata } from 'next'
import Link from 'next/link'
import { answerQuoteAction, closeQuoteAction } from '@/actions/admin/quotes'
import { ActionForm, SubmitButton } from '@/components/admin/ActionForm'
import { Badge } from '@/components/ui/Badge'
import { Card, CardBody } from '@/components/ui/Card'
import { Checkbox } from '@/components/ui/Checkbox'
import { EmptyState } from '@/components/ui/EmptyState'
import { Input } from '@/components/ui/Input'
import { Textarea } from '@/components/ui/Textarea'
import { requireStaff } from '@/lib/auth/session'
import { staffQuotes } from '@/lib/data/quotes'
import { GARMENT_LABELS } from '@/lib/domain/types'
import { formatINR } from '@/lib/money'
import { QUOTE_STATUS_LABELS, QUOTE_STATUS_TONES } from '@/lib/quote-labels'
import { cn } from '@/lib/cn'

export const metadata: Metadata = { title: 'Quotes' }

const FILTERS = [
  { value: 'NEW', label: 'Waiting' },
  { value: 'QUOTED', label: 'Answered' },
  { value: 'ACCEPTED', label: 'Accepted' },
  { value: 'EXPIRED', label: 'Expired' },
  { value: 'DECLINED', label: 'Closed' },
  { value: 'ALL', label: 'All' },
] as const

const day = (d: Date) => d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Kolkata' })

export default async function AdminQuotesPage({ searchParams }: PageProps<'/admin/quotes'>) {
  await requireStaff('OWNER', 'SALES')
  const params = await searchParams
  const filter = FILTERS.find((f) => f.value === params.status)?.value ?? 'NEW'
  const quotes = await staffQuotes(filter === 'ALL' ? undefined : filter)

  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-4xl">Quotes</h1>
      <nav aria-label="Filter" className="flex flex-wrap gap-2">
        {FILTERS.map((f) => (
          <Link
            key={f.value}
            href={`/admin/quotes?status=${f.value}`}
            aria-current={f.value === filter ? 'page' : undefined}
            className={cn('rounded-full border px-4 py-1.5 text-sm font-semibold', f.value === filter ? 'border-emerald bg-emerald text-ivory' : 'border-ink/15 bg-white text-emerald hover:border-emerald')}
          >
            {f.label}
          </Link>
        ))}
      </nav>

      {quotes.length === 0 ? (
        <EmptyState title="Nothing here">Requests sent from the “Quote from a photo” page appear here.</EmptyState>
      ) : (
        quotes.map((q) => (
          <Card key={q.id}>
            <CardBody className="flex flex-col gap-4">
              <div className="flex flex-wrap items-center gap-3">
                <span className="font-semibold">{q.customer.name ?? 'Customer'}</span>
                <span className="text-sm">{q.customer.phone}</span>
                <Badge tone={QUOTE_STATUS_TONES[q.status]}>{QUOTE_STATUS_LABELS[q.status]}</Badge>
                <span className="text-sm text-ink/60">sent {day(q.createdAt)}</span>
              </div>
              {q.files.length > 0 && (
                <ul className="flex flex-wrap gap-3">
                  {q.files.map((f, i) => (
                    <li key={f.fileId}>
                      <a href={`/api/files/${f.fileId}`} target="_blank" rel="noopener noreferrer">
                        {/* eslint-disable-next-line @next/next/no-img-element -- private files, served by our own route */}
                        <img src={`/api/files/${f.fileId}`} alt={`Reference photo ${i + 1}`} className="h-28 w-28 rounded-lg object-cover ring-1 ring-ink/10" />
                      </a>
                    </li>
                  ))}
                </ul>
              )}
              <p className="whitespace-pre-line">{q.description}</p>
              <p className="text-sm text-ink/75">
                {[
                  q.garmentType && GARMENT_LABELS[q.garmentType],
                  (q.budgetMin !== null || q.budgetMax !== null) &&
                    `budget ${[q.budgetMin, q.budgetMax].map((v) => (v === null ? '…' : formatINR(v))).join(' to ')}`,
                  q.eventDate && `event ${day(q.eventDate)}`,
                ]
                  .filter(Boolean)
                  .join(' · ')}
              </p>
              {q.price !== null && (
                <p className="text-sm">
                  Quoted <strong>{formatINR(q.price)}</strong>, {q.makingDays} days{q.validUntil && <>, valid until {day(q.validUntil)}</>}
                  {q.staffNote && <> · “{q.staffNote}”</>}
                </p>
              )}
              {(q.status === 'NEW' || q.status === 'QUOTED' || q.status === 'EXPIRED') && (
                <details open={q.status === 'NEW'}>
                  <summary className="cursor-pointer text-sm font-semibold text-emerald">{q.status === 'NEW' ? 'Answer' : 'Send a new price'}</summary>
                  <ActionForm action={answerQuoteAction.bind(null, q.id)} className="mt-3 max-w-xl">
                    <div className="grid gap-3 sm:grid-cols-2">
                      <Input label="Price with GST (₹)" name={`rupees-${q.id}`} type="number" inputMode="numeric" min={1} step="1" defaultValue={q.price ? q.price / 100 : undefined} required />
                      <Input
                        label="Making days"
                        name={`makingDays-${q.id}`}
                        type="number"
                        inputMode="numeric"
                        min={1}
                        max={365}
                        step="1"
                        defaultValue={q.makingDays ?? undefined}
                        hint="The ready date is worked out from these."
                        required
                      />
                    </div>
                    <Checkbox name={`hasEmbroidery-${q.id}`} label="Has embroidery (adds the embroidery stage in the workshop)" defaultChecked={q.hasEmbroidery} />
                    <Textarea label="Note for the customer (optional)" name={`staffNote-${q.id}`} rows={2} maxLength={1000} defaultValue={q.staffNote ?? undefined} />
                    <SubmitButton pendingLabel="Sending…">Send the quote</SubmitButton>
                  </ActionForm>
                </details>
              )}
              {(q.status === 'NEW' || q.status === 'QUOTED') && (
                <ActionForm action={closeQuoteAction.bind(null, q.id)}>
                  <SubmitButton variant="outline" pendingLabel="Closing…">
                    We can&apos;t make this (close)
                  </SubmitButton>
                </ActionForm>
              )}
            </CardBody>
          </Card>
        ))
      )}
    </div>
  )
}
