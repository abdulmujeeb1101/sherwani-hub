'use client'
// Checkout on one page (design §5.6): your details, how you'll get it, the event date, discounts,
// and a review the server works out. Paying is the last button.
import { useEffect, useState, useTransition, type ReactNode } from 'react'
import { useRouter } from 'next/navigation'
import { CalendarCheck, CalendarClock, CalendarX, Lock } from 'lucide-react'
import { previewCheckout, submitOrder, type CheckoutPreviewView } from '@/actions/checkout'
import { AddressForm } from '@/components/account/AddressForm'
import { Button } from '@/components/ui/Button'
import { Checkbox } from '@/components/ui/Checkbox'
import { Input } from '@/components/ui/Input'
import { RadioCards } from '@/components/ui/RadioCards'
import { cn } from '@/lib/cn'
import { formatINR } from '@/lib/money'
import { countryName } from '@/lib/places'

type Fulfilment = 'PICKUP' | 'COURIER_IN' | 'COURIER_INTL'

export type CheckoutAddress = { id: string; label: string; name: string; line1: string; city: string; state: string; postalCode: string; country: string; isDefault: boolean }

const MESSAGES: Record<string, string> = {
  SIGN_IN: 'Please sign in again.',
  BAD_INPUT: 'Something went wrong. Please refresh the page.',
  EMPTY_CART: 'Your cart is empty.',
  ITEM_PROBLEM: 'Something in your cart needs attention. Please check your cart.',
  CART_CHANGED: 'Your cart changed. Please check the order again.',
  ADDRESS_REQUIRED: 'Choose a delivery address.',
  ADDRESS_NOT_FOUND: 'Choose a delivery address.',
  ADDRESS_COUNTRY: 'That address is in another country. Choose another address or delivery option.',
  BAD_EVENT_DATE: 'Choose a valid event date.',
  DEADLINE_NOT_POSSIBLE: "We can't promise your event date. Choose rush, a later date, or call us.",
  COUPON_NOT_FOUND: "We don't know that code.",
  COUPON_INACTIVE: 'This code is not active right now.',
  COUPON_NOT_STARTED: 'This code is not active yet.',
  COUPON_EXPIRED: 'This code has expired.',
  COUPON_MIN_ORDER: 'This code needs a bigger order.',
  COUPON_FIRST_ORDER_ONLY: 'This code is for first orders only.',
  COUPON_USED_UP: 'This code has been used up.',
  COUPON_CUSTOMER_LIMIT: "You've already used this code.",
  CONTACT: 'Please check your details.',
}
const message = (code: string) => MESSAGES[code] ?? 'Something went wrong. Please try again.'

const niceDate = (iso: string) =>
  new Date(`${iso}T00:00:00+05:30`).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Kolkata' })

export function CheckoutForm({
  contact,
  addresses,
  creditAvailable,
  shipping,
  rushPercent,
  advancePercent,
  today,
}: {
  contact: { name: string; email: string; phone: string }
  addresses: CheckoutAddress[]
  creditAvailable: number
  shipping: { india: number; international: number }
  rushPercent: number
  advancePercent: number
  today: string
}) {
  const router = useRouter()
  const [name, setName] = useState(contact.name)
  const [email, setEmail] = useState(contact.email)
  const [fulfilment, setFulfilment] = useState<Fulfilment>('PICKUP')
  const [addressId, setAddressId] = useState('')
  const [addingAddress, setAddingAddress] = useState(false)
  const [eventDate, setEventDate] = useState('')
  const [rush, setRush] = useState(false)
  const [couponInput, setCouponInput] = useState('')
  const [couponCode, setCouponCode] = useState('')
  const [useCredit, setUseCredit] = useState(creditAvailable > 0)
  const [preview, setPreview] = useState<{ key: string; view: CheckoutPreviewView } | null>(null)
  const [contactErrors, setContactErrors] = useState<Record<string, string>>({})
  const [submitError, setSubmitError] = useState<string | null>(null)
  const [paying, startPaying] = useTransition()

  const usable = addresses.filter((a) => (fulfilment === 'COURIER_INTL' ? a.country !== 'IN' : a.country === 'IN'))
  const chosenAddress = fulfilment === 'PICKUP' ? undefined : (usable.find((a) => a.id === addressId) ?? usable.find((a) => a.isDefault) ?? usable[0])
  const input = { fulfilment, addressId: chosenAddress?.id, eventDate: eventDate || undefined, rush, couponCode: couponCode || undefined, useCredit }
  const key = JSON.stringify(input)
  const view = preview?.key === key ? preview.view : null

  // The server works out the totals 250 ms after the last change.
  useEffect(() => {
    let cancelled = false
    const timer = setTimeout(async () => {
      try {
        const next = await previewCheckout(JSON.parse(key))
        if (!cancelled) setPreview({ key, view: next })
      } catch {
        if (!cancelled) setPreview({ key, view: { ok: false, code: 'NETWORK' } })
      }
    }, 250)
    return () => {
      cancelled = true
      clearTimeout(timer)
    }
  }, [key])

  const couponProblem = view && !view.ok && view.code.startsWith('COUPON_') ? message(view.code) : null
  const deadline = view?.ok ? view.deadline : view && !view.ok ? view.deadline : undefined
  const offerRush = rush || deadline?.status === 'TIGHT' || deadline?.status === 'NOT_POSSIBLE'

  function pay() {
    setSubmitError(null)
    startPaying(async () => {
      const result = await submitOrder(input, { name, email })
      // A successful order navigates away; only problems come back.
      if (result && !result.ok) {
        if (result.errors) setContactErrors(result.errors)
        setSubmitError(message(result.code))
      }
    })
  }

  return (
    <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_24rem] lg:items-start">
      <div className="flex flex-col gap-6">
        <Section title="1. Your details">
          <div className="grid gap-4 sm:grid-cols-2">
            <Input label="Full name" name="contactName" autoComplete="name" maxLength={80} value={name} onChange={(e) => setName(e.target.value)} error={contactErrors.name} />
            <Input label="Email (optional)" name="contactEmail" type="email" autoComplete="email" maxLength={120} value={email} onChange={(e) => setEmail(e.target.value)} error={contactErrors.email} hint="For your receipts and invoice." />
          </div>
          <p className="mt-2 text-sm text-ink/70">Mobile: {contact.phone}. We send order updates on WhatsApp.</p>
        </Section>

        <Section title="2. How you'll get it">
          <RadioCards
            legend="Delivery"
            name="fulfilment"
            value={fulfilment}
            onChange={(v) => {
              setFulfilment(v as Fulfilment)
              setAddressId('')
              setAddingAddress(false)
            }}
            columns="grid-cols-1 sm:grid-cols-3"
            options={[
              { value: 'PICKUP', label: 'Collect from the shop', hint: 'Free, with a final fitting' },
              { value: 'COURIER_IN', label: 'Courier in India', hint: formatINR(shipping.india) },
              { value: 'COURIER_INTL', label: 'Courier abroad', hint: formatINR(shipping.international) },
            ]}
          />
          {fulfilment !== 'PICKUP' && (
            <div className="mt-5">
              {usable.length > 0 && !addingAddress && (
                <RadioCards
                  legend="Deliver to"
                  name="addressId"
                  value={chosenAddress?.id ?? ''}
                  onChange={setAddressId}
                  columns="grid-cols-1 sm:grid-cols-2"
                  options={usable.map((a) => ({
                    value: a.id,
                    label: `${a.label}: ${a.name}`,
                    hint: `${a.line1}, ${a.city}, ${a.state} ${a.postalCode}, ${countryName(a.country)}`,
                  }))}
                />
              )}
              {addingAddress ? (
                <div className="rounded-lg border border-ink/10 p-4">
                  <AddressForm
                    defaultCountry={fulfilment === 'COURIER_INTL' ? 'US' : 'IN'}
                    onSaved={() => {
                      setAddingAddress(false)
                      router.refresh()
                    }}
                  />
                </div>
              ) : (
                <Button variant="ghost" className="mt-3 -ml-3" onClick={() => setAddingAddress(true)}>
                  + Add {usable.length > 0 ? 'another' : 'an'} address{fulfilment === 'COURIER_INTL' ? ' abroad' : ''}
                </Button>
              )}
            </div>
          )}
        </Section>

        <Section title="3. Your event">
          <div className="max-w-xs">
            <Input label="Event date (optional)" name="eventDate" type="date" min={today} value={eventDate} onChange={(e) => setEventDate(e.target.value)} hint="We check we can have it ready in time." />
          </div>
          {deadline && eventDate && (
            <div
              role="status"
              className={cn(
                'mt-4 flex items-start gap-3 rounded-lg px-4 py-3 text-sm',
                deadline.status === 'SAFE' && 'bg-emerald/10 text-emerald-deep',
                deadline.status === 'TIGHT' && 'bg-gold-light/40 text-ink',
                deadline.status === 'NOT_POSSIBLE' && 'bg-maroon/10 text-maroon',
              )}
            >
              {deadline.status === 'SAFE' ? (
                <CalendarCheck className="mt-0.5 h-5 w-5 shrink-0" aria-hidden />
              ) : deadline.status === 'TIGHT' ? (
                <CalendarClock className="mt-0.5 h-5 w-5 shrink-0" aria-hidden />
              ) : (
                <CalendarX className="mt-0.5 h-5 w-5 shrink-0" aria-hidden />
              )}
              <p>
                {deadline.status === 'SAFE' && `Ready in good time: by ${niceDate(deadline.readyDate)}, including your trial.`}
                {deadline.status === 'TIGHT' && `It will be close: ready by ${niceDate(deadline.readyDate)}. Rush makes it safer.`}
                {deadline.status === 'NOT_POSSIBLE' && `We can't promise this date (ready by ${niceDate(deadline.readyDate)}). Try rush, a later date, or call us.`}
              </p>
            </div>
          )}
          {offerRush && (
            <Checkbox
              className="mt-4"
              name="rush"
              label={`Rush: we make it sooner (+${rushPercent}% on each outfit)`}
              checked={rush}
              onChange={(e) => setRush(e.target.checked)}
            />
          )}
        </Section>

        <Section title="4. Discount">
          <div className="flex max-w-md items-end gap-3">
            <Input
              label="Coupon code"
              name="coupon"
              autoComplete="off"
              maxLength={40}
              value={couponInput}
              onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
              error={couponProblem ?? undefined}
              className="flex-1"
            />
            <Button variant="outline" onClick={() => setCouponCode(couponInput.trim())} className="mb-[2px]">
              Apply
            </Button>
          </div>
          {couponCode && !couponProblem && view?.ok && view.discounts.length > 0 && (
            <p className="mt-2 text-sm text-emerald-deep">
              {view.discounts[0]!.label} saves {formatINR(view.totals.discountTotal)}.{' '}
              <button type="button" className="font-semibold underline" onClick={() => { setCouponCode(''); setCouponInput('') }}>
                Remove
              </button>
            </p>
          )}
          {creditAvailable > 0 && (
            <Checkbox
              className="mt-4"
              name="useCredit"
              label={`Use my store credit (${formatINR(creditAvailable)})`}
              checked={useCredit}
              onChange={(e) => setUseCredit(e.target.checked)}
            />
          )}
        </Section>
      </div>

      <aside className="rounded-xl border border-gold/40 bg-white p-6 shadow-royal lg:sticky lg:top-6" aria-label="Order summary">
        <h2 className="text-2xl">Your order</h2>
        {!view ? (
          <p className="mt-4 text-sm text-ink/60" aria-live="polite">Working out your total…</p>
        ) : !view.ok && !view.code.startsWith('COUPON_') && view.code !== 'DEADLINE_NOT_POSSIBLE' ? (
          <p className="mt-4 text-sm text-maroon" role="alert">{message(view.code)}</p>
        ) : view.ok ? (
          <>
            <ul className="mt-4 flex flex-col gap-2 text-sm">
              {view.items.map((i) => (
                <li key={i.id} className="flex justify-between gap-3">
                  <span>
                    {i.title}
                    {i.personName && <span className="text-ink/60"> · for {i.personName}</span>}
                  </span>
                  <span>{formatINR(i.total)}</span>
                </li>
              ))}
            </ul>
            <dl className="mt-4 grid grid-cols-[1fr_auto] gap-x-4 gap-y-1 border-t border-ink/10 pt-4 text-sm">
              <dt className="text-ink/70">Subtotal</dt>
              <dd className="text-right">{formatINR(view.totals.subtotal)}</dd>
              {view.totals.discountTotal > 0 && (
                <>
                  <dt className="text-ink/70">Discount</dt>
                  <dd className="text-right text-emerald-deep">−{formatINR(view.totals.discountTotal)}</dd>
                </>
              )}
              <dt className="text-ink/70">Delivery</dt>
              <dd className="text-right">{view.totals.shippingTotal ? formatINR(view.totals.shippingTotal) : 'Free'}</dd>
              <dt className="pt-2 font-semibold">Total</dt>
              <dd className="pt-2 text-right text-lg font-semibold">{formatINR(view.totals.total)}</dd>
              <dt className="text-xs text-ink/60">Includes GST of</dt>
              <dd className="text-right text-xs text-ink/60">{formatINR(view.totals.taxTotal)}</dd>
            </dl>
            <dl className="mt-4 grid grid-cols-[1fr_auto] gap-x-4 gap-y-1 rounded-lg bg-cream/60 p-3 text-sm">
              <dt>Advance ({advancePercent}%)</dt>
              <dd className="text-right">{formatINR(view.totals.advanceDue)}</dd>
              {view.creditToUse > 0 && (
                <>
                  <dt>Store credit</dt>
                  <dd className="text-right">−{formatINR(view.creditToUse)}</dd>
                </>
              )}
              <dt className="font-semibold">To pay now</dt>
              <dd className="text-right font-semibold">{formatINR(view.amountDueNow)}</dd>
              <dt className="text-ink/70">When it&apos;s ready</dt>
              <dd className="text-right text-ink/70">{formatINR(view.totals.total - view.totals.advanceDue)}</dd>
            </dl>
          </>
        ) : (
          <p className="mt-4 text-sm text-maroon" role="alert">{message(view.code)}</p>
        )}

        {submitError && <p className="mt-4 text-sm text-maroon" role="alert">{submitError}</p>}
        <Button size="lg" className="mt-5 w-full" onClick={pay} disabled={paying || !view?.ok}>
          <Lock className="h-4 w-4" aria-hidden />
          {paying ? 'Placing your order…' : view?.ok ? (view.amountDueNow > 0 ? `Pay ${formatINR(view.amountDueNow)} now` : 'Place order') : 'Pay now'}
        </Button>
        <p className="mt-2 text-center text-xs text-ink/60">Charged in ₹. Prices include GST.</p>
      </aside>
    </div>
  )
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="rounded-xl border border-ink/10 bg-white p-5 sm:p-6">
      <h2 className="mb-4 text-2xl">{title}</h2>
      {children}
    </section>
  )
}
