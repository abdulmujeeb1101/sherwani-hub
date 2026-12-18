// The stand-in payment page, only while PAYMENTS_PROVIDER=test (production refuses that setting).
import type { Metadata } from 'next'
import { notFound, redirect } from 'next/navigation'
import { FlaskConical } from 'lucide-react'
import { completeTestPayment } from '@/actions/checkout'
import { Button } from '@/components/ui/Button'
import { getCustomer } from '@/lib/auth/session'
import { customerPayment } from '@/lib/data/payments'
import { paymentProvider } from '@/lib/integrations/payments'
import { formatINR } from '@/lib/money'

export const metadata: Metadata = { title: 'Test payment', robots: { index: false, follow: false } }

export default async function TestPaymentPage({ params }: PageProps<'/pay/test/[paymentId]'>) {
  if (paymentProvider().name !== 'TEST') notFound()
  const { paymentId } = await params
  const customer = await getCustomer()
  if (!customer) redirect(`/login?next=${encodeURIComponent(`/pay/test/${paymentId}`)}`)
  const payment = await customerPayment(paymentId, customer.id)
  if (!payment?.order) notFound()
  if (payment.status !== 'CREATED') redirect(`/pay/${payment.id}`)

  return (
    <div className="mx-auto max-w-xl px-4 py-12 sm:px-6">
      <p className="flex items-start gap-2 rounded-lg border border-dashed border-gold bg-gold-light/25 px-4 py-3 text-sm">
        <FlaskConical className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
        Test payment: no money moves. This page stands in for Razorpay until the shop adds its keys.
      </p>
      <p className="mt-8 font-label-caps text-xs text-emerald">Order {payment.order.number}</p>
      <h1 className="mt-2 text-4xl">Pay {formatINR(payment.amount)}</h1>
      <div className="mt-8 flex flex-wrap gap-3">
        <form action={completeTestPayment.bind(null, payment.id, 'success')}>
          <Button type="submit" size="lg">
            Payment succeeds
          </Button>
        </form>
        <form action={completeTestPayment.bind(null, payment.id, 'fail')}>
          <Button type="submit" size="lg" variant="outline">
            Payment fails
          </Button>
        </form>
      </div>
    </div>
  )
}
