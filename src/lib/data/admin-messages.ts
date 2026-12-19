// The messages outbox for staff: what was sent, what failed, and sending a failed one again.
import type { NotificationStatus, StaffUser } from '@/generated/prisma/client'
import { db } from '@/lib/db'
import { can } from '@/lib/auth/permissions'

export async function retryNotification(staff: StaffUser, id: string): Promise<{ ok: true } | { ok: false; code: 'FORBIDDEN' | 'NOT_FAILED' }> {
  if (!can(staff.role, 'messages.write')) return { ok: false, code: 'FORBIDDEN' }
  const changed = await db.notification.updateMany({
    where: { id, status: 'FAILED' },
    data: { status: 'PENDING', attempts: 0, error: null, sendAfter: new Date() },
  })
  if (changed.count === 0) return { ok: false, code: 'NOT_FAILED' }
  await db.auditLog.create({ data: { staffId: staff.id, action: 'message.retry', entity: 'Notification', entityId: id } })
  return { ok: true }
}

export function outbox(status: NotificationStatus | undefined, take = 100) {
  return db.notification.findMany({ where: status ? { status } : {}, orderBy: { createdAt: 'desc' }, take })
}

export async function outboxCounts(): Promise<Record<NotificationStatus, number>> {
  const rows = await db.notification.groupBy({ by: ['status'], _count: { _all: true } })
  const counts: Record<NotificationStatus, number> = { PENDING: 0, SENT: 0, FAILED: 0, SKIPPED: 0 }
  for (const r of rows) counts[r.status] = r._count._all
  return counts
}
