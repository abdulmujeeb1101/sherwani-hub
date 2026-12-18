import type { Metadata } from 'next'
import Link from 'next/link'
import { AlertTriangle, FileText, Trash2 } from 'lucide-react'
import { removeCartItem } from '@/actions/cart'
import { GarmentSvg } from '@/components/garment/GarmentSvg'
import { Button, LinkButton } from '@/components/ui/Button'
import { EmptyState } from '@/components/ui/EmptyState'
import { GoldDivider } from '@/components/ui/motifs'
import { Price } from '@/components/ui/Price'
import { currentCartRef } from '@/lib/cart-session'
import { priceCart, type PricedCartItem } from '@/lib/data/cart'
import { formatINR } from '@/lib/money'
import { getSettings } from '@/lib/settings'

export const metadata: Metadata = { title: 'Your cart', robots: { index: false, follow: false } }

export default async function CartPage() {
  // The cart cookie first, so nothing touches the database during a build-time pre-render.
  const ref = await currentCartRef()
  const [cart, settings] = await Promise.all([priceCart(ref), getSettings()])

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6">
      <h1 className="text-4xl sm:text-5xl">Your cart</h1>

      {cart.items.length === 0 ? (
        <EmptyState
          className="mt-8"
          title="Your cart is empty"
          action={
            <div className="mt-2 flex flex-wrap justify-center gap-3">
              <LinkButton href="/collections">Browse styles</LinkButton>
              <LinkButton href="/design" variant="outline">
                Design your own
              </LinkButton>
            </div>
          }
        >
          Start from one of our styles and make it yours. Everything is stitched to your measurements.
        </EmptyState>
      ) : (
        <div className="mt-8 grid gap-8 lg:grid-cols-[1fr_22rem] lg:items-start">
          <ul className="flex flex-col gap-4">
            {cart.items.map((item) => (
              <CartRow key={item.id} item={item} />
            ))}
          </ul>

          <aside className="rounded-xl border border-gold/40 bg-white p-6 shadow-royal lg:sticky lg:top-6" aria-label="Summary">
            <h2 className="text-2xl">Summary</h2>
            <dl className="mt-4 flex items-baseline justify-between gap-4">
              <dt className="text-ink/75">Subtotal</dt>
              <dd className="text-xl">
                <Price paise={cart.subtotal} />
              </dd>
            </dl>
            <p className="mt-2 text-xs text-ink/65">
              Prices include GST. Delivery, any discount and your event date are added at checkout. Charged in ₹.
            </p>
            <GoldDivider className="my-5" />
            <p className="text-sm text-ink/80">
              You pay {settings.payments.advancePercent}% to start. The rest is due when your outfit is ready.
            </p>
            {cart.ok ? (
              <LinkButton href="/checkout" size="lg" className="mt-5 w-full">
                Checkout
              </LinkButton>
            ) : (
              <>
                <Button size="lg" className="mt-5 w-full" disabled>
                  Checkout
                </Button>
                <p className="mt-2 text-sm text-maroon">Remove the items marked above to continue.</p>
              </>
            )}
            <Link href="/collections" className="mt-4 block text-center text-sm font-semibold text-emerald hover:underline">
              Continue shopping
            </Link>
          </aside>
        </div>
      )}
    </div>
  )
}

function CartRow({ item }: { item: PricedCartItem }) {
  const styleHref = item.design?.styleSlug ? `/styles/${item.design.styleSlug}` : null
  return (
    <li className="flex gap-4 rounded-xl border border-ink/10 bg-white p-4 sm:gap-6">
      <div className="flex h-32 w-24 shrink-0 items-center justify-center overflow-hidden rounded-t-full border border-gold/50 bg-[radial-gradient(circle_at_50%_35%,#fbf7ee,#efe6d2_75%)]">
        {item.spec ? (
          <GarmentSvg spec={item.spec} title={item.title} className="h-full w-full p-2" />
        ) : (
          <FileText className="h-8 w-8 text-gold" aria-hidden />
        )}
      </div>

      <div className="flex min-w-0 flex-1 flex-col gap-2">
        <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
          <h2 className="text-xl leading-snug">
            {styleHref ? (
              <Link href={styleHref} className="hover:text-emerald">
                {item.title}
              </Link>
            ) : (
              item.title
            )}
          </h2>
          {item.price && <Price paise={item.price.total} />}
        </div>
        {item.personName && <p className="text-sm text-ink/75">For {item.personName}</p>}

        {item.price && item.price.lines.length > 1 && (
          <ul className="text-sm text-ink/75">
            {item.price.lines.map((line) => (
              <li key={line.label} className="flex justify-between gap-4">
                <span>{line.label}</span>
                <span>{formatINR(line.amount)}</span>
              </li>
            ))}
          </ul>
        )}

        {item.problem && (
          <p className="flex items-start gap-2 rounded-md bg-maroon/5 px-3 py-2 text-sm text-maroon" role="status">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden /> {item.problem}
          </p>
        )}

        <form action={removeCartItem.bind(null, item.id)} className="mt-auto">
          <Button type="submit" variant="ghost" size="sm" className="-ml-3">
            <Trash2 className="h-4 w-4" aria-hidden /> Remove
          </Button>
        </form>
      </div>
    </li>
  )
}
