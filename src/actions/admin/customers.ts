'use server'
import { revalidatePath } from 'next/cache'
import type { ActionState } from '@/actions/admin/orders'
import { requireStaff } from '@/lib/auth/session'
import { saveCustomerNotes } from '@/lib/data/admin-customers'

export async function saveCustomerNotesAction(customerId: string, _prev: ActionState, form: FormData): Promise<ActionState> {
  const staff = await requireStaff('OWNER', 'SALES')
  const r = await saveCustomerNotes(staff, customerId, String(form.get('notes') ?? ''))
  if (!r.ok) return { error: r.code === 'BAD_INPUT' ? 'Notes can be up to 2,000 characters.' : r.code === 'NOT_FOUND' ? 'That customer no longer exists.' : "Your role can't do this." }
  revalidatePath(`/admin/customers/${customerId}`)
  return { ok: 'Notes saved.' }
}
