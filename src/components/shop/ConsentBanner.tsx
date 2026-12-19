'use client'
// Asks once whether analytics may run. Analytics scripts load only after "Allow": the page is
// refreshed so the server adds them (see components/shop/Analytics.tsx).
import { useState, useSyncExternalStore } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { Button } from '@/components/ui/Button'

const COOKIE = 'consent'
const hasChoice = () => document.cookie.split('; ').some((c) => c.startsWith(`${COOKIE}=`))
const subscribe = () => () => {}

export function ConsentBanner() {
  // On the server we can't see cookies, so assume a choice exists and render nothing.
  const decided = useSyncExternalStore(subscribe, hasChoice, () => true)
  const [dismissed, setDismissed] = useState(false)
  const router = useRouter()
  if (decided || dismissed) return null

  function choose(value: 'analytics' | 'necessary') {
    document.cookie = `${COOKIE}=${value}; path=/; max-age=${60 * 60 * 24 * 365}; SameSite=Lax`
    setDismissed(true)
    if (value === 'analytics') router.refresh()
  }

  return (
    <div
      role="region"
      aria-label="Cookie choice"
      className="fixed inset-x-3 bottom-3 z-40 animate-fade-in rounded-xl border border-gold/50 bg-ivory p-4 shadow-royal sm:left-5 sm:right-auto sm:max-w-md"
    >
      <p className="text-sm text-ink">
        We use essential cookies to keep you signed in and remember your cart. With your OK, we also
        count visits to improve the site.{' '}
        <Link href="/policies/privacy" className="font-semibold text-emerald underline underline-offset-2">
          Privacy policy
        </Link>
      </p>
      <div className="mt-3 flex flex-wrap gap-2">
        <Button size="sm" onClick={() => choose('analytics')}>
          Allow analytics
        </Button>
        <Button size="sm" variant="outline" onClick={() => choose('necessary')}>
          Only essential
        </Button>
      </div>
    </div>
  )
}
