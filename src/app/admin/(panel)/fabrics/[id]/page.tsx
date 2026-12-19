import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { ArrowLeft } from 'lucide-react'
import { FabricForm } from '@/components/admin/FabricForm'
import { requireStaff } from '@/lib/auth/session'
import { db } from '@/lib/db'

export const metadata: Metadata = { title: 'Edit fabric' }

export default async function EditFabricPage({ params }: PageProps<'/admin/fabrics/[id]'>) {
  await requireStaff('OWNER', 'SALES')
  const { id } = await params
  const fabric = await db.fabric.findUnique({ where: { id } })
  if (!fabric) notFound()
  return (
    <div className="flex flex-col gap-6">
      <Link href="/admin/fabrics" className="inline-flex items-center gap-1 text-sm font-semibold text-emerald hover:underline">
        <ArrowLeft className="h-4 w-4" aria-hidden /> All fabrics
      </Link>
      <h1 className="text-4xl">{fabric.name}</h1>
      <FabricForm fabric={fabric} />
    </div>
  )
}
