import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { CheckCircle2, Clock, FileText } from 'lucide-react'
import { LinkButton } from '@/components/ui/Button'
import { GoldDivider } from '@/components/ui/motifs'
import { requireCustomer } from '@/lib/auth/session'
import { getMyOrderSummary } from '@/lib/data/account'
import { formatINR } from '@/lib/money'

export const metadata: Metadata = { title: 'Thank you', robots: { index: false, follow: false } }

export default async function CheckoutSuccessPage({ searchParams }: PageProps<'/checkout/success'>) {
  const { order: number } = await searchParams
  const customer = await requireCustomer('/account')
  if (typeof number !== 'string') notFound()
  const order = await getMyOrderSummary(customer.id, number)
  if (!order) notFound()
  const confirmed = order.status !== 'PENDING_PAYMENT'

  return (
    <div className="mx-auto max-w-2xl px-4 py-14 text-center sm:px-6">
      {confirmed ? (
        <CheckCircle2 className="mx-auto h-14 w-14 text-emerald" aria-hidden />
      ) : (
        <Clock className="mx-auto h-14 w-14 text-gold" aria-hidden />
      )}
      <h1 className="mt-4 text-4xl sm:text-5xl">{confirmed ? 'Thank you! Your order is confirmed' : 'Waiting for your payment'}</h1>
      <p className="mt-3 text-lg text-ink/80">
        Order <span className="font-semibold text-ink">{order.number}</span>
      </p>
      {confirmed ? (
        <p className="mt-2 text-ink/75">
          We have received {formatINR(order.amountPaid)}. We send updates on WhatsApp as your outfit is made.
        </p>
      ) : (
        <p className="mt-2 text-ink/75">
          If you have paid, it can take a minute to show.{' '}
          <Link href={`/checkout/success?order=${order.number}`} className="font-semibold text-emerald underline">
            Refresh
          </Link>
        </p>
      )}

      <GoldDivider className="my-8" />
      <dl className="mx-auto grid max-w-sm grid-cols-[1fr_auto] gap-x-6 gap-y-1 text-left text-sm">
        <dt className="text-ink/70">Order total</dt>
        <dd className="text-right">{formatINR(order.total)}</dd>
        <dt className="text-ink/70">Paid</dt>
        <dd className="text-right">{formatINR(order.amountPaid)}</dd>
        <dt className="text-ink/70">To pay when it&apos;s ready</dt>
        <dd className="text-right font-semibold">{formatINR(Math.max(0, order.total - order.amountPaid))}</dd>
      </dl>
      {order.invoices.length > 0 && (
        <ul className="mt-6 flex flex-col items-center gap-1 text-sm">
          {order.invoices.map((r) => (
            <li key={r.id}>
              <Link href={`/documents/${r.id}`} className="inline-flex items-center gap-1.5 font-semibold text-emerald hover:underline">
                <FileText className="h-4 w-4" aria-hidden /> Receipt {r.number}
              </Link>
            </li>
          ))}
        </ul>
      )}
      <div className="mt-8 flex flex-wrap justify-center gap-3">
        <LinkButton href={`/account/orders/${order.number}`}>Follow your order</LinkButton>
        <LinkButton href="/" variant="outline">
          Back to the shop
        </LinkButton>
      </div>
    </div>
  )
}
