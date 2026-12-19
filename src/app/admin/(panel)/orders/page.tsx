// Orders desk: every order with filters by status and a search by number, phone or name.
import type { Metadata } from 'next'
import Link from 'next/link'
import { Plus, Search } from 'lucide-react'
import { DataTable } from '@/components/admin/DataTable'
import { Badge } from '@/components/ui/Badge'
import { Button, LinkButton } from '@/components/ui/Button'
import { requireStaff } from '@/lib/auth/session'
import { listOrdersForStaff, STATUS_FILTERS } from '@/lib/data/admin-orders'
import { ORDER_STATUS_LABELS } from '@/lib/domain/stages'
import { formatINR } from '@/lib/money'
import { cn } from '@/lib/cn'
import { orderStatusTone, STAGE_NAMES } from '@/lib/stage-names'

export const metadata: Metadata = { title: 'Orders' }

const dateFmt = new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', timeZone: 'Asia/Kolkata' })
const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v)

export default async function OrdersPage({ searchParams }: PageProps<'/admin/orders'>) {
  await requireStaff('OWNER', 'SALES')
  const sp = await searchParams
  const q = first(sp.q)?.slice(0, 60) ?? ''
  const status = STATUS_FILTERS.some((s) => s.value === first(sp.status)) ? first(sp.status)! : 'OPEN'
  const orders = await listOrdersForStaff({ status, q })
  type Row = (typeof orders)[number]

  const href = (s: string) => `/admin/orders?${new URLSearchParams({ status: s, ...(q ? { q } : {}) })}`

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-wrap items-center gap-4">
          <h1 className="text-4xl">Orders</h1>
          <LinkButton href="/admin/orders/new">
            <Plus className="h-4 w-4" aria-hidden /> Walk-in order
          </LinkButton>
        </div>
        <form role="search" className="flex items-end gap-2" action="/admin/orders">
          <input type="hidden" name="status" value={status} />
          <label className="flex flex-col gap-1 text-sm font-semibold">
            Find an order
            <input
              name="q"
              defaultValue={q}
              maxLength={60}
              placeholder="Number, phone or name"
              className="w-64 rounded-md border border-ink/20 bg-white px-3 py-2 text-sm font-normal focus:border-emerald focus:outline-none focus:ring-2 focus:ring-emerald/30"
            />
          </label>
          <Button type="submit" variant="outline">
            <Search className="h-4 w-4" aria-hidden /> Search
          </Button>
        </form>
      </div>

      <nav aria-label="Filter by status">
        <ul className="flex flex-wrap gap-2">
          {STATUS_FILTERS.map((f) => (
            <li key={f.value}>
              <Link
                href={href(f.value)}
                aria-current={f.value === status ? 'page' : undefined}
                className={cn(
                  'inline-block rounded-full border px-3 py-1 text-sm font-semibold transition-colors',
                  f.value === status ? 'border-emerald bg-emerald text-ivory' : 'border-ink/15 bg-white text-ink/80 hover:border-emerald',
                )}
              >
                {f.label}
              </Link>
            </li>
          ))}
        </ul>
      </nav>

      <DataTable<Row>
        caption="Orders"
        rows={orders}
        rowKey={(o) => o.id}
        empty={q ? `No orders match “${q}”` : 'No orders here'}
        columns={[
          {
            header: 'Order',
            cell: (o) => (
              <Link href={`/admin/orders/${o.id}`} className="font-semibold text-emerald-deep underline-offset-2 hover:underline">
                {o.number}
              </Link>
            ),
          },
          { header: 'Placed', cell: (o) => dateFmt.format(o.createdAt) },
          {
            header: 'Customer',
            cell: (o) => (
              <>
                <p>{o.customer.name ?? '—'}</p>
                <p className="text-xs text-ink/65">{o.customer.phone}</p>
              </>
            ),
          },
          {
            header: 'Outfits',
            cell: (o) => (
              <ul className="flex flex-col gap-0.5">
                {o.items.map((i, n) => (
                  <li key={n}>
                    {i.title}
                    {i.stage && <span className="text-xs text-ink/65"> · {STAGE_NAMES[i.stage]}</span>}
                  </li>
                ))}
              </ul>
            ),
          },
          {
            header: 'Event',
            cell: (o) =>
              o.eventDate ? (
                <span className={cn(o.deadlineStatus === 'TIGHT' || o.deadlineStatus === 'NOT_POSSIBLE' ? 'font-semibold text-maroon' : '')}>
                  {dateFmt.format(o.eventDate)}
                </span>
              ) : (
                '—'
              ),
          },
          { header: 'Status', cell: (o) => <Badge tone={orderStatusTone(o.status)}>{ORDER_STATUS_LABELS[o.status]}</Badge> },
          {
            header: 'Total',
            className: 'text-right',
            cell: (o) => (
              <>
                <p className="font-semibold">{formatINR(o.total)}</p>
                {o.amountPaid < o.total && o.status !== 'CANCELLED' && <p className="text-xs text-maroon">{formatINR(o.total - o.amountPaid)} due</p>}
              </>
            ),
          },
        ]}
      />
      {orders.length === 100 && <p className="text-sm text-ink/65">Showing the newest 100. Search to find older orders.</p>}
    </div>
  )
}
