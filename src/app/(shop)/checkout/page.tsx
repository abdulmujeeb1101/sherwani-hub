import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { CheckoutForm } from '@/components/checkout/CheckoutForm'
import { LinkButton } from '@/components/ui/Button'
import { EmptyState } from '@/components/ui/EmptyState'
import { getCustomer } from '@/lib/auth/session'
import { creditBalance, listAddresses } from '@/lib/data/account'
import { priceCart } from '@/lib/data/cart'
import { istDate } from '@/lib/dates'
import { getSettings } from '@/lib/settings'

export const metadata: Metadata = { title: 'Checkout', robots: { index: false, follow: false } }

export default async function CheckoutPage() {
  // Checkout starts with the phone and code: signing in also brings the cart along.
  const customer = await getCustomer()
  if (!customer) redirect('/login?next=/checkout')
  const [cart, addresses, credit, settings] = await Promise.all([
    priceCart({ customerId: customer.id }),
    listAddresses(customer.id),
    creditBalance(customer.id),
    getSettings(),
  ])

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6">
      <h1 className="text-4xl sm:text-5xl">Checkout</h1>
      <div className="mt-8">
        {cart.items.length === 0 ? (
          <EmptyState
            title="Your cart is empty"
            action={
              <LinkButton href="/collections" className="mt-2">
                Browse styles
              </LinkButton>
            }
          />
        ) : !cart.ok ? (
          <EmptyState
            title="Something in your cart needs attention"
            action={
              <LinkButton href="/cart" className="mt-2">
                Go to your cart
              </LinkButton>
            }
          >
            An item can no longer be made as chosen. Remove it or design it again, then come back.
          </EmptyState>
        ) : (
          <CheckoutForm
            contact={{ name: customer.name ?? '', email: customer.email ?? '', phone: customer.phone }}
            addresses={addresses.map((a) => ({
              id: a.id,
              label: a.label,
              name: a.name,
              line1: a.line1,
              city: a.city,
              state: a.state,
              postalCode: a.postalCode,
              country: a.country,
              isDefault: a.isDefault,
            }))}
            creditAvailable={credit}
            shipping={{ india: settings.shipping.india, international: settings.shipping.international }}
            rushPercent={settings.deadline.rushPercent}
            advancePercent={settings.payments.advancePercent}
            today={istDate(new Date())}
          />
        )}
      </div>
    </div>
  )
}
