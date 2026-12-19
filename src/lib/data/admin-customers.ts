// Customers for staff (owner and sales: customers.read). Tailors never see them.
import type { StaffUser } from '@/generated/prisma/client'
import { db } from '@/lib/db'
import { can } from '@/lib/auth/permissions'

export function customerList(search: string | undefined, take = 100) {
  const q = search?.trim()
  return db.customer.findMany({
    where: q
      ? {
          OR: [
            { name: { contains: q, mode: 'insensitive' } },
            { phone: { contains: q.replace(/\s+/g, '') } },
            { email: { contains: q, mode: 'insensitive' } },
          ],
        }
      : {},
    orderBy: { createdAt: 'desc' },
    take,
    include: { _count: { select: { orders: true } } },
  })
}

export function customerDetail(id: string) {
  return db.customer.findUnique({
    where: { id },
    include: {
      addresses: true,
      measurementProfiles: { orderBy: { updatedAt: 'desc' } },
      orders: { orderBy: { createdAt: 'desc' }, take: 50, select: { id: true, number: true, status: true, total: true, amountPaid: true, createdAt: true } },
      appointments: { orderBy: { startsAt: 'desc' }, take: 20 },
      quotes: { orderBy: { createdAt: 'desc' }, take: 20, select: { id: true, description: true, status: true, price: true, createdAt: true } },
      credits: { select: { amount: true } },
    },
  })
}

export async function saveCustomerNotes(staff: StaffUser, customerId: string, notes: string): Promise<{ ok: true } | { ok: false; code: 'FORBIDDEN' | 'NOT_FOUND' | 'BAD_INPUT' }> {
  if (!can(staff.role, 'customers.read')) return { ok: false, code: 'FORBIDDEN' }
  const text = notes.trim()
  if (text.length > 2000) return { ok: false, code: 'BAD_INPUT' }
  return db.$transaction(async (tx) => {
    const before = await tx.customer.findUnique({ where: { id: customerId }, select: { notes: true } })
    if (!before) return { ok: false, code: 'NOT_FOUND' } as const
    await tx.customer.update({ where: { id: customerId }, data: { notes: text || null } })
    await tx.auditLog.create({
      data: { staffId: staff.id, action: 'customer.notes', entity: 'Customer', entityId: customerId, before: { notes: before.notes }, after: { notes: text } },
    })
    return { ok: true } as const
  })
}
