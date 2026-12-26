// Styles: the ready designs customers start from. The owner also sees "Remove sample content".
import type { Metadata } from 'next'
import Link from 'next/link'
import { Plus } from 'lucide-react'
import { removeSampleContentAction } from '@/actions/admin/catalog'
import { ActionForm, SubmitButton } from '@/components/admin/ActionForm'
import { DataTable } from '@/components/admin/DataTable'
import { Badge } from '@/components/ui/Badge'
import { LinkButton } from '@/components/ui/Button'
import { Card, CardBody } from '@/components/ui/Card'
import { Input } from '@/components/ui/Input'
import { requireStaff } from '@/lib/auth/session'
import { sampleContentCounts } from '@/lib/data/sample-content'
import { db } from '@/lib/db'
import { GARMENT_LABELS } from '@/lib/domain/types'
import { formatINR } from '@/lib/money'

export const metadata: Metadata = { title: 'Styles' }

export default async function StylesPage() {
  const staff = await requireStaff('OWNER', 'SALES')
  const [styles, samples] = await Promise.all([
    db.style.findMany({ orderBy: [{ garmentType: 'asc' }, { name: 'asc' }], include: { _count: { select: { images: true } } } }),
    staff.role === 'OWNER' ? sampleContentCounts() : null,
  ])
  const sampleTotal = samples ? Object.values(samples).reduce((a, b) => a + b, 0) : 0

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center gap-4">
        <h1 className="text-4xl">Styles</h1>
        <LinkButton href="/admin/styles/new">
          <Plus className="h-4 w-4" aria-hidden /> New style
        </LinkButton>
      </div>
      <DataTable
        caption="Styles"
        rows={styles}
        rowKey={(s) => s.id}
        empty="No styles yet. Add your first one."
        columns={[
          {
            header: 'Style',
            cell: (s) => (
              <Link href={`/admin/styles/${s.id}`} className="font-semibold text-emerald underline">
                {s.name}
              </Link>
            ),
          },
          { header: 'Garment', cell: (s) => GARMENT_LABELS[s.garmentType] },
          { header: 'Stitching', cell: (s) => formatINR(s.stitchingPrice), className: 'text-right' },
          { header: 'Photos', cell: (s) => s._count.images, className: 'text-right' },
          {
            header: 'Shown',
            cell: (s) => (
              <span className="flex flex-wrap gap-1">
                <Badge tone={s.active ? 'emerald' : 'neutral'}>{s.active ? 'On the site' : 'Hidden'}</Badge>
                {s.featured && <Badge tone="gold">Featured</Badge>}
                {s.isSample && <Badge>Sample</Badge>}
              </span>
            ),
          },
        ]}
      />

      {samples && sampleTotal > 0 && (
        <Card>
          <CardBody className="flex flex-col gap-3">
            <h2 className="text-2xl">Remove sample content</h2>
            <p className="text-sm text-ink/80">
              The shop came with sample content so you could try everything: {samples.styles} styles, {samples.fabrics} fabrics, {samples.coupons} coupons,{' '}
              {samples.customers} demo customers with {samples.orders} orders and {samples.appointments} appointments, and sample reviews, gallery, blog
              and FAQ. When your own styles and fabrics are in, remove the samples. Your own items and real customers are never touched, nor is any
              sample you have edited (it counts as yours). Samples that real orders use are switched off instead of removed. This can&apos;t be undone.
            </p>
            <ActionForm action={removeSampleContentAction} className="max-w-sm">
              <Input label="Type REMOVE to confirm" name="confirm" autoComplete="off" required />
              <SubmitButton variant="danger" pendingLabel="Removing…">
                Remove sample content
              </SubmitButton>
            </ActionForm>
          </CardBody>
        </Card>
      )}
    </div>
  )
}
