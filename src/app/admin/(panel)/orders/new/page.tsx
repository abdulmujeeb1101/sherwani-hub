// A walk-in order at the counter: the same studio, prices and rules as the website, with the
// advance paid at the shop.
import type { Metadata } from 'next'
import Link from 'next/link'
import { ArrowLeft } from 'lucide-react'
import { WalkInBuilder } from '@/components/admin/WalkInBuilder'
import { requireStaff } from '@/lib/auth/session'
import { db } from '@/lib/db'
import { istDate } from '@/lib/dates'
import { getSettings } from '@/lib/settings'

export const metadata: Metadata = { title: 'New walk-in order' }

export default async function NewWalkInPage() {
  await requireStaff('OWNER', 'SALES')
  const [styles, settings] = await Promise.all([
    db.style.findMany({ where: { active: true }, orderBy: [{ garmentType: 'asc' }, { name: 'asc' }], select: { slug: true, name: true } }),
    getSettings(),
  ])
  return (
    <div className="flex flex-col gap-6">
      <Link href="/admin/orders" className="inline-flex items-center gap-1 text-sm font-semibold text-emerald hover:underline">
        <ArrowLeft className="h-4 w-4" aria-hidden /> All orders
      </Link>
      <h1 className="text-4xl">New walk-in order</h1>
      <WalkInBuilder
        styles={styles}
        settings={{
          appUrl: process.env.APP_URL ?? 'http://localhost:3000',
          shopName: settings.shop.name,
          advancePercent: settings.payments.advancePercent,
          rushPercent: settings.deadline.rushPercent,
          today: istDate(new Date()),
        }}
      />
    </div>
  )
}
