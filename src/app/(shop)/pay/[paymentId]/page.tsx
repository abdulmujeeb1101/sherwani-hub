import type { Metadata } from 'next'
import { notFound, redirect } from 'next/navigation'
import { tryPaymentAgain } from '@/actions/checkout'
import { RazorpayCheckout } from '@/components/checkout/RazorpayCheckout'
import { Button } from '@/components/ui/Button'
import { getCustomer } from '@/lib/auth/session'
import { customerPayment, ensureProviderOrder } from '@/lib/data/payments'
import { paymentProvider } from '@/lib/integrations/payments'
import { formatINR } from '@/lib/money'
import { getSettings } from '@/lib/settings'

export const metadata: Metadata = { title: 'Payment', robots: { index: false, follow: false } }

export default async function PayPage({ params }: PageProps<'/pay/[paymentId]'>) {
  const { paymentId } = await params
  const customer = await getCustomer()
  if (!customer) redirect(`/login?next=${encodeURIComponent(`/pay/${paymentId}`)}`)
  const payment = await customerPayment(paymentId, customer.id)
  if (!payment?.order) notFound()
  const order = payment.order
  if (payment.status === 'PAID') redirect(`/checkout/success?order=${order.number}`)

  const provider = paymentProvider()
  if (payment.status === 'CREATED' && provider.name === 'TEST') redirect(`/pay/test/${payment.id}`)

  return (
    <div className="mx-auto max-w-xl px-4 py-12 sm:px-6">
      <p className="font-label-caps text-xs text-emerald">Order {order.number}</p>
      {payment.status === 'CREATED' ? (
        <>
          <h1 className="mt-2 text-4xl">Pay {formatINR(payment.amount)}</h1>
          <p className="mt-3 text-ink/80">UPI, cards, net banking and wallets, through Razorpay. Charged in ₹.</p>
          <div className="mt-6">
            <RazorpayCheckout
              keyId={provider.publicKey ?? ''}
              providerOrderId={(await ensureProviderOrder(payment.id)).providerOrderId}
              paymentId={payment.id}
              amount={payment.amount}
              orderNumber={order.number}
              shopName={(await getSettings()).shop.name}
              prefill={{ name: customer.name ?? '', contact: customer.phone, email: customer.email ?? '' }}
            />
          </div>
        </>
      ) : (
        <>
          <h1 className="mt-2 text-4xl">The payment didn&apos;t go through</h1>
          <p className="mt-3 text-ink/80">Nothing was charged. Your order is saved; you can try again.</p>
          {order.status === 'PENDING_PAYMENT' && (
            <form action={tryPaymentAgain.bind(null, order.number)} className="mt-6">
              <Button type="submit" size="lg">
                Try again
              </Button>
            </form>
          )}
        </>
      )}
    </div>
  )
}
