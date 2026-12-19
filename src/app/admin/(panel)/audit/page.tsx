// The audit log (owner only): who changed what, newest first, with the before and after values.
import type { Metadata } from 'next'
import Link from 'next/link'
import { Card, CardBody } from '@/components/ui/Card'
import { EmptyState } from '@/components/ui/EmptyState'
import { requireStaff } from '@/lib/auth/session'
import { db } from '@/lib/db'
import { cn } from '@/lib/cn'

export const metadata: Metadata = { title: 'Audit log' }

const PAGE = 100
const when = (d: Date) => d.toLocaleString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Kolkata' })

export default async function AuditPage({ searchParams }: PageProps<'/admin/audit'>) {
  await requireStaff('OWNER')
  const sp = await searchParams
  const entity = typeof sp.entity === 'string' && /^[A-Za-z]{1,40}$/.test(sp.entity) ? sp.entity : undefined
  const before = typeof sp.before === 'string' && !Number.isNaN(Date.parse(sp.before)) ? new Date(sp.before) : undefined
  const [rows, entities] = await Promise.all([
    db.auditLog.findMany({
      where: { ...(entity ? { entity } : {}), ...(before ? { createdAt: { lt: before } } : {}) },
      orderBy: { createdAt: 'desc' },
      take: PAGE,
      include: { staff: { select: { name: true } } },
    }),
    db.auditLog.groupBy({ by: ['entity'], orderBy: { entity: 'asc' } }),
  ])
  const link = (p: { entity?: string; before?: string }) => `/admin/audit?${new URLSearchParams(Object.entries(p).filter((e): e is [string, string] => !!e[1]))}`
  const chip = (active: boolean) => cn('rounded-full border px-3 py-1 text-sm font-semibold', active ? 'border-emerald bg-emerald text-ivory' : 'border-ink/15 bg-white text-emerald')
  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-4xl">Audit log</h1>
      <nav aria-label="Filter" className="flex flex-wrap gap-2">
        <Link href="/admin/audit" className={chip(!entity)} aria-current={!entity ? 'page' : undefined}>
          Everything
        </Link>
        {entities.map((e) => (
          <Link key={e.entity} href={link({ entity: e.entity })} className={chip(entity === e.entity)} aria-current={entity === e.entity ? 'page' : undefined}>
            {e.entity}
          </Link>
        ))}
      </nav>
      {rows.length === 0 ? (
        <EmptyState title="Nothing recorded yet" />
      ) : (
        <Card>
          <CardBody>
            <ul className="flex flex-col divide-y divide-ink/10">
              {rows.map((r) => (
                <li key={r.id} className="py-3">
                  <details>
                    <summary className="cursor-pointer text-sm">
                      <span className="tabular-nums text-ink/70">{when(r.createdAt)}</span> · <strong>{r.staff?.name ?? 'System'}</strong> · {r.action} ·{' '}
                      <span className="text-ink/70">
                        {r.entity} {r.entityId}
                      </span>
                    </summary>
                    <div className="mt-2 grid gap-2 text-xs sm:grid-cols-2">
                      <pre className="overflow-x-auto rounded bg-ink/5 p-2">{r.before === null ? '—' : JSON.stringify(r.before, null, 2)}</pre>
                      <pre className="overflow-x-auto rounded bg-ink/5 p-2">{r.after === null ? '—' : JSON.stringify(r.after, null, 2)}</pre>
                    </div>
                  </details>
                </li>
              ))}
            </ul>
          </CardBody>
        </Card>
      )}
      {rows.length === PAGE && (
        <Link href={link({ entity, before: rows.at(-1)!.createdAt.toISOString() })} className="font-semibold text-emerald underline">
          Older entries
        </Link>
      )}
    </div>
  )
}
