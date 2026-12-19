// A new style: choose the garment first (it decides which options apply), then the details.
import type { Metadata } from 'next'
import Link from 'next/link'
import { ArrowLeft } from 'lucide-react'
import { StyleForm } from '@/components/admin/StyleForm'
import { requireStaff } from '@/lib/auth/session'
import { db } from '@/lib/db'
import { GARMENT_LABELS, GARMENT_TYPES, type GarmentType } from '@/lib/domain/types'

export const metadata: Metadata = { title: 'New style' }

export default async function NewStylePage({ searchParams }: PageProps<'/admin/styles/new'>) {
  await requireStaff('OWNER', 'SALES')
  const { garment } = await searchParams
  const garmentType = GARMENT_TYPES.find((g) => g === garment) as GarmentType | undefined
  const [groups, fabrics] = garmentType
    ? await Promise.all([
        db.optionGroup.findMany({ include: { values: { orderBy: { sort: 'asc' } } }, orderBy: [{ step: 'asc' }, { sort: 'asc' }] }),
        db.fabric.findMany({ where: { garmentTypes: { has: garmentType } }, orderBy: { name: 'asc' } }),
      ])
    : [[], []]
  return (
    <div className="flex flex-col gap-6">
      <Link href="/admin/styles" className="inline-flex items-center gap-1 text-sm font-semibold text-emerald hover:underline">
        <ArrowLeft className="h-4 w-4" aria-hidden /> All styles
      </Link>
      <h1 className="text-4xl">New style</h1>
      {garmentType ? (
        <StyleForm style={null} garmentType={garmentType} groups={groups} fabrics={fabrics} />
      ) : (
        <div className="flex flex-col gap-3">
          <p>Which garment is it?</p>
          <div className="flex flex-wrap gap-2">
            {GARMENT_TYPES.map((g) => (
              <Link key={g} href={`/admin/styles/new?garment=${g}`} className="rounded-full border border-ink/15 bg-white px-4 py-2 text-sm font-semibold hover:border-emerald">
                {GARMENT_LABELS[g]}
              </Link>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
