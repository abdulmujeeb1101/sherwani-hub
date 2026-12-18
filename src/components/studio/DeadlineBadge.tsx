'use client'
// "Will it be ready in time?": the event date, how it reaches the customer, and the answer.
import { CalendarCheck, CalendarClock, CalendarX } from 'lucide-react'
import { Checkbox } from '@/components/ui/Checkbox'
import { Input } from '@/components/ui/Input'
import { Select } from '@/components/ui/Select'
import type { Courier } from '@/lib/data/studio'
import type { DeadlineResult } from '@/lib/domain/deadline'
import { cn } from '@/lib/cn'

const COURIER_OPTIONS: { value: Courier; label: string }[] = [
  { value: 'NONE', label: 'I will collect it from the shop' },
  { value: 'IN', label: 'Courier within India' },
  { value: 'INTL', label: 'Courier abroad' },
]

/** "2026-02-14" → "14 Feb 2026" (India time). */
function niceDate(isoDate: string): string {
  return new Date(`${isoDate}T00:00:00+05:30`).toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'Asia/Kolkata',
  })
}

export function DeadlineBadge({
  eventDate,
  courier,
  rush,
  onEventDate,
  onCourier,
  onRush,
  deadline,
  error,
  minDate,
  rushPercent,
  stale,
}: {
  eventDate: string
  courier: Courier
  rush: boolean
  onEventDate: (value: string) => void
  onCourier: (value: Courier) => void
  onRush: (value: boolean) => void
  deadline?: DeadlineResult
  error?: string
  /** Today, India time ("YYYY-MM-DD"). */
  minDate: string
  rushPercent: number
  stale: boolean
}) {
  const status = eventDate && !stale ? deadline?.status : undefined
  const offerRush = rush || status === 'TIGHT' || status === 'NOT_POSSIBLE'

  return (
    <section aria-label="Ready in time?" className="rounded-xl border border-ink/10 bg-white p-5">
      <h2 className="font-label-caps text-xs text-emerald">Ready in time?</h2>
      <div className="mt-3 grid gap-4 sm:grid-cols-2">
        <Input label="Event date" name="eventDate" type="date" min={minDate} value={eventDate} onChange={(e) => onEventDate(e.target.value)} error={error} />
        <Select
          label="How you'll get it"
          name="courier"
          value={courier}
          onChange={(e) => onCourier(e.target.value as Courier)}
          options={COURIER_OPTIONS}
        />
      </div>

      {status && deadline && (
        <div
          role="status"
          className={cn(
            'mt-4 flex items-start gap-3 rounded-lg px-4 py-3 text-sm',
            status === 'SAFE' && 'bg-emerald/10 text-emerald-deep',
            status === 'TIGHT' && 'bg-gold-light/40 text-ink',
            status === 'NOT_POSSIBLE' && 'bg-maroon/10 text-maroon',
          )}
        >
          {status === 'SAFE' && <CalendarCheck className="mt-0.5 h-5 w-5 shrink-0" aria-hidden />}
          {status === 'TIGHT' && <CalendarClock className="mt-0.5 h-5 w-5 shrink-0" aria-hidden />}
          {status === 'NOT_POSSIBLE' && <CalendarX className="mt-0.5 h-5 w-5 shrink-0" aria-hidden />}
          <div>
            <p className="font-semibold">
              {status === 'SAFE' && 'Ready in good time'}
              {status === 'TIGHT' && 'It will be close'}
              {status === 'NOT_POSSIBLE' && 'We can’t promise this date'}
            </p>
            <p>
              Ready by {niceDate(deadline.readyDate)}, including a trial. We need it by {niceDate(deadline.neededBy)}.
            </p>
            {status === 'TIGHT' && !rush && <p className="mt-1">Choose rush to be safe.</p>}
            {status === 'NOT_POSSIBLE' && (
              <p className="mt-1">Try lighter embroidery or rush, or call us and we&apos;ll see what we can do.</p>
            )}
          </div>
        </div>
      )}

      {offerRush && (
        <Checkbox
          className="mt-4"
          name="rush"
          label={`Rush: we make it sooner (+${rushPercent}% on the outfit)`}
          checked={rush}
          onChange={(e) => onRush(e.target.checked)}
        />
      )}
    </section>
  )
}
