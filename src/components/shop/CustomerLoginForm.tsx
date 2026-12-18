'use client'
// Two steps: phone number → 6-digit code. No passwords.
import { useActionState, useState } from 'react'
import { sendLoginOtp, verifyLoginOtp, type CustomerLoginState } from '@/actions/auth'
import { Button } from '@/components/ui/Button'
import { Checkbox } from '@/components/ui/Checkbox'
import { Input } from '@/components/ui/Input'

const start: CustomerLoginState = { step: 'phone' }

export function CustomerLoginForm({ next }: { next: string }) {
  const [sent, sendAction, sending] = useActionState(sendLoginOtp, start)
  const [checked, verifyAction, verifying] = useActionState(verifyLoginOtp, start)
  const [changing, setChanging] = useState(false)
  const onCodeStep = sent.step === 'code' && !changing

  if (!onCodeStep) {
    return (
      <form action={(fd) => { setChanging(false); sendAction(fd) }} className="flex flex-col gap-5">
        <Input
          label="Mobile number"
          name="phone"
          type="tel"
          inputMode="tel"
          autoComplete="tel"
          placeholder="98765 43210"
          required
          defaultValue={sent.phone}
          hint="Indian mobile, or your full number with + if you live abroad."
          error={sent.step === 'phone' ? sent.error : undefined}
        />
        <Checkbox name="marketing" label="Send me offers and new styles on WhatsApp" hint="You can stop any time." />
        <Button type="submit" size="lg" disabled={sending}>
          {sending ? 'Sending…' : 'Send code'}
        </Button>
      </form>
    )
  }

  return (
    <form action={verifyAction} className="flex flex-col gap-5">
      <p className="text-sm text-ink/80">
        We sent a 6-digit code to <span className="font-semibold text-ink">{sent.phone}</span>.
      </p>
      {sent.devCode && (
        <p className="rounded-md border border-dashed border-gold bg-gold-light/30 px-3 py-2 text-sm" role="status">
          Development only: your code is <span className="font-semibold tracking-widest">{sent.devCode}</span>
        </p>
      )}
      <input type="hidden" name="phone" value={sent.phone} />
      <input type="hidden" name="marketing" value={sent.marketing ? 'on' : 'off'} />
      <input type="hidden" name="next" value={next} />
      <Input
        label="Code"
        name="code"
        inputMode="numeric"
        autoComplete="one-time-code"
        pattern="\d{6}"
        maxLength={6}
        required
        autoFocus
        error={checked.error}
      />
      <Button type="submit" size="lg" disabled={verifying}>
        {verifying ? 'Checking…' : 'Verify and continue'}
      </Button>
      <button type="button" onClick={() => setChanging(true)} className="text-sm font-semibold text-emerald underline underline-offset-2">
        Use a different number or get a new code
      </button>
    </form>
  )
}
