// My account (every staff member): change my password, and switch on 2-step sign-in with an
// authenticator app (Google Authenticator, Microsoft Authenticator, …).
import type { Metadata } from 'next'
import { changePasswordAction, confirmTotpAction, disableTotpAction } from '@/actions/admin/staff'
import { ActionForm, SubmitButton } from '@/components/admin/ActionForm'
import { Badge } from '@/components/ui/Badge'
import { Card, CardBody } from '@/components/ui/Card'
import { Input } from '@/components/ui/Input'
import { requireStaff } from '@/lib/auth/session'
import { startTotpSetup } from '@/lib/data/admin-staff'

export const metadata: Metadata = { title: 'My account' }

export default async function AccountPage() {
  const staff = await requireStaff()
  const setup = staff.totpSecret ? null : await startTotpSetup(staff)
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
              <>
                <p className="max-w-2xl text-sm text-ink/80">
                  With this on, signing in needs your password and a 6-digit code from an app on your phone, so a stolen password alone can&apos;t get in.
                  Scan the code with an authenticator app, then type the 6 digits it shows.
                </p>
                <div className="flex flex-wrap items-start gap-6">
                  {/* The QR code is made on our server from the secret below; nothing leaves the shop. */}
                  <div className="rounded-lg bg-white p-2 ring-1 ring-ink/10" role="img" aria-label="QR code for your authenticator app" dangerouslySetInnerHTML={{ __html: setup.qrSvg }} />
                  <div className="flex flex-col gap-3">
                    <p className="text-sm">
                      Can&apos;t scan? Type this key into the app: <code className="break-all rounded bg-ink/5 px-1">{setup.secret}</code>
                    </p>
                    <ActionForm action={confirmTotpAction} className="max-w-xs">
                      <input type="hidden" name="secret" value={setup.secret} />
                      <Input label="6-digit code" name="code" inputMode="numeric" autoComplete="one-time-code" pattern="\d{6}" maxLength={6} required />
                      <SubmitButton>Switch on</SubmitButton>
                    </ActionForm>
                  </div>
                </div>
              </>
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
