'use server'
// Checkout and payment buttons. Prices are never taken from the browser: the server works them out.
import { cookies } from 'next/headers'
import { notFound, redirect } from 'next/navigation'
import { z } from 'zod'
import { getCustomer, requireCustomer } from '@/lib/auth/session'
import { updateMyContact } from '@/lib/data/account'
import { placeOrder, previewOrder, type CheckoutInput } from '@/lib/data/checkout'
import { markPaymentFailed, markPaymentPaid, PaymentError, retryPayment } from '@/lib/data/payments'
import { db } from '@/lib/db'
import type { DeadlineResult } from '@/lib/domain/deadline'
import type { Discount } from '@/lib/domain/discounts'
import type { OrderTotals } from '@/lib/domain/totals'
import { paymentProvider } from '@/lib/integrations/payments'

const Input = z.object({
  fulfilment: z.enum(['PICKUP', 'COURIER_IN', 'COURIER_INTL']),
  addressId: z.string().max(40).optional(),
  eventDate: z.string().max(10).optional(),
  rush: z.boolean(),
  couponCode: z.string().trim().max(40).optional(),
  useCredit: z.boolean().optional(),
})

/** Empty fields from the form mean "not given". */
function clean(i: z.infer<typeof Input>): CheckoutInput {
  return {
    fulfilment: i.fulfilment,
    rush: i.rush,
    useCredit: i.useCredit,
    ...(i.fulfilment !== 'PICKUP' && i.addressId ? { addressId: i.addressId } : {}),
    ...(i.eventDate ? { eventDate: i.eventDate } : {}),
    ...(i.couponCode ? { couponCode: i.couponCode } : {}),
  }
}

export type CheckoutPreviewView =
  | {
      ok: true
      items: { id: string; title: string; personName: string | null; total: number }[]
      totals: Omit<OrderTotals, 'lines'>
      discounts: Discount[]
      deadline: DeadlineResult | null
      creditAvailable: number
      creditToUse: number
      amountDueNow: number
    }
  | { ok: false; code: string; deadline?: DeadlineResult }

/** The review step's numbers, worked out by the server. */
export async function previewCheckout(input: unknown): Promise<CheckoutPreviewView> {
  const customer = await getCustomer()
  if (!customer) return { ok: false, code: 'SIGN_IN' }
  const parsed = Input.safeParse(input)
  if (!parsed.success) return { ok: false, code: 'BAD_INPUT' }
  const preview = await previewOrder(customer.id, clean(parsed.data))
  if (!preview.ok) return preview
  const { subtotal, discountTotal, shippingTotal, taxTotal, total, advanceDue } = preview.totals
  return {
    ok: true,
    items: preview.items.map((i) => ({ id: i.id, title: i.title, personName: i.personName, total: i.price?.total ?? 0 })),
    totals: { subtotal, discountTotal, shippingTotal, taxTotal, total, advanceDue },
    discounts: preview.discounts,
    deadline: preview.deadline,
    creditAvailable: preview.creditAvailable,
    creditToUse: preview.creditToUse,
    amountDueNow: preview.amountDueNow,
  }
}

const Contact = z.object({ name: z.string().max(80), email: z.string().max(120) })

/** Saves the contact details, places the order, and goes to pay (or straight to "thank you"). */
export async function submitOrder(
  input: unknown,
  contact: unknown,
): Promise<{ ok: false; code: string; errors?: Record<string, string> }> {
  const customer = await requireCustomer('/checkout')
  const parsedContact = Contact.safeParse(contact)
  if (!parsedContact.success) return { ok: false, code: 'BAD_INPUT' }
  const saved = await updateMyContact(customer.id, parsedContact.data)
  if (!saved.ok) return { ok: false, code: 'CONTACT', errors: saved.errors }

  const parsed = Input.safeParse(input)
  if (!parsed.success) return { ok: false, code: 'BAD_INPUT' }
  const result = await placeOrder(customer.id, { ...clean(parsed.data), utm: readUtm((await cookies()).get('sh_utm')?.value) })
  if (!result.ok) return { ok: false, code: result.code }
  redirect(result.paymentId ? `/pay/${result.paymentId}` : `/checkout/success?order=${result.number}`)
}

function readUtm(raw: string | undefined): Record<string, string> | undefined {
  if (!raw) return undefined
  try {
    const value = JSON.parse(raw) as unknown
    if (!value || typeof value !== 'object') return undefined
    const out: Record<string, string> = {}
    for (const key of ['source', 'medium', 'campaign']) {
      const v = (value as Record<string, unknown>)[key]
      if (typeof v === 'string' && v) out[key] = v.slice(0, 100)
    }
    return Object.keys(out).length ? out : undefined
  } catch {
    return undefined
  }
}

/** A payment of the signed-in customer's own order. */
async function ownPayment(paymentId: unknown) {
  const customer = await requireCustomer('/account')
  if (typeof paymentId !== 'string' || paymentId.length > 40) notFound()
  const payment = await db.payment.findFirst({ where: { id: paymentId, order: { customerId: customer.id } }, include: { order: true } })
  if (!payment?.order) notFound()
  return { customer, payment, order: payment.order }
}

/** The stand-in's Success / Fail buttons. They run the same code a real payment does. */
export async function completeTestPayment(paymentId: unknown, outcome: unknown): Promise<void> {
  if (paymentProvider().name !== 'TEST') notFound()
  const { payment, order } = await ownPayment(paymentId)
  if (outcome === 'success') {
    try {
      await markPaymentPaid(payment.id, { providerPaymentId: `test_pay_${payment.id}`, method: 'TEST', amount: payment.amount })
    } catch (e) {
      if (!(e instanceof PaymentError)) throw e
      redirect(`/pay/${payment.id}`)
    }
    redirect(`/checkout/success?order=${order.number}`)
  }
  await markPaymentFailed(payment.id)
  redirect(`/pay/${payment.id}`)
}

const RazorpayResponse = z.object({
  razorpay_payment_id: z.string().min(1).max(80),
  razorpay_order_id: z.string().min(1).max(80),
  razorpay_signature: z.string().min(1).max(200),
})

/** Razorpay's checkout finished in the browser: check its signature, then apply the payment. */
export async function confirmRazorpayPayment(paymentId: unknown, response: unknown): Promise<{ ok: false; error: string }> {
  const provider = paymentProvider()
  if (provider.name !== 'RAZORPAY') notFound()
  const { payment, order } = await ownPayment(paymentId)
  const r = RazorpayResponse.safeParse(response)
  const valid =
    r.success &&
    r.data.razorpay_order_id === payment.providerOrderId &&
    provider.verifyCheckout({
      providerOrderId: r.data.razorpay_order_id,
      providerPaymentId: r.data.razorpay_payment_id,
      signature: r.data.razorpay_signature,
    })
  if (!r.success || !valid) return { ok: false, error: 'We could not confirm this payment. If money was taken, it will show here shortly.' }
  try {
    // The Razorpay order was made for exactly this amount, and the signature ties the payment to it.
    await markPaymentPaid(payment.id, { providerPaymentId: r.data.razorpay_payment_id, method: 'RAZORPAY', amount: payment.amount, raw: r.data })
  } catch (e) {
    if (!(e instanceof PaymentError)) throw e
    return { ok: false, error: 'This payment could not be applied. Please contact us.' }
  }
  redirect(`/checkout/success?order=${order.number}`)
}

/** After a failed payment: a payment to try again with. */
export async function tryPaymentAgain(orderNumber: unknown): Promise<void> {
  const customer = await requireCustomer('/account')
  if (typeof orderNumber !== 'string') notFound()
  const order = await db.order.findFirst({ where: { number: orderNumber, customerId: customer.id } })
  if (!order) notFound()
  const result = await retryPayment(order.id, customer.id)
  redirect(result.ok ? `/pay/${result.paymentId}` : `/account/orders/${order.number}`)
}
