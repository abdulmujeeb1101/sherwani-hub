// The staff dashboard: what needs attention today. Tailors go straight to the production board.
import type { Metadata } from 'next'
import Link from 'next/link'
import type { ReactNode } from 'react'
import { redirect } from 'next/navigation'
import { AlertTriangle, CalendarDays, HandCoins, Inbox, Mail, MessageCircleWarning, Palette, Plus, Wallet } from 'lucide-react'
import { LinkButton } from '@/components/ui/Button'
import { Card, CardBody } from '@/components/ui/Card'
import { APPOINTMENT_LABELS } from '@/lib/appointment-labels'
import { requireStaff } from '@/lib/auth/session'
import { dashboard } from '@/lib/data/dashboard'
import { istTimeOf } from '@/lib/domain/slots'
import { formatINR } from '@/lib/money'
import { STAGE_NAMES } from '@/lib/stage-names'

export const metadata: Metadata = { title: 'Dashboard' }

const shortDate = (d: string) => new Date(`${d}T00:00:00Z`).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', timeZone: 'UTC' })

function Panel({ title, icon, count, href, tone, children }: { title: string; icon: ReactNode; count: number; href: string; tone?: 'alert'; children?: ReactNode }) {
  return (
    <Card>
      <CardBody className="flex flex-col gap-3">
        <div className="flex items-center justify-between gap-3">
          <h2 className="flex items-center gap-2 text-xl">
            {icon} {title}
          </h2>
          <Link href={href} className={tone === 'alert' && count > 0 ? 'text-2xl font-semibold text-maroon' : 'text-2xl font-semibold text-emerald'}>
            {count}
          </Link>
        </div>
        {children}
      </CardBody>
    </Card>
  )
}

export default async function AdminHome() {
  const staff = await requireStaff()
  if (staff.role === 'TAILOR') redirect('/admin/production')
  const d = await dashboard()
  const owed = d.pendingBalances.reduce((sum, b) => sum + b.balance, 0)

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-4xl">Today</h1>
        <LinkButton href="/admin/orders/new">
          <Plus className="h-4 w-4" aria-hidden /> Walk-in order
        </LinkButton>
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <Panel title="Late outfits" icon={<AlertTriangle className="h-5 w-5" aria-hidden />} count={d.lateItems.length} href="/admin/production" tone="alert">
          {d.lateItems.length === 0 ? (
            <p className="text-sm text-ink/70">Nothing is late.</p>
          ) : (
            <ul className="flex flex-col gap-1 text-sm">
              {d.lateItems.slice(0, 8).map((i) => (
                <li key={i.id}>
                  <Link href={`/admin/orders/${i.orderId}`} className="font-semibold text-emerald underline">
                    {i.number}
                  </Link>{' '}
                  {i.personName ?? i.title} · {i.stage ? STAGE_NAMES[i.stage] : '—'} · was due {i.dueDate && shortDate(i.dueDate)}
                </li>
              ))}
            </ul>
          )}
        </Panel>
        <Panel title="Appointments today" icon={<CalendarDays className="h-5 w-5" aria-hidden />} count={d.todayAppointments.length} href="/admin/appointments">
          {d.todayAppointments.length === 0 ? (
            <p className="text-sm text-ink/70">None booked.</p>
          ) : (
            <ul className="flex flex-col gap-1 text-sm">
              {d.todayAppointments.map((a) => (
                <li key={a.id}>
                  <span className="font-semibold tabular-nums">{istTimeOf(a.startsAt)}</span> {a.name} · {APPOINTMENT_LABELS[a.type]}
                </li>
              ))}
            </ul>
          )}
        </Panel>
        <Panel title="Due in the next 7 days" icon={<CalendarDays className="h-5 w-5" aria-hidden />} count={d.dueThisWeek.length} href="/admin/production">
          {d.dueThisWeek.length > 0 && (
            <ul className="flex flex-col gap-1 text-sm">
              {d.dueThisWeek.slice(0, 8).map((i) => (
                <li key={i.id}>
                  {i.dueDate && shortDate(i.dueDate)} ·{' '}
                  <Link href={`/admin/orders/${i.orderId}`} className="font-semibold text-emerald underline">
                    {i.number}
                  </Link>{' '}
                  {i.personName ?? i.title} · {i.stage ? STAGE_NAMES[i.stage] : '—'}
                </li>
              ))}
            </ul>
          )}
        </Panel>
        <Panel title="Balances to collect" icon={<Wallet className="h-5 w-5" aria-hidden />} count={d.pendingBalances.length} href="/admin/orders?status=READY">
          {d.pendingBalances.length > 0 && (
            <>
              <p className="text-sm">{formatINR(owed)} owed on ready or handed-over outfits.</p>
              <ul className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
                {d.pendingBalances.slice(0, 10).map((b) => (
                  <li key={b.id}>
                    <Link href={`/admin/orders/${b.id}`} className="font-semibold text-emerald underline">
                      {b.number}
                    </Link>{' '}
                    {formatINR(b.balance)}
                  </li>
                ))}
              </ul>
            </>
          )}
        </Panel>
        {staff.role === 'OWNER' && (
          <Panel
            title="Refunds to make"
            icon={<HandCoins className="h-5 w-5" aria-hidden />}
            count={d.refundsToMake.length}
            href={d.refundsToMake[0]?.orderId ? `/admin/orders/${d.refundsToMake[0].orderId}` : '/admin/orders?status=CANCELLED'}
            tone="alert"
          >
            {d.refundsToMake.length === 0 ? (
              <p className="text-sm text-ink/70">Nothing to give back.</p>
            ) : (
              <ul className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
                {d.refundsToMake.slice(0, 10).map((r) => (
                  <li key={r.id}>
                    {r.orderId ? (
                      <Link href={`/admin/orders/${r.orderId}`} className="font-semibold text-emerald underline">
                        {r.number}
                      </Link>
                    ) : (
                      'No order'
                    )}{' '}
                    {formatINR(r.amount)}
                    {r.status === 'FAILED' && <span className="text-maroon"> (failed)</span>}
                  </li>
                ))}
              </ul>
            )}
          </Panel>
        )}
        <Panel title="Quote requests waiting" icon={<Inbox className="h-5 w-5" aria-hidden />} count={d.newQuotes} href="/admin/quotes" />
        <Panel title="Enquiries to answer" icon={<Mail className="h-5 w-5" aria-hidden />} count={d.newEnquiries} href="/admin/enquiries" />
        <Panel title="Fabrics running low" icon={<Palette className="h-5 w-5" aria-hidden />} count={d.lowStock.length} href="/admin/fabrics" tone="alert">
          {d.lowStock.length > 0 && (
            <p className="text-sm">{d.lowStock.map((f) => `${f.name} (${(f.stockCm / 100).toLocaleString('en-IN')} m)`).join(', ')}</p>
          )}
        </Panel>
        <Panel title="Messages that failed" icon={<MessageCircleWarning className="h-5 w-5" aria-hidden />} count={d.failedMessages} href="/admin/messages?status=FAILED" tone="alert" />
      </div>
    </div>
  )
}
