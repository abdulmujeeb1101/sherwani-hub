import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { ArrowLeft } from 'lucide-react'
import { CouponForm } from '@/components/admin/CouponForm'
import { requireStaff } from '@/lib/auth/session'
import { db } from '@/lib/db'

export const metadata: Metadata = { title: 'Edit coupon' }

export default async function EditCouponPage({ params }: PageProps<'/admin/coupons/[id]'>) {
  await requireStaff('OWNER', 'SALES')
  const { id } = await params
  const coupon = await db.coupon.findUnique({ where: { id } })
  if (!coupon) notFound()
  return (
    <div className="flex flex-col gap-6">
      <Link href="/admin/coupons" className="inline-flex items-center gap-1 text-sm font-semibold text-emerald hover:underline">
        <ArrowLeft className="h-4 w-4" aria-hidden /> All coupons
      </Link>
      <h1 className="font-mono text-4xl">{coupon.code}</h1>
      <CouponForm coupon={coupon} />
    </div>
  )
}
