import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { Card, CardBody } from '@/components/ui/Card'
import { GoldDivider } from '@/components/ui/motifs'
import { CustomerLoginForm } from '@/components/shop/CustomerLoginForm'
import { safeNextPath } from '@/lib/auth/next-path'
import { getCustomer } from '@/lib/auth/session'

export const metadata: Metadata = { title: 'Sign in', robots: { index: false } }

export default async function LoginPage({ searchParams }: PageProps<'/login'>) {
  const params = await searchParams
  const next = safeNextPath(typeof params.next === 'string' ? params.next : null, '/account')
  if (await getCustomer()) redirect(next)

  return (
    <div className="mx-auto max-w-md px-4 py-14 sm:py-20">
      <p className="text-center font-label-caps text-xs text-emerald">Your account</p>
      <h1 className="mt-2 text-center text-4xl">Sign in with your phone</h1>
      <p className="mt-3 text-center text-sm text-ink/75">
        We&apos;ll send a 6-digit code by SMS. No password needed. New here? This also creates your account.
      </p>
      <GoldDivider className="my-8" />
      <Card>
        <CardBody>
          <CustomerLoginForm next={next} />
        </CardBody>
      </Card>
    </div>
  )
}
