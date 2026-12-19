// The design studio in edit mode, for an outfit the customer has ordered and the workshop hasn't
// started cutting yet. Saving reprices the order (see changeItem).
import type { Metadata } from 'next'
import { notFound, redirect } from 'next/navigation'
import { changeMyDesign } from '@/actions/orders'
import { Studio } from '@/components/studio/Studio'
import { requireCustomer } from '@/lib/auth/session'
import { storedPrice } from '@/lib/data/order-changes'
import { loadStudioCatalog, quoteDesign } from '@/lib/data/studio'
import { db } from '@/lib/db'
import { istDate } from '@/lib/dates'
import { isCustomerEditable } from '@/lib/domain/stages'
import { DesignConfigSchema } from '@/lib/domain/types'
import { getSettings } from '@/lib/settings'

export const metadata: Metadata = { title: 'Change your outfit', robots: { index: false, follow: false } }

export default async function EditOrderedOutfitPage({ params }: PageProps<'/account/orders/[number]/edit/[itemId]'>) {
  const { number, itemId } = await params
  const orderPath = `/account/orders/${number}`
  const customer = await requireCustomer(`${orderPath}/edit/${itemId}`)
  const item = await db.orderItem.findFirst({
    where: { id: itemId, order: { number: decodeURIComponent(number), customerId: customer.id } },
    include: { order: { select: { rush: true, status: true } }, style: { select: { name: true } } },
  })
  if (!item || item.kind !== 'DESIGN') notFound()
  const parsed = DesignConfigSchema.safeParse(item.design)
  if (!parsed.success) notFound()
  if (!isCustomerEditable(item.stage) || item.order.status === 'CANCELLED' || item.order.status === 'PENDING_PAYMENT') redirect(orderPath)

  const design = parsed.data
  const [catalog, initialQuote, settings] = await Promise.all([
    loadStudioCatalog(design.garmentType),
    quoteDesign(design, { rush: item.order.rush }),
    getSettings(),
  ])
  return (
    <Studio
      catalog={catalog}
      initialDesign={design}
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
        action: changeMyDesign.bind(null, item.id, item.version),
        // Priced the same way as the studio's live price, so the difference shown is like for like.
        currentTotal: initialQuote.ok ? initialQuote.price.total : (storedPrice(item.priceBreakdown)?.total ?? item.lineTotal),
        rush: item.order.rush,
        doneHref: orderPath,
        heading: `Change ${item.personName ? `${item.personName}'s` : 'your'} ${item.title.toLowerCase()}`,
      }}
    />
  )
}
