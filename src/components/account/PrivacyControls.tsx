'use client'
// The privacy page's switches: marketing consent, and deleting the account.
import { useState, useTransition } from 'react'
import { deleteAccount, setMarketingConsent } from '@/actions/account'
import { Button } from '@/components/ui/Button'
import { Checkbox } from '@/components/ui/Checkbox'
import { Input } from '@/components/ui/Input'
import { toast } from '@/components/ui/Toast'

export function ConsentSwitches({ whatsapp, email }: { whatsapp: boolean; email: boolean }) {
  const [state, setState] = useState({ MARKETING_WHATSAPP: whatsapp, MARKETING_EMAIL: email })
  const [pending, start] = useTransition()

  function change(kind: 'MARKETING_WHATSAPP' | 'MARKETING_EMAIL', granted: boolean) {
    setState((s) => ({ ...s, [kind]: granted }))
    start(async () => {
      try {
        await setMarketingConsent(kind, granted)
        toast(granted ? 'You will get our offers.' : 'We will not send you offers.')
      } catch {
        setState((s) => ({ ...s, [kind]: !granted }))
        toast('Could not save. Please try again.', 'error')
      }
    })
  }

  return (
    <div className="flex flex-col gap-4">
      <Checkbox
        name="consentWhatsapp"
        label="Send me offers and new styles on WhatsApp"
        hint="Order updates always come, whatever you choose here."
        checked={state.MARKETING_WHATSAPP}
        disabled={pending}
        onChange={(e) => change('MARKETING_WHATSAPP', e.target.checked)}
      />
      <Checkbox
        name="consentEmail"
        label="Send me offers and new styles by email"
        checked={state.MARKETING_EMAIL}
        disabled={pending}
        onChange={(e) => change('MARKETING_EMAIL', e.target.checked)}
      />
    </div>
  )
}

export function DeleteAccountForm() {
  const [open, setOpen] = useState(false)
  const [confirmation, setConfirmation] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [pending, start] = useTransition()

  if (!open) {
    return (
      <Button variant="outline" className="border-maroon text-maroon hover:bg-maroon/5" onClick={() => setOpen(true)}>
        Delete my account
      </Button>
    )
  }
  return (
    <div className="flex flex-col gap-4 rounded-lg border border-maroon/30 bg-maroon/5 p-4">
      <p className="text-sm">
        This removes your name, email, addresses, measurements, saved designs, wishlist, cart and photos, and signs you out.
        Your orders and invoices stay, because the law requires the shop to keep them. This can&apos;t be undone.
      </p>
      <Input
        label="Type DELETE to confirm"
        name="deleteConfirm"
        autoComplete="off"
        value={confirmation}
        onChange={(e) => setConfirmation(e.target.value)}
        error={error ?? undefined}
      />
      <div className="flex flex-wrap gap-3">
        <Button
          variant="danger"
          disabled={pending || confirmation.trim().toUpperCase() !== 'DELETE'}
          onClick={() =>
            start(async () => {
              const result = await deleteAccount(confirmation)
              if (result && !result.ok) setError(result.error)
            })
          }
        >
          {pending ? 'Deleting…' : 'Delete my account'}
        </Button>
        <Button variant="ghost" onClick={() => setOpen(false)}>
          Keep my account
        </Button>
      </div>
    </div>
  )
}
