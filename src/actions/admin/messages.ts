'use server'
import { revalidatePath } from 'next/cache'
import type { ActionState } from '@/actions/admin/orders'
import { requireStaff } from '@/lib/auth/session'
import { retryNotification } from '@/lib/data/admin-messages'

export async function retryNotificationAction(id: string): Promise<ActionState> {
  const staff = await requireStaff('OWNER', 'SALES')
  const r = await retryNotification(staff, id)
  if (!r.ok) return { error: r.code === 'FORBIDDEN' ? "Your role can't do this." : 'This message is no longer failed.' }
  revalidatePath('/admin/messages')
  return { ok: 'It will be sent again within a minute.' }
}
