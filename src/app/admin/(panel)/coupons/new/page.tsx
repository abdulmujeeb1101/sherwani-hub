import type { Metadata } from 'next'
import Link from 'next/link'
import { ArrowLeft } from 'lucide-react'
import { CouponForm } from '@/components/admin/CouponForm'
import { requireStaff } from '@/lib/auth/session'

export const metadata: Metadata = { title: 'New coupon' }

export default async function NewCouponPage() {
  await requireStaff('OWNER', 'SALES')
  return (
    <div className="flex flex-col gap-6">
      <Link href="/admin/coupons" className="inline-flex items-center gap-1 text-sm font-semibold text-emerald hover:underline">
        <ArrowLeft className="h-4 w-4" aria-hidden /> All coupons
      </Link>
      <h1 className="text-4xl">New coupon</h1>
      <CouponForm coupon={null} />
    </div>
  )
}
