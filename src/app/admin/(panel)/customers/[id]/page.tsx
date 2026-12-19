// One customer for staff: contact details, consent, measurements, orders, appointments, quotes,
// store credit and staff notes.
import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { ArrowLeft } from 'lucide-react'
import { saveCustomerNotesAction } from '@/actions/admin/customers'
import { ActionForm, SubmitButton } from '@/components/admin/ActionForm'
import { Badge } from '@/components/ui/Badge'
import { Card, CardBody } from '@/components/ui/Card'
import { Textarea } from '@/components/ui/Textarea'
import { APPOINTMENT_LABELS, APPOINTMENT_STATUS_LABELS, formatWhen } from '@/lib/appointment-labels'
import { requireStaff } from '@/lib/auth/session'
import { customerDetail } from '@/lib/data/admin-customers'
import { ORDER_STATUS_LABELS } from '@/lib/domain/stages'
import { formatINR } from '@/lib/money'
import { QUOTE_STATUS_LABELS } from '@/lib/quote-labels'
import { orderStatusTone } from '@/lib/stage-names'

export const metadata: Metadata = { title: 'Customer' }

const day = (d: Date) => d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Kolkata' })

function Section({ id, title, children }: { id: string; title: string; children: React.ReactNode }) {
  return (
    <Card>
      <CardBody>
        <section aria-labelledby={id} className="flex flex-col gap-3">
          <h2 id={id} className="text-2xl">
            {title}
          </h2>
          {children}
        </section>
      </CardBody>
    </Card>
  )
}

export default async function CustomerPage({ params }: PageProps<'/admin/customers/[id]'>) {
  await requireStaff('OWNER', 'SALES')
  const { id } = await params
  const c = await customerDetail(id)
  if (!c) notFound()
  const credit = c.credits.reduce((sum, x) => sum + x.amount, 0)
  return (
    <div className="flex flex-col gap-6">
      <Link href="/admin/customers" className="inline-flex items-center gap-1 text-sm font-semibold text-emerald hover:underline">
        <ArrowLeft className="h-4 w-4" aria-hidden /> All customers
      </Link>
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="text-4xl">{c.name ?? 'No name yet'}</h1>
        {c.notes?.startsWith('seed:') && <Badge>Demo customer</Badge>}
      </div>
      <p className="flex flex-wrap gap-x-4 gap-y-1">
        <a href={`tel:${c.phone}`} className="text-emerald underline">
          {c.phone}
        </a>
        {c.email && (
          <a href={`mailto:${c.email}`} className="text-emerald underline">
            {c.email}
          </a>
        )}
        <span className="text-ink/70">customer since {day(c.createdAt)}</span>
      </p>
      <p className="flex flex-wrap gap-2 text-sm">
        <Badge tone={c.marketingWhatsapp ? 'emerald' : 'neutral'}>{c.marketingWhatsapp ? 'Offers on WhatsApp: yes' : 'Offers on WhatsApp: no'}</Badge>
        <Badge tone={c.marketingEmail ? 'emerald' : 'neutral'}>{c.marketingEmail ? 'Offers by email: yes' : 'Offers by email: no'}</Badge>
        {credit > 0 && <Badge tone="gold">Store credit {formatINR(credit)}</Badge>}
      </p>

      <Section id="staff-notes" title="Staff notes">
        <ActionForm action={saveCustomerNotesAction.bind(null, c.id)} className="max-w-2xl">
          <Textarea label="Only staff see these" name="notes" defaultValue={c.notes ?? ''} rows={3} maxLength={2000} />
          <SubmitButton variant="outline">Save notes</SubmitButton>
        </ActionForm>
      </Section>

      <Section id="orders" title={`Orders (${c.orders.length})`}>
        {c.orders.length === 0 ? (
          <p className="text-sm text-ink/70">No orders yet.</p>
        ) : (
          <ul className="flex flex-col gap-1">
            {c.orders.map((o) => (
              <li key={o.id} className="flex flex-wrap items-center gap-3 text-sm">
                <Link href={`/admin/orders/${o.id}`} className="font-semibold text-emerald underline">
                  {o.number}
                </Link>
                <Badge tone={orderStatusTone(o.status)}>{ORDER_STATUS_LABELS[o.status]}</Badge>
                <span>{formatINR(o.total)}</span>
                {o.amountPaid < o.total && o.status !== 'CANCELLED' && <span className="text-maroon">{formatINR(o.total - o.amountPaid)} due</span>}
                <span className="text-ink/60">{day(o.createdAt)}</span>
              </li>
            ))}
          </ul>
        )}
      </Section>

      <Section id="measurements" title="Measurements">
        {c.measurementProfiles.length === 0 ? (
          <p className="text-sm text-ink/70">None saved.</p>
        ) : (
          <ul className="flex flex-col gap-2 text-sm">
            {c.measurementProfiles.map((m) => (
              <li key={m.id}>
                <strong>{m.name}</strong>
                {m.relation && ` (${m.relation})`} · {m.source.toLowerCase().replaceAll('_', ' ')} · updated {day(m.updatedAt)}
                <span className="block text-ink/70">
                  {Object.entries((m.values ?? {}) as Record<string, number>)
                    .map(([k, v]) => `${k.replaceAll('_', ' ')} ${v}`)
                    .join(' · ')}{' '}
                  (cm)
                </span>
              </li>
            ))}
          </ul>
        )}
      </Section>

      <Section id="appointments" title="Appointments">
        {c.appointments.length === 0 ? (
          <p className="text-sm text-ink/70">None.</p>
        ) : (
          <ul className="flex flex-col gap-1 text-sm">
            {c.appointments.map((a) => (
              <li key={a.id}>
                {formatWhen(a.startsAt)} · {APPOINTMENT_LABELS[a.type]} · {APPOINTMENT_STATUS_LABELS[a.status]}
              </li>
            ))}
          </ul>
        )}
      </Section>

      <Section id="quotes" title="Quote requests">
        {c.quotes.length === 0 ? (
          <p className="text-sm text-ink/70">None.</p>
        ) : (
          <ul className="flex flex-col gap-1 text-sm">
            {c.quotes.map((q) => (
              <li key={q.id}>
                {day(q.createdAt)} · {QUOTE_STATUS_LABELS[q.status]}
                {q.price !== null && ` · ${formatINR(q.price)}`} · <span className="text-ink/70">{q.description.slice(0, 80)}</span>
              </li>
            ))}
          </ul>
        )}
      </Section>

      {c.addresses.length > 0 && (
        <Section id="addresses" title="Addresses">
          <ul className="flex flex-col gap-2 text-sm">
            {c.addresses.map((a) => (
              <li key={a.id}>
                <strong>{a.label}</strong>: {[a.name, a.line1, a.line2, a.city, a.state, a.postalCode, a.country].filter(Boolean).join(', ')} · {a.phone}
              </li>
            ))}
          </ul>
        </Section>
      )}
    </div>
  )
}
