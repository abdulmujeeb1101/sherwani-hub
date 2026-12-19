// Coupons and how often each has been used.
import type { Metadata } from 'next'
import Link from 'next/link'
import { Plus } from 'lucide-react'
import { DataTable } from '@/components/admin/DataTable'
import { Badge } from '@/components/ui/Badge'
import { LinkButton } from '@/components/ui/Button'
import { requireStaff } from '@/lib/auth/session'
import { db } from '@/lib/db'
import { formatINR } from '@/lib/money'

export const metadata: Metadata = { title: 'Coupons' }

const day = (d: Date) => d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Kolkata' })

export default async function CouponsPage() {
  await requireStaff('OWNER', 'SALES')
  const coupons = await db.coupon.findMany({ orderBy: { createdAt: 'desc' }, include: { _count: { select: { redemptions: true } } } })
  const now = new Date()
  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center gap-4">
        <h1 className="text-4xl">Coupons</h1>
        <LinkButton href="/admin/coupons/new">
          <Plus className="h-4 w-4" aria-hidden /> New coupon
        </LinkButton>
      </div>
      <DataTable
        caption="Coupons"
        rows={coupons}
        rowKey={(c) => c.id}
        empty="No coupons yet."
        columns={[
          {
            header: 'Code',
            cell: (c) => (
              <Link href={`/admin/coupons/${c.id}`} className="font-mono font-semibold text-emerald underline">
                {c.code}
              </Link>
            ),
          },
          { header: 'Discount', cell: (c) => (c.kind === 'PERCENT' ? `${c.value}%${c.maxDiscount ? ` (up to ${formatINR(c.maxDiscount)})` : ''}` : formatINR(c.value)) },
          { header: 'Used', cell: (c) => `${c._count.redemptions}${c.usageLimit ? ` of ${c.usageLimit}` : ''}`, className: 'text-right' },
          { header: 'Ends', cell: (c) => (c.endsAt ? day(new Date(c.endsAt.getTime() - 1)) : '—') },
          {
            header: 'State',
            cell: (c) => {
              const ended = c.endsAt !== null && c.endsAt <= now
              return (
                <span className="flex flex-wrap gap-1">
                  <Badge tone={c.active && !ended ? 'emerald' : 'neutral'}>{!c.active ? 'Off' : ended ? 'Ended' : 'On'}</Badge>
                  {c.customerId && <Badge>One customer</Badge>}
                  {c.isSample && <Badge>Sample</Badge>}
                </span>
              )
            },
          },
        ]}
      />
    </div>
  )
}
