// My account (every staff member): change my password, and switch on 2-step sign-in with an
// authenticator app (Google Authenticator, Microsoft Authenticator, …).
import type { Metadata } from 'next'
import { changePasswordAction, disableTotpAction } from '@/actions/admin/staff'
import { ActionForm, SubmitButton } from '@/components/admin/ActionForm'
import { TwoStepSetup } from '@/components/admin/TwoStepSetup'
import { Badge } from '@/components/ui/Badge'
import { Card, CardBody } from '@/components/ui/Card'
import { Input } from '@/components/ui/Input'
import { needsTwoStepSetup } from '@/lib/auth/permissions'
import { requireStaff } from '@/lib/auth/session'
import { startTotpSetup } from '@/lib/data/admin-staff'

export const metadata: Metadata = { title: 'My account' }

export default async function AccountPage() {
  const staff = await requireStaff()
  const setup = staff.totpSecret ? null : await startTotpSetup(staff)
  // In production an owner's 2-step sign-in can't be switched off (only reset by another owner).
  const mustKeep = needsTwoStepSetup({ role: staff.role, totpSecret: null })
  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-4xl">My account</h1>
      <p>
        {staff.name} · {staff.email}
      </p>
      <Card>
        <CardBody>
          <section aria-labelledby="password" className="flex flex-col gap-4">
            <h2 id="password" className="text-2xl">
              Password
            </h2>
            <ActionForm action={changePasswordAction} className="max-w-md">
              <Input label="Current password" name="current" type="password" autoComplete="current-password" required />
              <Input label="New password" name="next" type="password" autoComplete="new-password" minLength={10} required hint="At least 10 characters." />
              <Input label="New password again" name="repeat" type="password" autoComplete="new-password" minLength={10} required />
              <SubmitButton>Change password</SubmitButton>
            </ActionForm>
          </section>
        </CardBody>
      </Card>
      <Card>
        <CardBody>
          <section aria-labelledby="two-step" className="flex flex-col gap-4">
            <h2 id="two-step" className="flex items-center gap-3 text-2xl">
              2-step sign-in <Badge tone={staff.totpSecret ? 'emerald' : 'gold'}>{staff.totpSecret ? 'On' : 'Off'}</Badge>
            </h2>
            {setup ? (
              <TwoStepSetup setup={setup} />
            ) : mustKeep ? (
              <p className="text-sm text-ink/80">
                Owners must keep 2-step sign-in on. To move it to a new phone, press &quot;Switch off 2-step (lost phone)&quot; on your own row on the Staff
                page, then set it up again. Lost your phone and can&apos;t sign in? Whoever runs the shop&apos;s server can reset it (see the README).
              </p>
            ) : (
              <ActionForm action={disableTotpAction} className="max-w-xs">
                <p className="text-sm text-ink/80">To switch it off, type a current code from your app.</p>
                <Input label="6-digit code" name="code" inputMode="numeric" autoComplete="one-time-code" pattern="\d{6}" maxLength={6} required />
                <SubmitButton variant="outline">Switch off</SubmitButton>
              </ActionForm>
            )}
          </section>
        </CardBody>
      </Card>
    </div>
  )
}
