// Staff changes to one ordered outfit: confirm measurements and change the design (until
// cutting), add paid extras, and change the price (sales within their limit; both with a reason).
import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { ArrowLeft, Palette } from 'lucide-react'
import { addExtraAction, adjustPriceAction, confirmMeasurementsAction, staffChangeDesign } from '@/actions/admin/orders'
import { ActionForm, SubmitButton } from '@/components/admin/ActionForm'
import { Studio } from '@/components/studio/Studio'
import { Badge } from '@/components/ui/Badge'
import { LinkButton } from '@/components/ui/Button'
import { Card, CardBody } from '@/components/ui/Card'
import { Input } from '@/components/ui/Input'
import { Select } from '@/components/ui/Select'
import { Textarea } from '@/components/ui/Textarea'
import { requireStaff } from '@/lib/auth/session'
import { loadStudioCatalog, quoteDesign } from '@/lib/data/studio'
import { db } from '@/lib/db'
import { istDate } from '@/lib/dates'
import { isCustomerEditable } from '@/lib/domain/stages'
import { DesignConfigSchema } from '@/lib/domain/types'
import { MEASUREMENT_GROUPS, MEASUREMENT_LABELS } from '@/lib/measure-guide'
import { formatINR } from '@/lib/money'
import { getSettings } from '@/lib/settings'
import { STAGE_NAMES } from '@/lib/stage-names'

export const metadata: Metadata = { title: 'Change outfit' }

const STATUS = {
  PENDING: 'Not confirmed',
  STANDARD_SIZE: 'Standard size',
  ESTIMATE: 'Estimate',
  CONFIRMED: 'Confirmed',
  NOT_NEEDED: 'Not needed',
} as const

export default async function StaffEditItemPage({ params, searchParams }: PageProps<'/admin/orders/[id]/items/[itemId]/edit'>) {
  const staff = await requireStaff('OWNER', 'SALES')
  const { id, itemId } = await params
  const part = (await searchParams).part
  const item = await db.orderItem.findFirst({
    where: { id: itemId, orderId: id },
    include: { order: { select: { id: true, number: true, rush: true, status: true } }, style: { select: { name: true } }, lines: true },
  })
  if (!item || !item.stage) notFound()
  const settings = await getSettings()
  const orderPath = `/admin/orders/${id}`
  const open = item.order.status !== 'CANCELLED' && item.order.status !== 'PENDING_PAYMENT' && item.stage !== 'DELIVERED'
  const reshape = open && isCustomerEditable(item.stage)
  const design = DesignConfigSchema.safeParse(item.design)

  if (part === 'design' && reshape && item.kind === 'DESIGN' && design.success) {
    const [catalog, initialQuote] = await Promise.all([loadStudioCatalog(design.data.garmentType), quoteDesign(design.data, { rush: item.order.rush })])
    return (
      <Studio
        catalog={catalog}
        initialDesign={design.data}
        initialQuote={initialQuote.ok ? { ok: true, price: initialQuote.price } : initialQuote}
        styleName={item.style?.name ?? item.title}
        saved={null}
        signedIn
        profiles={[]}
        appUrl={process.env.APP_URL ?? 'http://localhost:3000'}
        shopName={settings.shop.name}
        advancePercent={settings.payments.advancePercent}
        rushPercent={settings.deadline.rushPercent}
        today={istDate(new Date())}
        edit={{
          action: staffChangeDesign.bind(null, id, item.id, item.version),
          currentTotal: initialQuote.ok ? initialQuote.price.total : item.lineTotal,
          rush: item.order.rush,
          doneHref: `${orderPath}/items/${item.id}/edit`,
          heading: `Change ${item.title} (${item.order.number})`,
        }}
      />
    )
  }

  const values = (item.measurements ?? {}) as Record<string, number>
  return (
    <div className="mx-auto flex max-w-4xl flex-col gap-6">
      <Link href={orderPath} className="inline-flex items-center gap-1 text-sm font-semibold text-emerald hover:underline">
        <ArrowLeft className="h-4 w-4" aria-hidden /> Order {item.order.number}
      </Link>
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="text-4xl">{item.title}</h1>
        <Badge tone="emerald">{STAGE_NAMES[item.stage]}</Badge>
        <span className="text-sm text-ink/70">{formatINR(item.lineTotal)}</span>
      </div>
      {!open && <p className="rounded-md bg-cream px-4 py-3 text-sm">This outfit can&apos;t be changed: the order is {item.order.status.toLowerCase().replace('_', ' ')}.</p>}
      {open && !reshape && (
        <p className="rounded-md bg-cream px-4 py-3 text-sm">Cutting has started: the design and measurements are fixed. You can still add paid extras.</p>
      )}

      {reshape && item.kind === 'DESIGN' && design.success && (
        <LinkButton href={`?part=design`} variant="outline" className="self-start">
          <Palette className="h-4 w-4" aria-hidden /> Change the design in the studio
        </LinkButton>
      )}

      {reshape && (
        <Card>
          <CardBody>
            <div className="mb-3 flex flex-wrap items-center gap-2">
              <h2 className="text-2xl">Measurements</h2>
              <Badge tone={item.measurementStatus === 'CONFIRMED' ? 'emerald' : 'gold'}>{STATUS[item.measurementStatus]}</Badge>
            </div>
            <p className="mb-4 text-sm text-ink/70">In cm. Saving marks them confirmed by the shop, so cutting can start. A bigger chest may cost more fabric.</p>
            <ActionForm action={confirmMeasurementsAction.bind(null, id, item.id)}>
              {MEASUREMENT_GROUPS.map((g) => (
                <fieldset key={g.title} className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                  <legend className="col-span-full mb-1 text-sm font-semibold">{g.title}</legend>
                  {g.fields.map((f) => (
                    <Input
                      key={f}
                      label={MEASUREMENT_LABELS[f] + (f === 'weight_kg' ? ' (kg)' : '')}
                      name={`m_${f}`}
                      type="number"
                      inputMode="decimal"
                      step="0.1"
                      defaultValue={typeof values[f] === 'number' ? String(values[f]) : ''}
                    />
                  ))}
                </fieldset>
              ))}
              <SubmitButton>Confirm measurements</SubmitButton>
            </ActionForm>
          </CardBody>
        </Card>
      )}

      {open && (
        <div className="grid gap-6 md:grid-cols-2">
          <Card>
            <CardBody>
              <h2 className="mb-1 text-2xl">Add a paid extra</h2>
              <p className="mb-3 text-sm text-ink/70">Something agreed with the customer, e.g. more embroidery at the trial. It goes on the balance.</p>
              <ActionForm action={addExtraAction.bind(null, id, item.id, item.version)}>
                <Input label="What" name="label" maxLength={80} required />
                <Input label="Price incl. GST (₹)" name="rupees" type="number" inputMode="numeric" min={1} step="1" required />
                <SubmitButton>Add extra</SubmitButton>
              </ActionForm>
            </CardBody>
          </Card>
          <Card>
            <CardBody>
              <h2 className="mb-1 text-2xl">Change the price</h2>
              <p className="mb-3 text-sm text-ink/70">
                {staff.role === 'OWNER'
                  ? 'Any amount, with a reason.'
                  : `Up to ${settings.policies.salesMaxDiscountPercent}% off this outfit, with a reason. More needs the owner.`}
              </p>
              <ActionForm action={adjustPriceAction.bind(null, id, item.id, item.version)}>
                <Select
                  label="Change"
                  name="direction"
                  options={[
                    { value: 'OFF', label: 'Take off' },
                    ...(staff.role === 'OWNER' ? [{ value: 'ADD', label: 'Add on' }] : []),
                  ]}
                />
                <Input label="Amount (₹)" name="rupees" type="number" inputMode="numeric" min={1} step="1" required />
                <Textarea label="Reason" name="reason" rows={2} maxLength={300} required />
                <SubmitButton>Change price</SubmitButton>
              </ActionForm>
            </CardBody>
          </Card>
        </div>
      )}

      <Card>
        <CardBody>
          <h2 className="mb-2 text-2xl">Price lines</h2>
          <ul className="flex flex-col gap-1 text-sm">
            {item.lines.map((l) => (
              <li key={l.id} className="flex justify-between gap-4">
                <span>{l.label}</span>
                <span>{formatINR(l.amount)}</span>
              </li>
            ))}
          </ul>
          <p className="mt-2 text-xs text-ink/60">After the order discount. GST is included.</p>
        </CardBody>
      </Card>
    </div>
  )
}
