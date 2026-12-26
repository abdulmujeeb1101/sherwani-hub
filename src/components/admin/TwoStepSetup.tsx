// Switching on 2-step sign-in: a QR code for an authenticator app (Google Authenticator, Microsoft
// Authenticator, …), the key to type in instead, and the 6-digit code that proves it works.
// Used on "My account" and on the page owners must pass in production (/admin/two-step).
import { confirmTotpAction } from '@/actions/admin/staff'
import { ActionForm, SubmitButton } from '@/components/admin/ActionForm'
import { Input } from '@/components/ui/Input'

export function TwoStepSetup({ setup, then }: { setup: { secret: string; qrSvg: string }; then?: 'dashboard' }) {
  return (
    <>
      <p className="max-w-2xl text-sm text-ink/80">
        With this on, signing in needs your password and a 6-digit code from an app on your phone, so a stolen password alone can&apos;t get in. Scan
        the code with an authenticator app, then type the 6 digits it shows.
      </p>
      <div className="flex flex-wrap items-start gap-6">
        {/* The QR code is made on our server from the secret below; nothing leaves the shop. */}
        <div
          className="rounded-lg bg-white p-2 ring-1 ring-ink/10"
          role="img"
          aria-label="QR code for your authenticator app"
          dangerouslySetInnerHTML={{ __html: setup.qrSvg }}
        />
        <div className="flex flex-col gap-3">
          <p className="text-sm">
            Can&apos;t scan? Type this key into the app: <code className="break-all rounded bg-ink/5 px-1">{setup.secret}</code>
          </p>
          <ActionForm action={confirmTotpAction} className="max-w-xs">
            <input type="hidden" name="secret" value={setup.secret} />
            {then && <input type="hidden" name="then" value={then} />}
            <Input label="6-digit code" name="code" inputMode="numeric" autoComplete="one-time-code" pattern="\d{6}" maxLength={6} required />
            <SubmitButton>Switch on</SubmitButton>
          </ActionForm>
        </div>
      </div>
    </>
  )
}
