// Track an order without signing in: the order number, plus a code sent to the order's phone.
import type { Metadata } from 'next'
import Link from 'next/link'
import { TrackForm } from '@/components/account/TrackForm'

export const metadata: Metadata = {
  title: 'Track your order',
  description: 'See how your outfit is coming along, with photos from the workshop.',
  robots: { index: false, follow: true },
}

export default function TrackPage() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-12 sm:px-6">
      <p className="font-label-caps text-xs text-emerald">Track your order</p>
      <h1 className="mt-1 text-4xl sm:text-5xl">How is my outfit coming along?</h1>
      <p className="mt-3 text-ink/80">
        Enter your order number and phone. Signed-in customers can also see every order in{' '}
        <Link href="/account" className="font-semibold text-emerald underline">
          their account
        </Link>
        .
      </p>
      <div className="mt-8">
        <TrackForm />
      </div>
    </div>
  )
}
