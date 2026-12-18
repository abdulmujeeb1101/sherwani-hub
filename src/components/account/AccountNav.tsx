'use client'
// The account's tabs: a scrolling row on phones, a list on desktop.
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { cn } from '@/lib/cn'

export const ACCOUNT_NAV = [
  { href: '/account', label: 'Orders' },
  { href: '/account/measurements', label: 'Measurements' },
  { href: '/account/designs', label: 'Saved designs' },
  { href: '/account/addresses', label: 'Addresses' },
  { href: '/account/wishlist', label: 'Wishlist' },
  { href: '/account/privacy', label: 'Privacy' },
] as const

export function AccountNav() {
  const pathname = usePathname()
  return (
    <nav aria-label="Your account" className="-mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0">
      <ul className="flex w-max gap-2 lg:w-auto lg:flex-col">
        {ACCOUNT_NAV.map((item) => {
          const active = pathname === item.href
          return (
            <li key={item.href}>
              <Link
                href={item.href}
                aria-current={active ? 'page' : undefined}
                className={cn(
                  'block whitespace-nowrap rounded-full border px-4 py-2 text-sm font-semibold transition-colors lg:rounded-md lg:border-transparent',
                  active ? 'border-gold bg-gold-light/40 text-ink' : 'border-ink/15 bg-white text-ink/75 hover:text-emerald lg:bg-transparent',
                )}
              >
                {item.label}
              </Link>
            </li>
          )
        })}
      </ul>
    </nav>
  )
}
