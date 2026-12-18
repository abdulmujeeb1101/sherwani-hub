// Razorpay (UPI, cards, net banking, wallets, EMI, international cards) over its REST API.
// Signatures are HMAC-SHA256: the checkout's over "order_id|payment_id" with the key secret, a
// webhook's over the raw body with the webhook secret.
import { createHmac, timingSafeEqual } from 'node:crypto'
import type { PaymentProvider } from '@/lib/integrations/payments/types'

const API = 'https://api.razorpay.com/v1'

export type RazorpayConfig = { keyId: string; keySecret: string; webhookSecret: string }

function sameHex(expected: string, given: string): boolean {
  const a = Buffer.from(expected)
  const b = Buffer.from(given)
  return a.length === b.length && timingSafeEqual(a, b)
}

export function razorpayProvider(cfg: RazorpayConfig): PaymentProvider {
  const auth = `Basic ${Buffer.from(`${cfg.keyId}:${cfg.keySecret}`).toString('base64')}`

  async function post<T>(path: string, body: unknown): Promise<T> {
    const res = await fetch(`${API}${path}`, {
      method: 'POST',
      headers: { Authorization: auth, 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    })
    const json = (await res.json().catch(() => ({}))) as { error?: { description?: string } }
    if (!res.ok) throw new Error(`Razorpay ${path} failed (${res.status}): ${json.error?.description ?? 'no details'}`)
    return json as T
  }

  return {
    name: 'RAZORPAY',
    publicKey: cfg.keyId,
    async createIntent({ paymentId, amount, receipt }) {
      const order = await post<{ id: string }>('/orders', {
        amount,
        currency: 'INR',
        receipt: receipt.slice(0, 40),
        notes: { paymentId },
      })
      return { providerOrderId: order.id }
    },
    verifyCheckout({ providerOrderId, providerPaymentId, signature }) {
      const expected = createHmac('sha256', cfg.keySecret).update(`${providerOrderId}|${providerPaymentId}`).digest('hex')
      return sameHex(expected, signature)
    },
    verifyWebhook(rawBody, signature) {
      if (!cfg.webhookSecret) return false
      return sameHex(createHmac('sha256', cfg.webhookSecret).update(rawBody).digest('hex'), signature)
    },
    async createPaymentLink({ paymentId, amount, description, customer, expireBy }) {
      const link = await post<{ id: string; short_url: string }>('/payment_links', {
        amount,
        currency: 'INR',
        description,
        reference_id: paymentId,
        customer: { name: customer.name ?? undefined, contact: customer.phone, email: customer.email ?? undefined },
        // The shop sends the link itself, on WhatsApp.
        notify: { sms: false, email: false },
        ...(expireBy ? { expire_by: Math.floor(expireBy.getTime() / 1000) } : {}),
        notes: { paymentId },
      })
      return { id: link.id, url: link.short_url }
    },
    async refund({ providerPaymentId, amount }) {
      const refund = await post<{ id: string }>(`/payments/${encodeURIComponent(providerPaymentId)}/refund`, { amount })
      return { id: refund.id }
    },
  }
}

/** Razorpay from RAZORPAY_KEY_ID / RAZORPAY_KEY_SECRET / RAZORPAY_WEBHOOK_SECRET, or null without keys. */
export function razorpayFromEnv(env: NodeJS.ProcessEnv = process.env): PaymentProvider | null {
  const keyId = env.RAZORPAY_KEY_ID
  const keySecret = env.RAZORPAY_KEY_SECRET
  if (!keyId || !keySecret) return null
  return razorpayProvider({ keyId, keySecret, webhookSecret: env.RAZORPAY_WEBHOOK_SECRET ?? '' })
}
