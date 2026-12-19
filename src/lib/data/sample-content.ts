// "Remove sample content" (owner only): deletes the seed's sample catalogue and content
// (isSample = true) and its demo customers, orders and appointments (notes starting "seed:", R12),
// in an order that respects foreign keys. Real rows are never touched: a demo customer who has
// a real order is kept.
import type { StaffUser } from '@/generated/prisma/client'
import { db } from '@/lib/db'

const SEED = { startsWith: 'seed:' }

export type SampleCounts = Record<'orders' | 'customers' | 'appointments' | 'styles' | 'fabrics' | 'coupons' | 'reviews' | 'gallery' | 'blog' | 'faq', number>

/** What would be removed now (for the confirmation). */
export async function sampleContentCounts(): Promise<SampleCounts> {
  const [orders, customers, appointments, styles, fabrics, coupons, reviews, gallery, blog, faq] = await Promise.all([
    db.order.count({ where: { notes: SEED } }),
    db.customer.count({ where: { notes: SEED } }),
    db.appointment.count({ where: { notes: SEED } }),
    db.style.count({ where: { isSample: true } }),
    db.fabric.count({ where: { isSample: true } }),
    db.coupon.count({ where: { isSample: true } }),
    db.review.count({ where: { isSample: true } }),
    db.galleryItem.count({ where: { isSample: true } }),
    db.blogPost.count({ where: { isSample: true } }),
    db.faqItem.count({ where: { isSample: true } }),
  ])
  return { orders, customers, appointments, styles, fabrics, coupons, reviews, gallery, blog, faq }
}

export async function removeSampleContent(
  staff: StaffUser,
): Promise<{ ok: true; removed: SampleCounts; keptCustomers: number } | { ok: false; code: 'FORBIDDEN' }> {
  if (staff.role !== 'OWNER') return { ok: false, code: 'FORBIDDEN' }

  return db.$transaction(
    async (tx) => {
      // Demo orders first (customers can't be deleted while they have orders). Their invoices and
      // messages only point at them loosely, so they go explicitly.
      const orderIds = (await tx.order.findMany({ where: { notes: SEED }, select: { id: true } })).map((o) => o.id)
      await tx.invoice.deleteMany({ where: { orderId: { in: orderIds } } })
      await tx.notification.deleteMany({ where: { orderId: { in: orderIds } } })
      const orders = await tx.order.deleteMany({ where: { id: { in: orderIds } } })
      const appointments = await tx.appointment.deleteMany({ where: { notes: SEED } })

      // Demo customers without a real order; everything of theirs cascades.
      const demo = await tx.customer.findMany({ where: { notes: SEED }, select: { id: true, _count: { select: { orders: true } } } })
      const removable = demo.filter((c) => c._count.orders === 0).map((c) => c.id)
      await tx.notification.deleteMany({ where: { customerId: { in: removable } } })
      const customers = await tx.customer.deleteMany({ where: { id: { in: removable } } })

      const reviews = await tx.review.deleteMany({ where: { isSample: true } })
      const gallery = await tx.galleryItem.deleteMany({ where: { isSample: true } })
      const blog = await tx.blogPost.deleteMany({ where: { isSample: true } })
      const faq = await tx.faqItem.deleteMany({ where: { isSample: true } })
      const coupons = await tx.coupon.deleteMany({ where: { isSample: true } })
      const styles = await tx.style.deleteMany({ where: { isSample: true } })
      const fabrics = await tx.fabric.deleteMany({ where: { isSample: true } })

      const removed: SampleCounts = {
        orders: orders.count,
        customers: customers.count,
        appointments: appointments.count,
        styles: styles.count,
        fabrics: fabrics.count,
        coupons: coupons.count,
        reviews: reviews.count,
        gallery: gallery.count,
        blog: blog.count,
        faq: faq.count,
      }
      const keptCustomers = demo.length - removable.length
      await tx.auditLog.create({ data: { staffId: staff.id, action: 'sample.remove', entity: 'Shop', entityId: 'sample-content', after: { ...removed, keptCustomers } } })
      return { ok: true as const, removed, keptCustomers }
    },
    { timeout: 60_000, maxWait: 15_000 },
  )
}
