// Any address that doesn't exist, and any page that calls notFound().
import type { Metadata } from 'next'
import { LinkButton } from '@/components/ui/Button'
import { GoldDivider, JaaliPattern } from '@/components/ui/motifs'

export const metadata: Metadata = { title: 'Page not found' }

export default function NotFound() {
  return (
    <main id="main" className="surface-emerald relative flex min-h-dvh items-center justify-center overflow-hidden px-4 py-16 text-center">
      <JaaliPattern />
      <div className="relative max-w-md">
        <p className="font-label-caps text-xs text-gold-light">Sherwani Hub</p>
        <h1 className="mt-3 text-5xl">We couldn&apos;t find that page</h1>
        <GoldDivider className="mx-auto my-6" />
        <p className="text-lg text-ivory/85">The link may be old, or the page may have moved.</p>
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <LinkButton href="/" variant="gold">
            Go to the home page
          </LinkButton>
          <LinkButton href="/collections" variant="light">
            See our collections
          </LinkButton>
        </div>
      </div>
    </main>
  )
}
