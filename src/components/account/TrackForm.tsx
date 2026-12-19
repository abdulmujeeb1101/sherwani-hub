'use client'
// Guest tracking: order number and phone, then the code sent to that phone, then the timeline.
import { useActionState } from 'react'
import { trackStep, type TrackState } from '@/actions/orders'
import { OrderTimelineView } from '@/components/account/OrderTimelineView'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'

export function TrackForm() {
  const [state, action, pending] = useActionState<TrackState, FormData>(trackStep, { step: 'ASK' })

  if (state.step === 'DONE') {
    const t = state.timeline
    return (
      <div className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center gap-3">
          <h2 className="text-3xl">Order {t.number}</h2>
          <Badge tone={t.status === 'CANCELLED' ? 'maroon' : 'emerald'}>{t.statusLabel}</Badge>
        </div>
        <OrderTimelineView timeline={t} />
      </div>
    )
  }

  const askCode = state.step === 'CODE'
  return (
    <form action={action} className="flex max-w-md flex-col gap-4">
      <Input label="Order number" name="number" placeholder="SH-2026-00001" defaultValue={state.number} readOnly={askCode} required maxLength={30} />
      <Input
        label="Phone number you ordered with"
        name="phone"
        type="tel"
        autoComplete="tel"
        defaultValue={state.phone}
        readOnly={askCode}
        required
        maxLength={30}
      />
      {askCode && (
        <>
          <p className="text-sm text-ink/75">If the order number and phone match, we&apos;ve sent a 6-digit code to that phone.</p>
          <Input label="Code" name="code" inputMode="numeric" autoComplete="one-time-code" pattern="\d{6}" maxLength={6} required />
        </>
      )}
      {state.error && (
        <p className="text-sm font-medium text-maroon" role="alert">
          {state.error}
        </p>
      )}
      <Button type="submit" disabled={pending}>
        {pending ? 'Please wait…' : askCode ? 'Show my order' : 'Send me a code'}
      </Button>
    </form>
  )
}
