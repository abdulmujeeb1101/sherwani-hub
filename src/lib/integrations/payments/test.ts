// The stand-in until Razorpay keys are added: a "Test payment" page with Success and Fail buttons
// that runs the same confirmation code. Production refuses it (Task 32, assertEnv).
import type { PaymentProvider } from '@/lib/integrations/payments/types'

export const TEST_SIGNATURE = 'test_sig'

export function testProvider(appUrl: string = process.env.APP_URL ?? 'http://localhost:3000'): PaymentProvider {
  return {
    name: 'TEST',
    publicKey: null,
    async createIntent({ paymentId }) {
      return { providerOrderId: `test_order_${paymentId}` }
    },
    verifyCheckout({ signature }) {
      return signature === TEST_SIGNATURE
    },
    verifyWebhook() {
      // The stand-in sends no webhooks, so none is ever genuine.
      return false
    },
    async createPaymentLink({ paymentId }) {
      return { id: `test_link_${paymentId}`, url: `${appUrl}/pay/${paymentId}` }
    },
    async refund({ providerPaymentId }) {
      return { id: `test_refund_${providerPaymentId}` }
    },
  }
}
