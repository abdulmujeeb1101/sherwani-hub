// In production the owner's account must use 2-step sign-in (design §9). An owner who hasn't set it
// up yet is sent here by every staff page, and goes on to the dashboard once it's on. It sits
// outside the admin panel, whose layout would send them back here.
import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { LogOut } from 'lucide-react'
import { staffLogout } from '@/actions/auth'
import { TwoStepSetup } from '@/components/admin/TwoStepSetup'
import { Button } from '@/components/ui/Button'
import { Card, CardBody } from '@/components/ui/Card'
import { Buta, JaaliPattern } from '@/components/ui/motifs'
import { needsTwoStepSetup } from '@/lib/auth/permissions'
import { requireStaffForTwoStepSetup } from '@/lib/auth/session'
import { startTotpSetup } from '@/lib/data/admin-staff'

export const metadata: Metadata = { title: 'Switch on 2-step sign-in', robots: { index: false } }

export default async function TwoStepPage() {
  const staff = await requireStaffForTwoStepSetup()
  if (!needsTwoStepSetup(staff)) redirect('/admin')
  const setup = await startTotpSetup(staff)

  return (
    <main id="main" className="surface-emerald relative flex min-h-dvh items-center justify-center px-4 py-12">
      <JaaliPattern className="opacity-15" />
      <div className="relative w-full max-w-2xl">
        <div className="mb-6 flex flex-col items-center gap-2 text-center">
          <Buta className="h-9 w-9 text-gold-light" />
          <p className="font-label-caps text-sm text-gold-light">Shop admin</p>
          <h1 className="text-3xl">Switch on 2-step sign-in</h1>
        </div>
        <Card className="text-ink">
          <CardBody className="flex flex-col gap-4">
            <p>
              The owner&apos;s account can change prices, give refunds and add staff, so it needs more than a password. Set up 2-step sign-in once,
              and you&apos;ll go straight on to the shop admin.
            </p>
            <TwoStepSetup setup={setup} then="dashboard" />
            <form action={staffLogout} className="border-t border-ink/10 pt-4">
              <Button type="submit" variant="ghost" size="sm">
                <LogOut className="h-4 w-4" aria-hidden /> Sign out
              </Button>
            </form>
          </CardBody>
        </Card>
      </div>
    </main>
  )
}
