// Which payment provider the shop uses: PAYMENTS_PROVIDER=test (the stand-in) or razorpay.
import { razorpayFromEnv } from '@/lib/integrations/payments/razorpay'
import { testProvider } from '@/lib/integrations/payments/test'
import type { PaymentProvider } from '@/lib/integrations/payments/types'

export function paymentProvider(env: NodeJS.ProcessEnv = process.env): PaymentProvider {
  if ((env.PAYMENTS_PROVIDER ?? 'test') === 'razorpay') {
    const razorpay = razorpayFromEnv(env)
    if (!razorpay) throw new Error('PAYMENTS_PROVIDER is razorpay, but RAZORPAY_KEY_ID or RAZORPAY_KEY_SECRET is missing.')
    return razorpay
  }
  return testProvider(env.APP_URL)
}

export type { PaymentProvider } from '@/lib/integrations/payments/types'
