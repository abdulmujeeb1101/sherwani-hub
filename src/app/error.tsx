'use client'
// Shown when a page fails unexpectedly. The visitor sees a short reference (the digest) that
// matches the server log; never the error itself.
import { useEffect } from 'react'
import { Button, LinkButton } from '@/components/ui/Button'
import { GoldDivider } from '@/components/ui/motifs'

export default function ErrorPage({ error, retry }: { error: unknown; retry: () => void }) {
  const digest = error instanceof Error && 'digest' in error && typeof error.digest === 'string' ? error.digest : undefined
  useEffect(() => {
    console.error(error)
  }, [error])
  return (
    <main id="main" className="flex min-h-[60dvh] items-center justify-center px-4 py-16 text-center">
      <div className="max-w-md" role="alert">
        <p className="font-label-caps text-xs text-emerald">Sherwani Hub</p>
        <h1 className="mt-3 text-4xl">Something went wrong</h1>
        <GoldDivider className="mx-auto my-6" />
        <p className="text-ink/80">Sorry, this page didn&apos;t load. Please try again. If it keeps happening, call or WhatsApp us.</p>
        {digest && <p className="mt-2 text-sm text-ink/60">Reference: {digest}</p>}
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <Button onClick={() => retry()}>Try again</Button>
          <LinkButton href="/" variant="outline">
            Go to the home page
          </LinkButton>
        </div>
      </div>
    </main>
  )
}
