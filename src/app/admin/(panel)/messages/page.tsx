// The messages outbox: every WhatsApp, SMS and email the shop sent or tried to send. Failed ones
// can be sent again. While the stand-in senders are on, this is where "sent" messages show up.
import type { Metadata } from 'next'
import Link from 'next/link'
import { retryNotificationAction } from '@/actions/admin/messages'
import { ActionForm, SubmitButton } from '@/components/admin/ActionForm'
import { Badge } from '@/components/ui/Badge'
import { Card, CardBody } from '@/components/ui/Card'
import { EmptyState } from '@/components/ui/EmptyState'
import type { NotificationStatus } from '@/generated/prisma/enums'
import { requireStaff } from '@/lib/auth/session'
import { outbox, outboxCounts } from '@/lib/data/admin-messages'
import { cn } from '@/lib/cn'

export const metadata: Metadata = { title: 'Messages' }

const STATUSES: { value: NotificationStatus; label: string; tone: 'gold' | 'emerald' | 'maroon' | 'neutral' }[] = [
  { value: 'FAILED', label: 'Failed', tone: 'maroon' },
  { value: 'PENDING', label: 'Waiting', tone: 'gold' },
  { value: 'SENT', label: 'Sent', tone: 'emerald' },
  { value: 'SKIPPED', label: 'Skipped (no consent)', tone: 'neutral' },
]

const when = (d: Date) => d.toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Kolkata' })

export default async function MessagesPage({ searchParams }: PageProps<'/admin/messages'>) {
  await requireStaff('OWNER', 'SALES')
  const sp = await searchParams
  const status = STATUSES.find((s) => s.value === sp.status)?.value
  const [rows, counts] = await Promise.all([outbox(status), outboxCounts()])
  const chip = (active: boolean) => cn('rounded-full border px-3 py-1 text-sm font-semibold', active ? 'border-emerald bg-emerald text-ivory' : 'border-ink/15 bg-white text-emerald')
  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-4xl">Messages</h1>
      <nav aria-label="Filter" className="flex flex-wrap gap-2">
        <Link href="/admin/messages" className={chip(!status)} aria-current={!status ? 'page' : undefined}>
          All
        </Link>
        {STATUSES.map((s) => (
          <Link key={s.value} href={`/admin/messages?status=${s.value}`} className={chip(status === s.value)} aria-current={status === s.value ? 'page' : undefined}>
            {s.label} ({counts[s.value]})
          </Link>
        ))}
      </nav>
      {rows.length === 0 ? (
        <EmptyState title="No messages here" />
      ) : (
        <Card>
          <CardBody>
            <ul className="flex flex-col divide-y divide-ink/10">
              {rows.map((m) => {
                const s = STATUSES.find((x) => x.value === m.status)!
                return (
                  <li key={m.id} className="flex flex-col gap-1 py-3">
                    <div className="flex flex-wrap items-center gap-2 text-sm">
                      <Badge tone={s.tone}>{s.label}</Badge>
                      <span className="font-semibold">{m.channel}</span>
                      <span>{m.to}</span>
                      <span className="text-ink/60">
                        {m.template} · {when(m.createdAt)}
                        {m.provider && ` · via ${m.provider}`}
                        {m.attempts > 0 && ` · ${m.attempts} tries`}
                      </span>
                    </div>
                    {/* One-time codes are never shown to staff. */}
                    <p className="whitespace-pre-line text-sm text-ink/80">{m.template === 'OTP' ? '(sign-in code hidden)' : m.body}</p>
                    {m.error && <p className="text-xs text-maroon">{m.error}</p>}
                    {m.status === 'FAILED' && (
                      <ActionForm action={retryNotificationAction.bind(null, m.id)}>
                        <SubmitButton variant="outline" pendingLabel="Queuing…">
                          Send again
                        </SubmitButton>
                      </ActionForm>
                    )}
                  </li>
                )
              })}
            </ul>
          </CardBody>
        </Card>
      )}
    </div>
  )
}
