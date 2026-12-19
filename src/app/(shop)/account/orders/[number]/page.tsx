// One of the customer's orders: progress with stage photos, money and documents, and what they
// can still do: change an outfit before cutting, pay the balance, ask for an alteration.
import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { ArrowLeft, Pencil } from 'lucide-react'
import { tryPaymentAgain } from '@/actions/checkout'
import { applyMyMeasurements, payMyBalance, requestMyAlteration } from '@/actions/orders'
import { OrderTimelineView } from '@/components/account/OrderTimelineView'
import { ActionForm, SubmitButton } from '@/components/admin/ActionForm'
import { Badge } from '@/components/ui/Badge'
import { Button, LinkButton } from '@/components/ui/Button'
import { Select } from '@/components/ui/Select'
import { Textarea } from '@/components/ui/Textarea'
import { requireCustomer } from '@/lib/auth/session'
import { listMeasurementProfiles } from '@/lib/data/account'
import { ALTERATION_LABELS } from '@/lib/data/alterations'
import { orderTimeline } from '@/lib/data/tracking'
import { db } from '@/lib/db'
import { isCustomerEditable, ORDER_STATUS_LABELS } from '@/lib/domain/stages'
import { formatINR } from '@/lib/money'
import { getSettings } from '@/lib/settings'

export const metadata: Metadata = { title: 'Your order' }

const dateFmt = new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Kolkata' })

export default async function MyOrderPage({ params }: PageProps<'/account/orders/[number]'>) {
  const { number } = await params
  const customer = await requireCustomer(`/account/orders/${number}`)
  const order = await db.order.findFirst({
    where: { number: decodeURIComponent(number), customerId: customer.id },
    include: {
      items: {
        orderBy: { createdAt: 'asc' },
        include: { alterations: { orderBy: { createdAt: 'desc' }, include: { payments: { select: { id: true, status: true } } } } },
      },
      invoices: { orderBy: { issuedAt: 'asc' }, select: { id: true, kind: true, number: true } },
    },
  })
  if (!order) notFound()
  const [timeline, profiles, changes, { policies }] = await Promise.all([
    orderTimeline(order.id),
    listMeasurementProfiles(customer.id),
    db.itemChange.findMany({ where: { orderItem: { orderId: order.id } }, orderBy: { createdAt: 'desc' }, take: 20, include: { orderItem: { select: { title: true } } } }),
    getSettings(),
  ])
  const balance = Math.max(0, order.total - order.amountPaid)
  const live = order.status !== 'CANCELLED' && order.status !== 'PENDING_PAYMENT'

  return (
    <div className="flex flex-col gap-8">
      <Link href="/account" className="inline-flex items-center gap-1 text-sm font-semibold text-emerald hover:underline">
        <ArrowLeft className="h-4 w-4" aria-hidden /> All orders
      </Link>
      <div className="flex flex-wrap items-center gap-3">
        <h2 className="text-3xl">Order {order.number}</h2>
        <Badge tone={order.status === 'CANCELLED' ? 'maroon' : order.status === 'PENDING_PAYMENT' ? 'gold' : 'emerald'}>
          {ORDER_STATUS_LABELS[order.status]}
        </Badge>
      </div>

      <section aria-label="Payment" className="rounded-xl border border-ink/10 bg-white p-5">
        <dl className="grid grid-cols-[1fr_auto] gap-y-1 text-sm sm:max-w-sm">
          <dt>Total</dt>
          <dd className="text-right font-semibold">{formatINR(order.total)}</dd>
          <dt>Paid</dt>
          <dd className="text-right">{formatINR(order.amountPaid)}</dd>
          {order.creditIssued > 0 && (
            <>
              <dt className="text-ink/70">Moved to your store credit</dt>
              <dd className="text-right text-ink/70">{formatINR(order.creditIssued)}</dd>
            </>
          )}
          {order.status !== 'CANCELLED' && (
            <>
              <dt className="font-semibold">Left to pay</dt>
              <dd className="text-right font-semibold">{formatINR(balance)}</dd>
            </>
          )}
        </dl>
        {order.status === 'PENDING_PAYMENT' && (
          <form action={tryPaymentAgain.bind(null, order.number)} className="mt-4">
            <Button type="submit">Pay the advance</Button>
          </form>
        )}
        {live && balance > 0 && (
          <form action={payMyBalance.bind(null, order.number)} className="mt-4">
            <Button type="submit">Pay {formatINR(balance)} now</Button>
          </form>
        )}
        {order.invoices.length > 0 && (
          <ul className="mt-4 flex flex-wrap gap-3 border-t border-ink/10 pt-3 text-sm">
            {order.invoices.map((inv) => (
              <li key={inv.id}>
                <Link href={`/documents/${inv.id}`} target="_blank" className="font-semibold text-emerald hover:underline">
                  {inv.kind === 'RECEIPT' ? 'Receipt' : 'Tax invoice'} {inv.number}
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      {timeline && (
        <section aria-labelledby="progress">
          <h3 id="progress" className="mb-3 text-2xl">
            Progress
          </h3>
          <OrderTimelineView timeline={timeline} />
        </section>
      )}

      {live &&
        order.items.map((item) => {
          const editable = isCustomerEditable(item.stage) && item.stage !== null
          const openJob = item.alterations.find((a) => a.status !== 'DONE' && a.status !== 'CANCELLED')
          if (!editable && item.stage !== 'DELIVERED' && item.alterations.length === 0) return null
          return (
            <section key={item.id} aria-label={`Changes to ${item.title}`} className="rounded-xl border border-ink/10 bg-white p-5">
              <h3 className="text-xl">{item.title}</h3>
              {editable && (
                <div className="mt-3 flex flex-col gap-4">
                  <p className="text-sm text-ink/75">
                    You can change this outfit until cutting starts. The price is worked out again; a rise is added to what&apos;s left to pay,
                    and a drop below what you&apos;ve paid becomes store credit.
                  </p>
                  {item.kind === 'DESIGN' && item.design && (
                    <LinkButton href={`/account/orders/${order.number}/edit/${item.id}`} variant="outline" className="self-start">
                      <Pencil className="h-4 w-4" aria-hidden /> Change the design
                    </LinkButton>
                  )}
                  {profiles.length > 0 && (
                    <ActionForm action={applyMyMeasurements.bind(null, item.id, item.version)} className="sm:max-w-sm">
                      <Select
                        label="Use these measurements"
                        name="profileId"
                        options={[{ value: '', label: 'Choose…' }, ...profiles.map((p) => ({ value: p.id, label: p.relation ? `${p.name} (${p.relation})` : p.name }))]}
                      />
                      <SubmitButton variant="outline">Use these measurements</SubmitButton>
                    </ActionForm>
                  )}
                </div>
              )}
              {item.alterations.length > 0 && (
                <ul className="mt-3 flex flex-col gap-2 text-sm">
                  {item.alterations.map((a) => {
                    const unpaid = a.payments.find((p) => p.status === 'CREATED')
                    return (
                      <li key={a.id} className="rounded-md bg-cream/60 px-3 py-2">
                        <span className="font-semibold">Alteration: {ALTERATION_LABELS[a.status]}</span>
                        <span className="text-ink/70">
                          {' '}
                          · {dateFmt.format(a.createdAt)} · {a.free ? 'free' : a.price > 0 ? formatINR(a.price) : 'price to follow'}
                        </span>
                        <p className="text-ink/80">{a.description}</p>
                        {unpaid && (
                          <Link href={`/pay/${unpaid.id}`} className="font-semibold text-emerald underline">
                            Pay {formatINR(a.price)}
                          </Link>
                        )}
                      </li>
                    )
                  })}
                </ul>
              )}
              {item.stage === 'DELIVERED' && !openJob && (
                <ActionForm action={requestMyAlteration.bind(null, item.id)} className="mt-4 sm:max-w-lg">
                  <Textarea
                    label="Need an alteration?"
                    name="description"
                    rows={3}
                    maxLength={1000}
                    hint={`Free within ${policies.alterationDays} days of delivery${order.deliveredAt ? ` (delivered ${dateFmt.format(order.deliveredAt)})` : ''}.`}
                    required
                  />
                  <SubmitButton variant="outline" pendingLabel="Sending…">
                    Request alteration
                  </SubmitButton>
                </ActionForm>
              )}
            </section>
          )
        })}

      {changes.length > 0 && (
        <section aria-labelledby="changes">
          <h3 id="changes" className="mb-2 text-2xl">
            Changes
          </h3>
          <ul className="flex flex-col gap-1 text-sm text-ink/80">
            {changes.map((c) => (
              <li key={c.id}>
                {dateFmt.format(c.createdAt)} · {c.orderItem.title} changed
                {c.actorKind === 'STAFF' ? ' by the shop' : ''}
                {c.priceDelta !== 0 && ` · total ${c.priceDelta > 0 ? '+' : '−'}${formatINR(Math.abs(c.priceDelta))}`}
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  )
}
