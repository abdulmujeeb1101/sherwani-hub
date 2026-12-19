import type { ReactNode } from 'react'
import { cookies } from 'next/headers'
import { Analytics } from '@/components/shop/Analytics'
import { ConsentBanner } from '@/components/shop/ConsentBanner'
import { Footer } from '@/components/shop/Footer'
import { Header } from '@/components/shop/Header'
import { WhatsAppButton } from '@/components/shop/WhatsAppButton'
import { analyticsIdsFromEnv, analyticsToLoad } from '@/lib/analytics'
import { getSettings } from '@/lib/settings'

export default async function ShopLayout({ children }: { children: ReactNode }) {
  // Cookies first: this marks the page as per-request before any database call, so the build
  // never tries to read settings from a database that isn't running.
  const jar = await cookies()
  const settings = await getSettings()
  return (
    <>
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:absolute focus:left-3 focus:top-3 focus:z-50 focus:rounded focus:bg-ivory focus:px-3 focus:py-2 focus:text-emerald-deep"
      >
        Skip to content
      </a>
      <Header
        shopName={settings.shop.name}
        alterationDays={settings.policies.alterationDays}
        currency={jar.get('currency')?.value ?? 'INR'}
      />
      <main id="main">{children}</main>
      <Footer shop={settings.shop} />
      <WhatsAppButton phone={settings.shop.whatsapp} shopName={settings.shop.name} />
      <ConsentBanner />
      <Analytics ids={analyticsToLoad(analyticsIdsFromEnv(), jar.get('consent')?.value)} />
    </>
  )
}
