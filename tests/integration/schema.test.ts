import { randomBytes } from 'node:crypto'
import { afterAll, describe, expect, it } from 'vitest'
import { db } from '@/lib/db'

afterAll(async () => {
  await db.$disconnect()
})

/** A fresh Indian mobile number per call, so tests never collide inside one test run. */
function uniquePhone(): string {
  return `+919${randomBytes(4).readUInt32BE(0).toString().padStart(9, '0').slice(0, 9)}`
}

function uniqueCode(prefix: string): string {
  return `${prefix}-${randomBytes(6).toString('hex')}`
}

describe('data model', () => {
  it('customer phone is unique', async () => {
    const phone = uniquePhone()
    await db.customer.create({ data: { phone, referralCode: uniqueCode('REF') } })

    await expect(
      db.customer.create({ data: { phone, referralCode: uniqueCode('REF') } }),
    ).rejects.toMatchObject({ code: 'P2002' })
  })

  it('order with item and lines round-trips', async () => {
    const customer = await db.customer.create({
      data: { phone: uniquePhone(), referralCode: uniqueCode('REF') },
    })

    const order = await db.order.create({
      data: {
        number: uniqueCode('SH-TEST'),
        customerId: customer.id,
        fulfilment: 'PICKUP',
        subtotal: 2857500,
        taxTotal: 136072,
        total: 2857500,
        advanceDue: 1428800,
        advancePercent: 50,
        items: {
          create: {
            kind: 'DESIGN',
            garmentType: 'SHERWANI',
            title: 'Emerald zardosi sherwani',
            measurementStatus: 'PENDING',
            priceBreakdown: { stitching: 1400000, fabric: 927500 },
            lineTotal: 2857500,
            stage: 'NEW',
            hasEmbroidery: true,
          },
        },
      },
      include: { items: true },
    })
    const item = order.items[0]!
    await db.orderLine.createMany({
      data: [
        {
          orderId: order.id, orderItemId: item.id, kind: 'OUTFIT', label: 'Sherwani',
          taxClass: 'APPAREL', hsn: '6203', amount: 2777500, taxable: 2353814, rateBp: 1800,
          cgst: 211843, sgst: 211843, igst: 0,
        },
        {
          orderId: order.id, orderItemId: item.id, kind: 'ADDON', label: 'Mojari',
          taxClass: 'FOOTWEAR', hsn: '6403', amount: 80000, taxable: 76190, rateBp: 500,
          cgst: 1905, sgst: 1905, igst: 0,
        },
      ],
    })

    const loaded = await db.order.findUniqueOrThrow({
      where: { id: order.id },
      include: { items: { include: { lines: true } }, lines: true, customer: true },
    })

    expect(loaded.customer.phone).toBe(customer.phone)
    expect(loaded.items).toHaveLength(1)
    expect(loaded.items[0]!.lines).toHaveLength(2)
    expect(loaded.lines).toHaveLength(2)
    expect(loaded.advanceDue).toBe(1428800)
    expect(loaded.status).toBe('PENDING_PAYMENT')
    expect(loaded.items[0]!.version).toBe(1)
  })

  it('payment provider ids are unique', async () => {
    const providerPaymentId = uniqueCode('pay')
    await db.payment.create({
      data: { purpose: 'ADVANCE', method: 'TEST', amount: 100000, providerPaymentId },
    })

    await expect(
      db.payment.create({
        data: { purpose: 'ADVANCE', method: 'TEST', amount: 100000, providerPaymentId },
      }),
    ).rejects.toMatchObject({ code: 'P2002' })
  })
})
