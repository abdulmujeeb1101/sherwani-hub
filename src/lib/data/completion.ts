// An order is COMPLETED when every outfit is delivered and it is fully paid (design §5.7).
// Alterations don't reopen it. Kept apart from the other order code so payments can call it.
import type { Prisma } from '@/generated/prisma/client'
import { db } from '@/lib/db'

/**
 * Completes the order if it is done; true only for the call that completed it, so calling it
 * again (or from two places at once) changes nothing.
 * Round 2 (Task 27): loyalty points and the referral reward are added here. They must be safe to
 * repeat (LoyaltyLedger is unique per order and reason), because payments and hand-over may also
 * set COMPLETED through deriveOrderStatus.
 */
export async function completeOrderIfDone(orderId: string, tx?: Prisma.TransactionClient): Promise<boolean> {
  const client = tx ?? db
  const order = await client.order.findUnique({ where: { id: orderId }, include: { items: { select: { stage: true } } } })
  if (!order || order.status === 'COMPLETED' || order.status === 'CANCELLED') return false
  const made = order.items.filter((i) => i.stage !== null)
  if (made.length === 0 || made.some((i) => i.stage !== 'DELIVERED') || order.amountPaid < order.total) return false
  const { count } = await client.order.updateMany({
    where: { id: orderId, status: { notIn: ['COMPLETED', 'CANCELLED'] } },
    data: { status: 'COMPLETED', completedAt: new Date() },
  })
  return count === 1
}
