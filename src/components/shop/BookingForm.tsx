'use client'
// The last booking step: who's coming, an order for a trial or pickup, the address for a home visit.
import { useActionState } from 'react'
import { bookMyAppointment, type BookState } from '@/actions/appointments'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { Select } from '@/components/ui/Select'
import { Textarea } from '@/components/ui/Textarea'

type Props = {
  type: string
  date: string
  time: string
  name: string
  orders: { id: string; number: string }[]
  homeVisitCity: string
}

export function BookingForm({ type, date, time, name, orders, homeVisitCity }: Props) {
  const [state, action, pending] = useActionState<BookState, FormData>(bookMyAppointment, {})
  const needsOrder = type === 'TRIAL' || type === 'PICKUP'
  return (
    <form action={action} className="flex max-w-lg flex-col gap-4">
      <input type="hidden" name="type" value={type} />
      <input type="hidden" name="date" value={date} />
      <input type="hidden" name="time" value={time} />
      <Input label="Your name" name="name" defaultValue={name} autoComplete="name" required maxLength={80} />
      {needsOrder && orders.length > 0 && (
        <Select
          label="For which order?"
          name="orderId"
          options={[{ value: '', label: 'Not for a particular order' }, ...orders.map((o) => ({ value: o.id, label: o.number }))]}
        />
      )}
      {type === 'HOME_VISIT' && (
        <fieldset className="flex flex-col gap-3">
          <legend className="mb-1 font-semibold">Where should we come?</legend>
          <Input label="Address" name="line1" autoComplete="address-line1" required maxLength={120} />
          <Input label="Area or landmark (optional)" name="line2" autoComplete="address-line2" maxLength={120} />
          <div className="grid grid-cols-2 gap-3">
            <Input label="City" name="city" defaultValue={homeVisitCity} autoComplete="address-level2" required maxLength={60} hint={`Home visits are in ${homeVisitCity} only.`} />
            <Input label="PIN code" name="pincode" inputMode="numeric" autoComplete="postal-code" maxLength={12} />
          </div>
        </fieldset>
      )}
      <Textarea label="Anything we should know? (optional)" name="notes" rows={3} maxLength={500} />
      {state.error && (
        <p className="text-sm font-medium text-maroon" role="alert">
          {state.error}
        </p>
      )}
      <Button type="submit" size="lg" disabled={pending}>
        {pending ? 'Booking…' : 'Book this time'}
      </Button>
    </form>
  )
}
