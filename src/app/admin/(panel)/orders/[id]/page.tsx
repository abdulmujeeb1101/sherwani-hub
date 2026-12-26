// One order for the front desk: customer, outfits and their stages, money, documents, and the
// actions (counter payment, balance link, dispatch, hand-over, cancel).
import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { ArrowLeft, Pencil, Printer, Scissors } from 'lucide-react'
import {
  assignItemAction,
  cancelOrderAction,
  createAlterationAction,
  moveAlterationAction,
  priceAlterationAction,
  markDeliveredAction,
  processRefundAction,
  recordPaymentAction,
  sendBalanceLinkAction,
  setTrackingAction,
} from '@/actions/admin/orders'
import { ActionForm, SubmitButton } from '@/components/admin/ActionForm'
import { StageMover } from '@/components/admin/StageMover'
import { Badge } from '@/components/ui/Badge'
import { Card, CardBody } from '@/components/ui/Card'
import { Checkbox } from '@/components/ui/Checkbox'
import { Input } from '@/components/ui/Input'
import { Select } from '@/components/ui/Select'
import { Textarea } from '@/components/ui/Textarea'
import { requireStaff } from '@/lib/auth/session'
import { getOrderForStaff } from '@/lib/data/admin-orders'
import { ALTERATION_LABELS, alterationsForOrder, nextAlterationSteps } from '@/lib/data/alterations'
import { orderChanges } from '@/lib/data/order-changes'
import { activeTailors } from '@/lib/data/production'
import { nextStages, ORDER_STATUS_LABELS } from '@/lib/domain/stages'
import { formatINR } from '@/lib/money'
import { orderStatusTone, STAGE_NAMES } from '@/lib/stage-names'

export const metadata: Metadata = { title: 'Order' }

const dateFmt = new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Kolkata' })
const timeFmt = new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Kolkata' })

const METHOD_LABELS: Record<string, string> = {
  RAZORPAY: 'Online',
  TEST: 'Test payment',
  CASH: 'Cash',
  UPI_COUNTER: 'UPI at the shop',
  CARD_COUNTER: 'Card at the shop',
  GIFT_CARD: 'Gift card',
  STORE_CREDIT: 'Store credit',
}
/** Payments that go back through the payment provider; the rest are handed back at the shop. */
const ONLINE_METHODS = new Set(['RAZORPAY', 'TEST'])
const REFUND_LABELS = {
  CREATED: { label: 'to give back', tone: 'gold' },
  FAILED: { label: 'failed: try again', tone: 'maroon' },
  PROCESSED: { label: 'done', tone: 'emerald' },
} as const
const FULFILMENT_LABELS = { PICKUP: 'Collect from the shop', COURIER_IN: 'Courier in India', COURIER_INTL: 'Courier abroad' } as const
const MEASUREMENT_LABELS = {
  PENDING: 'Measurements needed',
  STANDARD_SIZE: 'Standard size',
  ESTIMATE: 'Estimate (confirm at trial)',
  CONFIRMED: 'Measurements confirmed',
  NOT_NEEDED: 'No measurements needed',
} as const

type StoredAddress = { name?: string; phone?: string; line1?: string; line2?: string | null; city?: string; state?: string; postalCode?: string; country?: string }

export default async function OrderPage({ params }: PageProps<'/admin/orders/[id]'>) {
  const staff = await requireStaff('OWNER', 'SALES')
  const { id } = await params
  const order = await getOrderForStaff(id)
  if (!order) notFound()
  const [alterations, changes, tailors] = await Promise.all([alterationsForOrder(order.id), orderChanges(order.id), activeTailors()])

  // A cancelled order owes nothing (what goes back is listed under "Money to give back").
  const balance = order.status === 'CANCELLED' ? 0 : Math.max(0, order.total - order.amountPaid)
  const open = order.status !== 'CANCELLED' && order.status !== 'DELIVERED' && order.status !== 'COMPLETED'
  const made = order.items.filter((i) => i.stage !== null)
  const allReady = made.length > 0 && made.every((i) => i.stage === 'READY' || i.stage === 'DELIVERED') && made.some((i) => i.stage === 'READY')
  const address = order.address as StoredAddress | null
  const isOwner = staff.role === 'OWNER'
  const refunds = order.payments.flatMap((p) => p.refunds.map((r) => ({ ...r, method: p.method })))

  return (
    <div className="flex flex-col gap-6">
      <Link href="/admin/orders" className="inline-flex items-center gap-1 text-sm font-semibold text-emerald hover:underline">
        <ArrowLeft className="h-4 w-4" aria-hidden /> All orders
      </Link>

      <div className="flex flex-wrap items-center gap-3">
        <h1 className="text-4xl">{order.number}</h1>
        <Badge tone={orderStatusTone(order.status)}>{ORDER_STATUS_LABELS[order.status]}</Badge>
        {order.rush && <Badge tone="maroon">Rush</Badge>}
        <span className="text-sm text-ink/65">Placed {timeFmt.format(order.createdAt)}</span>
      </div>
      {order.status === 'CANCELLED' && (
        <p className="rounded-lg border border-maroon/30 bg-maroon/5 px-4 py-3 text-sm">
          Cancelled {order.cancelledAt ? dateFmt.format(order.cancelledAt) : ''}: {order.cancelReason}
        </p>
      )}

      <div className="grid gap-6 lg:grid-cols-[1fr_22rem]">
        <div className="flex min-w-0 flex-col gap-6">
          <section aria-labelledby="outfits" className="flex flex-col gap-4">
            <h2 id="outfits" className="text-2xl">
              Outfits
            </h2>
            {order.items.map((item) => (
              <Card key={item.id}>
                <CardBody className="flex flex-col gap-4">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <p className="text-lg font-semibold">{item.title}</p>
                      <p className="text-sm text-ink/70">
                        {item.personName ? `For ${item.personName} · ` : ''}
                        {formatINR(item.lineTotal)}
                        {item.dueDate ? ` · due ${dateFmt.format(item.dueDate)}` : ''}
                      </p>
                      {item.stage && (
                        <p className="mt-1 text-sm">
                          <Badge tone={item.measurementStatus === 'CONFIRMED' ? 'emerald' : 'gold'}>{MEASUREMENT_LABELS[item.measurementStatus]}</Badge>
                        </p>
                      )}
                    </div>
                    {item.stage && (
                      <div className="flex flex-col items-end gap-2">
                        <Badge tone="emerald">{STAGE_NAMES[item.stage]}</Badge>
                        <div className="flex gap-3 text-sm font-semibold">
                          <Link href={`/admin/production/item/${item.id}`} className="inline-flex items-center gap-1 text-emerald hover:underline">
                            <Scissors className="h-4 w-4" aria-hidden /> Workshop view
                          </Link>
                          <Link href={`/admin/orders/${order.id}/job-card/${item.id}`} className="inline-flex items-center gap-1 text-emerald hover:underline">
                            <Printer className="h-4 w-4" aria-hidden /> Job card
                          </Link>
                          {item.stage !== 'DELIVERED' && order.status !== 'CANCELLED' && order.status !== 'PENDING_PAYMENT' && (
                            <Link href={`/admin/orders/${order.id}/items/${item.id}/edit`} className="inline-flex items-center gap-1 text-emerald hover:underline">
                              <Pencil className="h-4 w-4" aria-hidden /> Change
                            </Link>
                          )}
                        </div>
                      </div>
                    )}
                  </div>

                  {item.stage && open && item.stage !== 'DELIVERED' && (
                    <ActionForm action={assignItemAction.bind(null, order.id, item.id)} className="flex-row flex-wrap items-end">
                      <Select
                        label="Tailor"
                        name={`tailor-${item.id}`}
                        defaultValue={item.tailorId ?? ''}
                        options={[{ value: '', label: 'Not given to anyone' }, ...tailors.map((t) => ({ value: t.id, label: t.name }))]}
                      />
                      <Input label="Trial date" name={`trial-${item.id}`} type="date" defaultValue={item.trialDate ? item.trialDate.toISOString().slice(0, 10) : ''} />
                      <SubmitButton variant="outline" pendingLabel="Saving…">
                        Save
                      </SubmitButton>
                    </ActionForm>
                  )}

                  {item.stage && open && order.status !== 'PENDING_PAYMENT' && (
                    <StageMover
                      itemId={item.id}
                      version={item.version}
                      // Handing over happens below, for the whole order, so the tax invoice is issued.
                      next={nextStages(item.stage, item.hasEmbroidery).filter((s) => s !== 'DELIVERED')}
                      size="md"
                    />
                  )}

                  {alterations
                    .filter((a) => a.orderItem.id === item.id)
                    .map((a) => (
                      <div key={a.id} className="rounded-md border border-gold/40 bg-gold-light/15 p-3 text-sm">
                        <p>
                          <span className="font-semibold">Alteration: {ALTERATION_LABELS[a.status]}</span>
                          <span className="text-ink/70">
                            {' '}
                            · {dateFmt.format(a.createdAt)} · {a.free ? 'free' : a.price > 0 ? formatINR(a.price) : 'price not set'}
                            {a.payments.some((p) => p.status === 'PAID') && ' · paid'}
                          </span>
                        </p>
                        <p className="text-ink/80">{a.description}</p>
                        <div className="mt-2 flex flex-wrap items-end gap-2">
                          {nextAlterationSteps(a.status).map((to) => (
                            <ActionForm key={to} action={moveAlterationAction.bind(null, a.id, to)}>
                              <SubmitButton variant={to === 'CANCELLED' ? 'outline' : 'primary'} pendingLabel="Moving…">
                                {to === 'CANCELLED' ? 'Cancel' : `Move to ${ALTERATION_LABELS[to].toLowerCase()}`}
                              </SubmitButton>
                            </ActionForm>
                          ))}
                          {!a.free && !a.payments.some((p) => p.status === 'PAID') && a.status !== 'DONE' && a.status !== 'CANCELLED' && (
                            <ActionForm action={priceAlterationAction.bind(null, order.id, a.id)} className="flex-row items-end">
                              <Input label="Price (₹)" name="rupees" type="number" inputMode="numeric" min={1} step="1" required />
                              <SubmitButton variant="outline">{a.price > 0 ? 'Change price' : 'Set price'}</SubmitButton>
                            </ActionForm>
                          )}
                        </div>
                      </div>
                    ))}

                  {item.stage === 'DELIVERED' && (
                    <details className="text-sm">
                      <summary className="cursor-pointer font-semibold text-emerald">Add an alteration</summary>
                      <ActionForm action={createAlterationAction.bind(null, order.id, item.id)} className="mt-2">
                        <Textarea label="What needs changing" name="description" rows={2} maxLength={1000} required />
                        <SubmitButton>Add alteration</SubmitButton>
                      </ActionForm>
                    </details>
                  )}

                  {item.stageEvents.length > 0 && (
                    <details className="text-sm">
                      <summary className="cursor-pointer font-semibold text-ink/80">Recent moves</summary>
                      <ul className="mt-2 flex flex-col gap-1 text-ink/75">
                        {item.stageEvents.map((e) => (
                          <li key={e.id}>
                            {timeFmt.format(e.createdAt)}: {e.fromStage ? `${STAGE_NAMES[e.fromStage]} → ` : ''}
                            {STAGE_NAMES[e.toStage]}
                            {e.staff ? ` by ${e.staff.name}` : ''}
                            {e.note ? ` (“${e.note}”)` : ''}
                          </li>
                        ))}
                      </ul>
                    </details>
                  )}
                </CardBody>
              </Card>
            ))}
          </section>

          {changes.length > 0 && (
            <section aria-labelledby="changes" className="flex flex-col gap-2">
              <h2 id="changes" className="text-2xl">
                Changes
              </h2>
              <ul className="flex flex-col gap-1 rounded-lg border border-ink/10 bg-white p-4 text-sm">
                {changes.map((c) => (
                  <li key={c.id}>
                    {timeFmt.format(c.createdAt)} · {c.orderItem.title} · {c.actorKind === 'STAFF' ? 'staff' : 'customer'}
                    {c.priceDelta !== 0 && ` · total ${c.priceDelta > 0 ? '+' : '−'}${formatINR(Math.abs(c.priceDelta))}`}
                    {c.reason && <span className="text-ink/70"> · “{c.reason}”</span>}
                  </li>
                ))}
              </ul>
            </section>
          )}

          <section aria-labelledby="money" className="flex flex-col gap-3">
            <h2 id="money" className="text-2xl">
              Money
            </h2>
            <Card>
              <CardBody>
                <dl className="grid grid-cols-[1fr_auto] gap-x-6 gap-y-1 text-sm">
                  <dt>Items</dt>
                  <dd className="text-right">{formatINR(order.subtotal)}</dd>
                  {order.discountTotal > 0 && (
                    <>
                      <dt>Discount{order.coupon ? ` (${order.coupon.code})` : ''}</dt>
                      <dd className="text-right">−{formatINR(order.discountTotal)}</dd>
                    </>
                  )}
                  {order.shippingTotal > 0 && (
                    <>
                      <dt>Delivery</dt>
                      <dd className="text-right">{formatINR(order.shippingTotal)}</dd>
                    </>
                  )}
                  <dt className="text-ink/65">Of which GST</dt>
                  <dd className="text-right text-ink/65">{formatINR(order.taxTotal)}</dd>
                  <dt className="mt-2 font-semibold">Total</dt>
                  <dd className="mt-2 text-right font-semibold">{formatINR(order.total)}</dd>
                  <dt>Paid</dt>
                  <dd className="text-right">{formatINR(order.amountPaid)}</dd>
                  {order.status !== 'CANCELLED' && (
                    <>
                      <dt className={balance > 0 ? 'font-semibold text-maroon' : ''}>Balance</dt>
                      <dd className={balance > 0 ? 'text-right font-semibold text-maroon' : 'text-right'}>{formatINR(balance)}</dd>
                    </>
                  )}
                </dl>
                {order.payments.length > 0 && (
                  <ul className="mt-4 flex flex-col gap-1 border-t border-ink/10 pt-3 text-sm text-ink/75">
                    {order.payments.map((p) => (
                      <li key={p.id} className="flex justify-between gap-4">
                        <span>
                          {timeFmt.format(p.paidAt ?? p.createdAt)} · {METHOD_LABELS[p.method] ?? p.method} · {p.purpose.toLowerCase()}
                        </span>
                        <span className={p.status === 'PAID' ? 'font-semibold text-ink' : ''}>
                          {formatINR(p.amount)} {p.status !== 'PAID' && `(${p.status.toLowerCase()})`}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
                {refunds.length > 0 && (
                  <div className="mt-4 border-t border-ink/10 pt-3">
                    <h3 className="mb-2 text-base font-semibold">Money to give back</h3>
                    <ul className="flex flex-col gap-3 text-sm">
                      {refunds.map((r) => (
                        <li key={r.id} className="flex flex-col gap-2">
                          <div className="flex justify-between gap-4">
                            <span className="text-ink/75">
                              {timeFmt.format(r.createdAt)} · paid by {(METHOD_LABELS[r.method] ?? r.method).toLowerCase()} · {r.reason}
                            </span>
                            <span className="flex shrink-0 items-center gap-2 font-semibold">
                              {formatINR(r.amount)} <Badge tone={REFUND_LABELS[r.status].tone}>{REFUND_LABELS[r.status].label}</Badge>
                            </span>
                          </div>
                          {r.status !== 'PROCESSED' &&
                            (isOwner ? (
                              <div className="flex flex-wrap items-start gap-2">
                                <ActionForm action={processRefundAction.bind(null, order.id, r.id, 'REFUND')}>
                                  <SubmitButton pendingLabel="Saving…">
                                    {ONLINE_METHODS.has(r.method) ? `Refund ${formatINR(r.amount)} online` : `Mark ${formatINR(r.amount)} as given back`}
                                  </SubmitButton>
                                </ActionForm>
                                <ActionForm action={processRefundAction.bind(null, order.id, r.id, 'CREDIT')}>
                                  <SubmitButton variant="outline" pendingLabel="Saving…">
                                    Give as store credit
                                  </SubmitButton>
                                </ActionForm>
                              </div>
                            ) : (
                              <p className="text-ink/70">Waiting for the owner to give this back.</p>
                            ))}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
                {order.invoices.length > 0 && (
                  <ul className="mt-4 flex flex-wrap gap-2 border-t border-ink/10 pt-3 text-sm">
                    {order.invoices.map((inv) => (
                      <li key={inv.id}>
                        <Link href={`/documents/${inv.id}`} target="_blank" className="font-semibold text-emerald hover:underline">
                          {inv.kind === 'RECEIPT' ? 'Receipt' : 'Tax invoice'} {inv.number}
                        </Link>
                      </li>
                    ))}
                  </ul>
                )}
              </CardBody>
            </Card>
          </section>
        </div>

        <aside className="flex flex-col gap-6" aria-label="Customer and actions">
          <Card>
            <CardBody className="flex flex-col gap-1 text-sm">
              <h2 className="mb-1 text-xl">Customer</h2>
              <p className="font-semibold">{order.customer.name ?? 'No name given'}</p>
              <p>
                <a href={`tel:${order.customer.phone}`} className="text-emerald hover:underline">
                  {order.customer.phone}
                </a>
              </p>
              {order.customer.email && <p>{order.customer.email}</p>}
              <p className="mt-2 font-semibold">{FULFILMENT_LABELS[order.fulfilment]}</p>
              {address && (
                <p className="text-ink/75">
                  {[address.name, address.line1, address.line2, address.city, address.state, address.postalCode, address.country].filter(Boolean).join(', ')}
                </p>
              )}
              {order.eventDate && <p className="mt-2">Event: {dateFmt.format(order.eventDate)}</p>}
              {order.trackingNumber && (
                <p className="mt-2">
                  {order.courierName} {order.trackingNumber}
                  {order.trackingUrl && (
                    <>
                      {' · '}
                      <a href={order.trackingUrl} target="_blank" rel="noreferrer" className="text-emerald hover:underline">
                        Track
                      </a>
                    </>
                  )}
                </p>
              )}
              {order.notes && <p className="mt-2 text-ink/75">Note: {order.notes}</p>}
            </CardBody>
          </Card>

          {order.status !== 'CANCELLED' && balance > 0 && (
            <Card>
              <CardBody>
                <h2 className="mb-3 text-xl">Take a payment</h2>
                <ActionForm action={recordPaymentAction.bind(null, order.id)}>
                  <Select
                    label="How"
                    name="method"
                    options={[
                      { value: 'CASH', label: 'Cash' },
                      { value: 'UPI_COUNTER', label: 'UPI at the shop' },
                      { value: 'CARD_COUNTER', label: 'Card at the shop' },
                    ]}
                  />
                  <Input
                    label="Amount (₹, whole rupees)"
                    name="rupees"
                    type="number"
                    inputMode="numeric"
                    min={1}
                    step="1"
                    max={Math.floor(balance / 100)}
                    defaultValue={Math.floor(balance / 100)}
                    required
                  />
                  <SubmitButton pendingLabel="Saving…">Record payment</SubmitButton>
                </ActionForm>
                <ActionForm action={sendBalanceLinkAction.bind(null, order.id)} className="mt-4 border-t border-ink/10 pt-4">
                  <SubmitButton variant="outline" pendingLabel="Sending…">{`Send a link for ${formatINR(balance)}`}</SubmitButton>
                </ActionForm>
              </CardBody>
            </Card>
          )}

          {open && order.fulfilment !== 'PICKUP' && !order.dispatchedAt && allReady && (
            <Card>
              <CardBody>
                <h2 className="mb-3 text-xl">Send by courier</h2>
                <ActionForm action={setTrackingAction.bind(null, order.id)}>
                  <Input label="Courier" name="courierName" maxLength={60} required />
                  <Input label="Tracking number" name="trackingNumber" maxLength={60} required />
                  <Input label="Tracking link (optional)" name="trackingUrl" type="url" maxLength={300} />
                  {balance > 0 && isOwner && (
                    <>
                      <Checkbox name="override" label={`Send with ${formatINR(balance)} still due`} />
                      <Textarea label="Reason" name="reason" rows={2} maxLength={500} />
                    </>
                  )}
                  {balance > 0 && !isOwner && <p className="text-sm text-maroon">{formatINR(balance)} is still due. Take the payment before sending.</p>}
                  <SubmitButton pendingLabel="Saving…">Mark as dispatched</SubmitButton>
                </ActionForm>
              </CardBody>
            </Card>
          )}

          {open && allReady && (order.fulfilment === 'PICKUP' || order.dispatchedAt) && (
            <Card>
              <CardBody>
                <h2 className="mb-1 text-xl">Hand over</h2>
                <p className="mb-3 text-sm text-ink/70">Marks everything delivered and issues the GST tax invoice.</p>
                <ActionForm action={markDeliveredAction.bind(null, order.id)}>
                  {balance > 0 && isOwner && (
                    <>
                      <Checkbox name="override" label={`Hand over with ${formatINR(balance)} still due`} />
                      <Textarea label="Reason" name="reason" rows={2} maxLength={500} />
                    </>
                  )}
                  {balance > 0 && !isOwner && <p className="text-sm text-maroon">{formatINR(balance)} is still due. Take the payment first.</p>}
                  <SubmitButton pendingLabel="Saving…">Mark as delivered</SubmitButton>
                </ActionForm>
              </CardBody>
            </Card>
          )}

          {open && isOwner && (
            <Card className="border-maroon/30">
              <CardBody>
                <h2 className="mb-1 text-xl">Cancel order</h2>
                <p className="mb-3 text-sm text-ink/70">
                  Before cutting starts, what was paid goes back. After that, the advance is kept.
                </p>
                <ActionForm action={cancelOrderAction.bind(null, order.id)}>
                  <Textarea label="Reason" name="cancelReason" rows={2} maxLength={500} required />
                  <Select
                    label="Give back as"
                    name="refund"
                    options={[
                      { value: 'CREDIT', label: 'Store credit' },
                      { value: 'REFUND', label: 'Refund to how they paid' },
                    ]}
                  />
                  <Checkbox name="confirm" label="Yes, cancel this order" />
                  <SubmitButton variant="danger" pendingLabel="Cancelling…">Cancel order</SubmitButton>
                </ActionForm>
              </CardBody>
            </Card>
          )}
        </aside>
      </div>
    </div>
  )
}
