// One shape for every payment provider, so checkout code never depends on which one is set up.

export type PaymentProviderName = 'RAZORPAY' | 'TEST'

export type PaymentProvider = {
  name: PaymentProviderName
  /** The key the browser checkout needs (Razorpay's key id); null for the stand-in. */
  publicKey: string | null
  /** Starts a payment with the provider. Amounts are paise. */
  createIntent(i: { paymentId: string; amount: number; receipt: string }): Promise<{ providerOrderId: string }>
  /** Checks the signature the browser checkout returns. */
  verifyCheckout(i: { providerOrderId: string; providerPaymentId: string; signature: string }): boolean
  /** Checks a webhook's signature over its raw body. */
  verifyWebhook(rawBody: string, signature: string): boolean
  /** A link the customer can pay from (e.g. on WhatsApp). */
  createPaymentLink(i: {
    paymentId: string
    amount: number
    description: string
    customer: { name?: string | null; phone: string; email?: string | null }
    expireBy?: Date
  }): Promise<{ id: string; url: string }>
  refund(i: { providerPaymentId: string; amount: number }): Promise<{ id: string }>
}
