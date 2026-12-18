'use client'
// Opens Razorpay's own checkout (UPI, cards, net banking, wallets) for one payment, then sends
// its signed answer to the server, which checks it before anything counts as paid.
import { useState } from 'react'
import Script from 'next/script'
import { Lock } from 'lucide-react'
import { confirmRazorpayPayment } from '@/actions/checkout'
import { Button } from '@/components/ui/Button'
import { formatINR } from '@/lib/money'

type RazorpayResponse = { razorpay_payment_id: string; razorpay_order_id: string; razorpay_signature: string }
type RazorpayInstance = { open(): void }
type RazorpayConstructor = new (options: Record<string, unknown>) => RazorpayInstance

export function RazorpayCheckout({
  keyId,
  providerOrderId,
  paymentId,
  amount,
  orderNumber,
  shopName,
  prefill,
}: {
  keyId: string
  providerOrderId: string
  paymentId: string
  amount: number
  orderNumber: string
  shopName: string
  prefill: { name: string; contact: string; email: string }
}) {
  const [ready, setReady] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  function open() {
    const Razorpay = (window as unknown as { Razorpay?: RazorpayConstructor }).Razorpay
    if (!Razorpay) {
      setError('The payment window could not load. Please check your connection and try again.')
      return
    }
    setError(null)
    new Razorpay({
      key: keyId,
      order_id: providerOrderId,
      amount,
      currency: 'INR',
      name: shopName,
      description: `Order ${orderNumber}`,
      prefill,
      theme: { color: '#0f6b4f' },
      handler: async (response: RazorpayResponse) => {
        setBusy(true)
        const result = await confirmRazorpayPayment(paymentId, response)
        // Success navigates to the thank-you page; only problems come back.
        if (result && !result.ok) {
          setError(result.error)
          setBusy(false)
        }
      },
    }).open()
  }

  return (
    <div className="flex flex-col items-start gap-3">
      <Script src="https://checkout.razorpay.com/v1/checkout.js" strategy="afterInteractive" onReady={() => setReady(true)} />
      <Button size="lg" onClick={open} disabled={!ready || busy}>
        <Lock className="h-4 w-4" aria-hidden /> {busy ? 'Confirming…' : `Pay ${formatINR(amount)}`}
      </Button>
      {error && (
        <p className="text-sm text-maroon" role="alert">
          {error}
        </p>
      )}
    </div>
  )
}
