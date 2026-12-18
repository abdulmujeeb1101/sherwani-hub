import type { Metadata } from 'next'
import { LogOut } from 'lucide-react'
import { logout } from '@/actions/auth'
import { AccountNav } from '@/components/account/AccountNav'
import { Button } from '@/components/ui/Button'
import { requireCustomer } from '@/lib/auth/session'

export const metadata: Metadata = { title: 'Your account', robots: { index: false, follow: false } }

export default async function AccountLayout({ children }: LayoutProps<'/account'>) {
  const customer = await requireCustomer('/account')
  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="font-label-caps text-xs text-emerald">Your account</p>
          <h1 className="mt-1 text-4xl sm:text-5xl">{customer.name ? `Hello, ${customer.name}` : 'Hello'}</h1>
          <p className="mt-1 text-sm text-ink/70">Signed in as {customer.phone}</p>
        </div>
        <form action={logout}>
          <Button type="submit" variant="ghost">
            <LogOut className="h-4 w-4" aria-hidden /> Sign out
          </Button>
        </form>
      </div>
      <div className="mt-8 grid gap-8 lg:grid-cols-[13rem_minmax(0,1fr)]">
        <AccountNav />
        <div className="min-w-0">{children}</div>
      </div>
    </div>
  )
}
