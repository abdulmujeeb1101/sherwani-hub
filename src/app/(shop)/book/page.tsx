// Book an appointment (design §5.5): type → date → time → confirm the phone with a code (if not
// signed in) → details. Each step is a link, so it works without JavaScript and can be shared.
import type { Metadata } from 'next'
import Link from 'next/link'
import { CalendarCheck, Video } from 'lucide-react'
import { cancelMyAppointmentAction } from '@/actions/appointments'
import { BookingForm } from '@/components/shop/BookingForm'
import { CustomerLoginForm } from '@/components/shop/CustomerLoginForm'
import { Button } from '@/components/ui/Button'
import { Card, CardBody } from '@/components/ui/Card'
import { APPOINTMENT_LABELS, formatWhen } from '@/lib/appointment-labels'
import { getCustomer } from '@/lib/auth/session'
import { availableSlots, myAppointments, openDates } from '@/lib/data/appointments'
import { db } from '@/lib/db'
import { formatINR } from '@/lib/money'
import { getSettings } from '@/lib/settings'
import { cn } from '@/lib/cn'
import type { AppointmentType } from '@/generated/prisma/enums'

export const metadata: Metadata = {
  title: 'Book an appointment',
  description: 'Visit the shop for a consultation, measurements, a trial or pickup, book a video call, or have us visit you at home.',
}

const TYPES = Object.keys(APPOINTMENT_LABELS) as AppointmentType[]

const DESCRIPTIONS: Record<AppointmentType, string> = {
  CONSULTATION: 'Talk through styles, fabrics and your event with us.',
  MEASUREMENT: 'We take every measurement for a perfect fit.',
  TRIAL: 'Try your outfit on before the finishing touches.',
  PICKUP: 'Collect your finished outfit.',
  VIDEO: 'A video call from home. We send you the link; no app needed.',
  HOME_VISIT: 'We come to you with fabrics and a measuring tape.',
}

const chip = 'rounded-full border px-4 py-2 text-sm font-semibold transition'

function dayLabel(date: string) {
  return new Date(`${date}T00:00:00Z`).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' })
}

function to12h(time: string) {
  const [h, m] = time.split(':').map(Number) as [number, number]
  return `${((h + 11) % 12) + 1}:${String(m).padStart(2, '0')} ${h < 12 ? 'am' : 'pm'}`
}

export default async function BookPage({ searchParams }: PageProps<'/book'>) {
  const params = await searchParams
  const one = (k: string) => (typeof params[k] === 'string' ? (params[k] as string) : undefined)
  const customer = await getCustomer()
  const { hours } = await getSettings()

  const booked = one('booked')
  if (booked && customer) {
    const a = await db.appointment.findFirst({ where: { id: booked, customerId: customer.id } })
    if (a) {
      return (
        <div className="mx-auto max-w-3xl px-4 py-12 sm:px-6">
          <CalendarCheck className="h-10 w-10 text-emerald" aria-hidden />
          <h1 className="mt-3 text-4xl sm:text-5xl">You&apos;re booked</h1>
          <p className="mt-3 text-lg">
            {APPOINTMENT_LABELS[a.type]} on <strong>{formatWhen(a.startsAt)}</strong>.
          </p>
          {a.videoUrl && (
            <p className="mt-3">
              <a href={a.videoUrl} className="inline-flex items-center gap-2 font-semibold text-emerald underline" target="_blank" rel="noopener noreferrer">
                <Video className="h-4 w-4" aria-hidden /> Your video call link
              </a>
            </p>
          )}
          {a.fee > 0 && <p className="mt-2 text-ink/80">The home visit fee of {formatINR(a.fee)} is paid at the visit.</p>}
          <p className="mt-3 text-ink/80">We&apos;ve sent the details to your phone, and we&apos;ll remind you the day before.</p>
          <Link href="/book" className="mt-6 inline-block font-semibold text-emerald underline">
            See your appointments
          </Link>
        </div>
      )
    }
  }

  const typeParam = one('type')
  const type = TYPES.includes(typeParam as AppointmentType) ? (typeParam as AppointmentType) : undefined
  const dates = type ? await openDates() : []
  const date = type && dates.includes(one('date') ?? '') ? one('date') : undefined
  const slots = date ? await availableSlots(date) : []
  const time = date && slots.some((s) => s.start === one('time') && s.available) ? one('time') : undefined
  const upcoming = customer ? await myAppointments(customer.id) : []
  const orders =
    customer && time && (type === 'TRIAL' || type === 'PICKUP')
      ? await db.order.findMany({
          where: { customerId: customer.id, status: { in: ['CONFIRMED', 'IN_PRODUCTION', 'READY', 'READY_FOR_PICKUP'] } },
          select: { id: true, number: true },
          orderBy: { createdAt: 'desc' },
        })
      : []
  const href = (p: Record<string, string | undefined>) => `/book?${new URLSearchParams(Object.entries(p).filter((e): e is [string, string] => !!e[1]))}`

  return (
    <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6">
      <p className="font-label-caps text-xs text-emerald">Appointments</p>
      <h1 className="mt-1 text-4xl sm:text-5xl">Book a time with us</h1>

      {upcoming.length > 0 && (
        <section aria-labelledby="upcoming" className="mt-8">
          <h2 id="upcoming" className="text-2xl">
            Your appointments
          </h2>
          <ul className="mt-3 flex flex-col gap-2">
            {upcoming.map((a) => (
              <li key={a.id} className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-ink/10 bg-white px-4 py-3">
                <span>
                  <strong>{APPOINTMENT_LABELS[a.type]}</strong> · {formatWhen(a.startsAt)}
                  {a.order && <> · order {a.order.number}</>}
                  {a.videoUrl && (
                    <>
                      {' '}
                      ·{' '}
                      <a href={a.videoUrl} className="font-semibold text-emerald underline" target="_blank" rel="noopener noreferrer">
                        video link
                      </a>
                    </>
                  )}
                </span>
                <form action={cancelMyAppointmentAction.bind(null, a.id)}>
                  <Button type="submit" variant="ghost" size="sm">
                    Cancel
                  </Button>
                </form>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section aria-labelledby="step-type" className="mt-10">
        <h2 id="step-type" className="text-2xl">
          1. What is it for?
        </h2>
        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {TYPES.map((t) => (
            <Link
              key={t}
              href={href({ type: t })}
              aria-current={t === type ? 'true' : undefined}
              className={cn('rounded-xl border bg-white p-4 transition hover:border-emerald', t === type ? 'border-emerald ring-2 ring-emerald/30' : 'border-ink/15')}
            >
              <span className="font-semibold">{APPOINTMENT_LABELS[t]}</span>
              <span className="mt-1 block text-sm text-ink/75">
                {DESCRIPTIONS[t]}
                {t === 'HOME_VISIT' && ` ${hours.homeVisitCity} only, ${formatINR(hours.homeVisitFee)}.`}
              </span>
            </Link>
          ))}
        </div>
      </section>

      {type && (
        <section aria-labelledby="step-date" className="mt-10">
          <h2 id="step-date" className="text-2xl">
            2. Which day?
          </h2>
          {dates.length === 0 ? (
            <p className="mt-3 text-ink/80">No days are open for booking right now. Please call us.</p>
          ) : (
            <div className="mt-4 flex flex-wrap gap-2">
              {dates.map((d) => (
                <Link
                  key={d}
                  href={href({ type, date: d })}
                  aria-current={d === date ? 'true' : undefined}
                  className={cn(chip, d === date ? 'border-emerald bg-emerald text-ivory' : 'border-ink/15 bg-white hover:border-emerald')}
                >
                  {dayLabel(d)}
                </Link>
              ))}
            </div>
          )}
        </section>
      )}

      {type && date && (
        <section aria-labelledby="step-time" className="mt-10">
          <h2 id="step-time" className="text-2xl">
            3. What time?
          </h2>
          {slots.some((s) => s.available) ? (
            <div className="mt-4 flex flex-wrap gap-2">
              {slots.map((s) =>
                s.available ? (
                  <Link
                    key={s.start}
                    href={href({ type, date, time: s.start })}
                    aria-current={s.start === time ? 'true' : undefined}
                    className={cn(chip, s.start === time ? 'border-emerald bg-emerald text-ivory' : 'border-ink/15 bg-white hover:border-emerald')}
                  >
                    {to12h(s.start)}
                  </Link>
                ) : (
                  <span key={s.start} className={cn(chip, 'border-ink/10 text-ink/35 line-through')} aria-label={`${to12h(s.start)} (full)`}>
                    {to12h(s.start)}
                  </span>
                ),
              )}
            </div>
          ) : (
            <p className="mt-3 text-ink/80">That day is fully booked. Please choose another day.</p>
          )}
        </section>
      )}

      {type && date && time && (
        <section aria-labelledby="step-details" className="mt-10">
          <h2 id="step-details" className="text-2xl">
            4. {customer ? 'Your details' : 'Confirm your phone number'}
          </h2>
          <Card className="mt-4">
            <CardBody>
              <p className="mb-4">
                {APPOINTMENT_LABELS[type]} on <strong>{dayLabel(date)}</strong> at <strong>{to12h(time)}</strong>.
              </p>
              {customer ? (
                <BookingForm type={type} date={date} time={time} name={customer.name ?? ''} orders={orders} homeVisitCity={hours.homeVisitCity} />
              ) : (
                <>
                  <p className="mb-4 text-ink/80">We&apos;ll text you a code. This also signs you in, so you can see and change your bookings.</p>
                  <CustomerLoginForm next={href({ type, date, time })} />
                </>
              )}
            </CardBody>
          </Card>
        </section>
      )}
    </div>
  )
}
