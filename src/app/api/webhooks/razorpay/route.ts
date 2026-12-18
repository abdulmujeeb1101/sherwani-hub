// POST from Razorpay when a payment is captured (or a payment link is paid). The signature over
// the raw body must match RAZORPAY_WEBHOOK_SECRET. Applying a payment is idempotent, so Razorpay's
// retries and the browser's own confirmation can both arrive safely.
import type { NextRequest } from 'next/server'
import { db } from '@/lib/db'
import { markPaymentPaid, PaymentError } from '@/lib/data/payments'
import { razorpayFromEnv } from '@/lib/integrations/payments/razorpay'

type PaymentEntity = { id: string; order_id?: string | null; amount: number; status?: string; method?: string }
type WebhookBody = {
  event?: string
  payload?: {
    payment?: { entity?: PaymentEntity }
    payment_link?: { entity?: { reference_id?: string } }
  }
}

const PAID_EVENTS = new Set(['payment.captured', 'order.paid', 'payment_link.paid'])

export async function POST(request: NextRequest) {
  const razorpay = razorpayFromEnv()
  const raw = await request.text()
  const signature = request.headers.get('x-razorpay-signature') ?? ''
  if (!razorpay || !razorpay.verifyWebhook(raw, signature)) {
    return Response.json({ error: 'Bad signature' }, { status: 401 })
  }

  let body: WebhookBody
  try {
    body = JSON.parse(raw) as WebhookBody
  } catch {
    return Response.json({ error: 'Not JSON' }, { status: 400 })
  }
  // Failed attempts are ignored on purpose: the customer can try again within the same Razorpay
  // order, and marking our payment failed would refuse that later success.
  const entity = body.payload?.payment?.entity
  if (!body.event || !PAID_EVENTS.has(body.event) || !entity) return Response.json({ ignored: body.event ?? 'no event' })

  const linkRef = body.payload?.payment_link?.entity?.reference_id
  const payment = linkRef
    ? await db.payment.findUnique({ where: { id: linkRef } })
    : entity.order_id
      ? await db.payment.findUnique({ where: { providerOrderId: entity.order_id } })
      : null
  if (!payment) return Response.json({ ignored: 'unknown payment' })

  try {
    const result = await markPaymentPaid(payment.id, { providerPaymentId: entity.id, method: 'RAZORPAY', amount: entity.amount, raw: entity })
    return Response.json({ ok: true, result })
  } catch (e) {
    if (e instanceof PaymentError) {
      // Answer 200 so Razorpay stops retrying; the payment stays open for staff to look at.
      console.error(`Razorpay webhook: ${e.code} for payment ${payment.id} (Razorpay ${entity.id})`)
      return Response.json({ ignored: e.code })
    }
    throw e
  }
}
