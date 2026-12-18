// The dashboard arrives in Task 29. Until then, staff land on the screen they use most.
import { redirect } from 'next/navigation'
import { requireStaff } from '@/lib/auth/session'

export default async function AdminHome() {
  const staff = await requireStaff()
  redirect(staff.role === 'TAILOR' ? '/admin/production' : '/admin/orders')
}
