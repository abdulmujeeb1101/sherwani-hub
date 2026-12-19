'use server'
// Staff buttons for content: enquiries from the contact form (round 1). Blog, FAQ, gallery and
// reviews come in round 2.
import { revalidatePath } from 'next/cache'
import type { ActionState } from '@/actions/admin/orders'
import { requireStaff } from '@/lib/auth/session'
import { setEnquiryStatus } from '@/lib/data/admin-catalog'

export async function setEnquiryStatusAction(id: string, status: 'NEW' | 'DONE'): Promise<ActionState> {
  const staff = await requireStaff('OWNER', 'SALES')
  const r = await setEnquiryStatus(staff, id, status === 'DONE' ? 'DONE' : 'NEW')
  if (!r.ok) return { error: r.code === 'FORBIDDEN' ? "Your role can't change this." : 'That enquiry no longer exists.' }
  revalidatePath('/admin/enquiries')
  return { ok: status === 'DONE' ? 'Marked done.' : 'Reopened.' }
}
