// Fabrics, with stock in metres and a warning when it runs low.
import type { Metadata } from 'next'
import Link from 'next/link'
import { Plus } from 'lucide-react'
import { DataTable } from '@/components/admin/DataTable'
import { Badge } from '@/components/ui/Badge'
import { LinkButton } from '@/components/ui/Button'
import { requireStaff } from '@/lib/auth/session'
import { db } from '@/lib/db'
import { formatINR } from '@/lib/money'

export const metadata: Metadata = { title: 'Fabrics' }

const metres = (cm: number) => `${(cm / 100).toLocaleString('en-IN', { maximumFractionDigits: 2 })} m`

export default async function FabricsPage() {
  await requireStaff('OWNER', 'SALES')
  const fabrics = await db.fabric.findMany({ orderBy: { name: 'asc' } })
  const low = fabrics.filter((f) => f.active && f.lowStockCm > 0 && f.stockCm < f.lowStockCm)
  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center gap-4">
        <h1 className="text-4xl">Fabrics</h1>
        <LinkButton href="/admin/fabrics/new">
          <Plus className="h-4 w-4" aria-hidden /> New fabric
        </LinkButton>
      </div>
      {low.length > 0 && (
        <p role="status" className="rounded-lg bg-maroon/10 px-4 py-3 text-sm text-maroon">
          Running low: {low.map((f) => f.name).join(', ')}.
        </p>
      )}
      <DataTable
        caption="Fabrics"
        rows={fabrics}
        rowKey={(f) => f.id}
        empty="No fabrics yet."
        columns={[
          {
            header: 'Fabric',
            cell: (f) => (
              <span className="flex items-center gap-2">
                <span className="h-5 w-5 shrink-0 rounded-full ring-1 ring-ink/15" style={{ backgroundColor: f.colourHex }} aria-hidden />
                <Link href={`/admin/fabrics/${f.id}`} className="font-semibold text-emerald underline">
                  {f.name}
                </Link>
              </span>
            ),
          },
          { header: 'Per metre', cell: (f) => formatINR(f.pricePerMetre), className: 'text-right' },
          {
            header: 'Stock',
            cell: (f) => (
              <span className="flex items-center justify-end gap-2">
                {metres(f.stockCm)}
                {f.lowStockCm > 0 && f.stockCm < f.lowStockCm && <Badge tone="maroon">Low</Badge>}
              </span>
            ),
            className: 'text-right',
          },
          {
            header: 'Shown',
            cell: (f) => (
              <span className="flex flex-wrap gap-1">
                <Badge tone={f.active ? 'emerald' : 'neutral'}>{f.active ? 'On the site' : 'Hidden'}</Badge>
                {f.isSample && <Badge>Sample</Badge>}
              </span>
            ),
          },
        ]}
      />
    </div>
  )
}
