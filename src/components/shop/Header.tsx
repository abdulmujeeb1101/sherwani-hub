import Link from 'next/link'
import { Heart, Search, ShoppingBag, User } from 'lucide-react'
import { JaaliPattern } from '@/components/ui/motifs'
import { CurrencySwitcher } from '@/components/shop/CurrencySwitcher'
import { Logo } from '@/components/shop/Logo'
import { MobileMenu } from '@/components/shop/MobileMenu'
import { MAIN_NAV } from '@/components/shop/nav'

const iconLink =
  'flex h-10 w-10 items-center justify-center rounded-full text-gold-light transition-colors hover:bg-ivory/10 hover:text-ivory'

export function Header({
  shopName,
  alterationDays,
  currency,
}: {
  shopName: string
  alterationDays: number
  currency: string
}) {
  return (
    <header>
      <div className="bg-cream text-emerald-deep">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-1.5 text-xs sm:px-6">
          <p className="truncate">
            <span className="font-semibold">Made to measure</span>
            <span className="hidden sm:inline"> · Ready in 2–4 weeks · Trial before delivery</span>
            <span className="hidden md:inline"> · Free alterations within {alterationDays} days</span>
          </p>
          <CurrencySwitcher current={currency} />
        </div>
      </div>

      <div className="surface-emerald relative border-b-2 border-gold">
        <JaaliPattern className="opacity-10" />
        <div className="relative mx-auto flex h-18 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6">
          <Logo name={shopName} />

          <nav aria-label="Main" className="hidden lg:block">
            <ul className="flex items-center gap-7 text-sm font-semibold tracking-wide">
              {MAIN_NAV.map((item) => (
                <li key={item.href}>
                  <Link href={item.href} className="text-ivory/90 transition-colors hover:text-gold-light">
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>

          <div className="flex items-center gap-1">
            <Link href="/search" className={iconLink} aria-label="Search">
              <Search className="h-5 w-5" aria-hidden />
            </Link>
            <Link href="/account/wishlist" className={`${iconLink} hidden sm:flex`} aria-label="Wishlist">
              <Heart className="h-5 w-5" aria-hidden />
            </Link>
            <Link href="/account" className={iconLink} aria-label="Your account">
              <User className="h-5 w-5" aria-hidden />
            </Link>
            <Link href="/cart" className={iconLink} aria-label="Cart">
              <ShoppingBag className="h-5 w-5" aria-hidden />
            </Link>
            <MobileMenu />
          </div>
        </div>
      </div>
    </header>
  )
}
