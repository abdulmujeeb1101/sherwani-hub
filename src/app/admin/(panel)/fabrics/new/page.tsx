import type { Metadata } from 'next'
import Link from 'next/link'
import { ArrowLeft } from 'lucide-react'
import { FabricForm } from '@/components/admin/FabricForm'
import { requireStaff } from '@/lib/auth/session'

export const metadata: Metadata = { title: 'New fabric' }

export default async function NewFabricPage() {
  await requireStaff('OWNER', 'SALES')
  return (
    <div className="flex flex-col gap-6">
      <Link href="/admin/fabrics" className="inline-flex items-center gap-1 text-sm font-semibold text-emerald hover:underline">
        <ArrowLeft className="h-4 w-4" aria-hidden /> All fabrics
      </Link>
      <h1 className="text-4xl">New fabric</h1>
      <FabricForm fabric={null} />
    </div>
  )
}
