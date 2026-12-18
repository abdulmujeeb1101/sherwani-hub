import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { Card, CardBody } from '@/components/ui/Card'
import { Buta, JaaliPattern } from '@/components/ui/motifs'
import { StaffLoginForm } from '@/components/admin/StaffLoginForm'
import { safeNextPath } from '@/lib/auth/next-path'
import { getStaff } from '@/lib/auth/session'

export const metadata: Metadata = { title: 'Staff sign in', robots: { index: false } }

export default async function StaffLoginPage({ searchParams }: PageProps<'/admin/login'>) {
  const params = await searchParams
  const next = safeNextPath(typeof params.next === 'string' ? params.next : null, '/admin')
  if (await getStaff()) redirect(next)

  return (
    <main id="main" className="surface-emerald relative flex min-h-dvh items-center justify-center px-4 py-12">
      <JaaliPattern className="opacity-15" />
      <div className="relative w-full max-w-sm">
        <div className="mb-6 flex flex-col items-center gap-2 text-center">
          <Buta className="h-9 w-9 text-gold-light" />
          <p className="font-label-caps text-sm text-gold-light">Shop admin</p>
          <h1 className="text-3xl">Staff sign in</h1>
        </div>
        <Card className="text-ink">
          <CardBody>
            <StaffLoginForm next={next} />
          </CardBody>
        </Card>
      </div>
    </main>
  )
}
