// Staff appointments: a day or week list with status buttons and rescheduling (design §5.5), and
// the dates the shop is closed for bookings (owner, sales).
// Tailors see the list (to plan trials) without the customer's phone, address or fees.
import type { Metadata } from 'next'
import Link from 'next/link'
import { ChevronLeft, ChevronRight, Video } from 'lucide-react'
import { addBlockedDateAction, removeBlockedDateAction, rescheduleAction, setAppointmentStatusAction } from '@/actions/admin/appointments'
import { ActionForm, SubmitButton } from '@/components/admin/ActionForm'
import { Badge } from '@/components/ui/Badge'
import { Card, CardBody } from '@/components/ui/Card'
import { EmptyState } from '@/components/ui/EmptyState'
import { Input } from '@/components/ui/Input'
import { APPOINTMENT_LABELS, APPOINTMENT_STATUS_LABELS } from '@/lib/appointment-labels'
import { can } from '@/lib/auth/permissions'
import { requireStaff } from '@/lib/auth/session'
import { staffAppointments, upcomingBlockedDates } from '@/lib/data/appointments'
import { addDays, isCalendarDate, istDate } from '@/lib/dates'
import { istTimeOf } from '@/lib/domain/slots'
import { formatINR } from '@/lib/money'
import { cn } from '@/lib/cn'

export const metadata: Metadata = { title: 'Appointments' }

const TONES = { BOOKED: 'emerald', DONE: 'neutral', NO_SHOW: 'maroon', CANCELLED: 'neutral' } as const

function dayHeading(date: string) {
  return new Date(`${date}T00:00:00Z`).toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' })
}

function addressText(address: unknown): string | null {
  if (!address || typeof address !== 'object') return null
  const a = address as Record<string, unknown>
  return [a.line1, a.line2, a.city, a.pincode].filter((v) => typeof v === 'string' && v).join(', ')
}

export default async function AppointmentsPage({ searchParams }: PageProps<'/admin/appointments'>) {
  const staff = await requireStaff()
  const params = await searchParams
  const view = params.view === 'week' ? 'week' : 'day'
  const today = istDate(new Date())
  const date = typeof params.date === 'string' && isCalendarDate(params.date) ? params.date : today
  const days = view === 'week' ? 7 : 1
  const manage = can(staff.role, 'orders.write')
  const [list, blocked] = await Promise.all([staffAppointments(date, days, staff.role), manage ? upcomingBlockedDates() : []])

  const byDay = new Map<string, typeof list>()
  for (let i = 0; i < days; i++) byDay.set(addDays(date, i), [])
  for (const a of list) byDay.get(istDate(a.startsAt))?.push(a)

  const link = (p: { view?: string; date?: string }) => `/admin/appointments?view=${p.view ?? view}&date=${p.date ?? date}`
  const tab = (active: boolean) => cn('rounded-full px-4 py-1.5 text-sm font-semibold', active ? 'bg-emerald text-ivory' : 'text-emerald hover:bg-emerald/10')

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-4xl">Appointments</h1>
        <nav aria-label="View" className="flex gap-1 rounded-full border border-ink/10 bg-white p-1">
          <Link href={link({ view: 'day' })} className={tab(view === 'day')} aria-current={view === 'day' ? 'page' : undefined}>
            Day
          </Link>
          <Link href={link({ view: 'week' })} className={tab(view === 'week')} aria-current={view === 'week' ? 'page' : undefined}>
            Week
          </Link>
        </nav>
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <Link href={link({ date: addDays(date, -days) })} className="inline-flex items-center gap-1 text-sm font-semibold text-emerald hover:underline">
          <ChevronLeft className="h-4 w-4" aria-hidden /> Earlier
        </Link>
        <Link href={link({ date: today })} className="text-sm font-semibold text-emerald hover:underline">
          Today
        </Link>
        <Link href={link({ date: addDays(date, days) })} className="inline-flex items-center gap-1 text-sm font-semibold text-emerald hover:underline">
          Later <ChevronRight className="h-4 w-4" aria-hidden />
        </Link>
      </div>

      {list.length === 0 && view === 'day' ? (
        <EmptyState title={`Nothing booked for ${dayHeading(date)}`}>New bookings from the website appear here.</EmptyState>
      ) : (
        [...byDay.entries()].map(([day, items]) => (
          <section key={day} aria-label={dayHeading(day)} className="flex flex-col gap-3">
            <h2 className="text-2xl">{dayHeading(day)}</h2>
            {items.length === 0 && <p className="text-sm text-ink/60">Nothing booked.</p>}
            {items.map((a) => (
              <Card key={a.id}>
                <CardBody className="flex flex-col gap-3">
                  <div className="flex flex-wrap items-center gap-3">
                    <span className="text-xl font-semibold tabular-nums">{istTimeOf(a.startsAt)}</span>
                    <span className="font-semibold">{APPOINTMENT_LABELS[a.type]}</span>
                    <Badge tone={TONES[a.status]}>{APPOINTMENT_STATUS_LABELS[a.status]}</Badge>
                  </div>
                  <p className="text-sm">
                    {a.name}
                    {manage && <> · {a.phone}</>}
                    {a.order && (
                      <>
                        {' '}
                        · order{' '}
                        {manage ? (
                          <Link href={`/admin/orders/${a.order.id}`} className="font-semibold text-emerald underline">
                            {a.order.number}
                          </Link>
                        ) : (
                          a.order.number
                        )}
                      </>
                    )}
                  </p>
                  {a.videoUrl && (
                    <a href={a.videoUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-sm font-semibold text-emerald underline">
                      <Video className="h-4 w-4" aria-hidden /> Join the video call
                    </a>
                  )}
                  {manage && a.type === 'HOME_VISIT' && (
                    <p className="text-sm">
                      {addressText(a.address)} · fee {formatINR(a.fee)}
                    </p>
                  )}
                  {a.notes && <p className="text-sm text-ink/75">“{a.notes}”</p>}
                  {manage && a.status === 'BOOKED' && (
                    <div className="flex flex-wrap items-end gap-2">
                      <ActionForm action={setAppointmentStatusAction.bind(null, a.id, 'DONE')}>
                        <SubmitButton pendingLabel="Saving…">Done</SubmitButton>
                      </ActionForm>
                      <ActionForm action={setAppointmentStatusAction.bind(null, a.id, 'NO_SHOW')}>
                        <SubmitButton variant="outline" pendingLabel="Saving…">
                          No-show
                        </SubmitButton>
                      </ActionForm>
                      <ActionForm action={setAppointmentStatusAction.bind(null, a.id, 'CANCELLED')}>
                        <SubmitButton variant="outline" pendingLabel="Saving…">
                          Cancel
                        </SubmitButton>
                      </ActionForm>
                      <details className="basis-full">
                        <summary className="cursor-pointer text-sm font-semibold text-emerald">Reschedule</summary>
                        <ActionForm action={rescheduleAction.bind(null, a.id)} className="mt-2 flex-row flex-wrap items-end">
                          <Input label="Date" name={`date-${a.id}`} type="date" min={today} defaultValue={istDate(a.startsAt)} required />
                          <Input label="Time" name={`time-${a.id}`} type="time" step={60} defaultValue={istTimeOf(a.startsAt)} required />
                          <SubmitButton pendingLabel="Moving…">Move</SubmitButton>
                        </ActionForm>
                      </details>
                    </div>
                  )}
                </CardBody>
              </Card>
            ))}
          </section>
        ))
      )}

      {manage && (
        <Card>
          <CardBody className="flex flex-col gap-4">
            <section aria-labelledby="closed-dates" className="flex flex-col gap-3">
              <h2 id="closed-dates" className="text-2xl">
                Closed dates
              </h2>
              <p className="text-sm text-ink/75">No appointments can be booked on these days (holidays, days off).</p>
              {blocked.length === 0 ? (
                <p className="text-sm text-ink/60">None coming up.</p>
              ) : (
                <ul className="flex flex-col gap-2 text-sm">
                  {blocked.map((b) => (
                    <li key={b.id} className="flex flex-wrap items-center gap-3">
                      <span className="font-semibold">
                        {new Date(`${b.date}T00:00:00Z`).toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' })}
                      </span>
                      <span className="text-ink/75">{b.reason}</span>
                      <ActionForm action={removeBlockedDateAction.bind(null, b.id)}>
                        <SubmitButton variant="outline" pendingLabel="Opening…">
                          Open again
                        </SubmitButton>
                      </ActionForm>
                    </li>
                  ))}
                </ul>
              )}
              <ActionForm action={addBlockedDateAction} className="flex-row flex-wrap items-end">
                <Input label="Date" name="blockedDate" type="date" min={today} required />
                <Input label="Why" name="blockedReason" maxLength={100} placeholder="e.g. Eid, shop closed" required />
                <SubmitButton pendingLabel="Saving…">Close this date</SubmitButton>
              </ActionForm>
            </section>
          </CardBody>
        </Card>
      )}
    </div>
  )
}
