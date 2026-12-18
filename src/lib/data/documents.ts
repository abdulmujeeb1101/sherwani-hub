// Receipts (one per payment) and GST tax invoices (one per order, when it is delivered), numbered
// per financial year: receipts "SHR/2026-27/0001", tax invoices "SH/2026-27/0001". What a document
// says is frozen when it is issued; its page only displays it.
import type { Invoice, InvoiceKind, Prisma } from '@/generated/prisma/client'
import { db } from '@/lib/db'
import { financialYear, formatInvoiceNumber } from '@/lib/domain/invoice-number'
import { FOREIGN_STATE_CODE, indianState } from '@/lib/places'
import { getSettings } from '@/lib/settings'

type Tx = Prisma.TransactionClient

/** The next number in a document series, taken atomically (safe with many servers). */
export async function nextInvoiceNumber(kind: InvoiceKind, date: Date, tx: Tx = db): Promise<{ number: string; financialYear: string }> {
  const fy = financialYear(date)
  const [row] = await tx.$queryRaw<{ seq: number }[]>`
    INSERT INTO "InvoiceCounter" ("financialYear", "kind", "next") VALUES (${fy}, ${kind}::"InvoiceKind", 2)
    ON CONFLICT ("financialYear", "kind") DO UPDATE SET "next" = "InvoiceCounter"."next" + 1
    RETURNING "next" - 1 AS seq`
  const { shop } = await getSettings()
  const prefix = kind === 'RECEIPT' ? `${shop.invoicePrefix}R` : shop.invoicePrefix
  return { number: formatInvoiceNumber(prefix, fy, Number(row!.seq)), financialYear: fy }
}

async function shopDetails() {
  const { shop } = await getSettings()
  return {
    name: shop.name,
    addressLines: shop.addressLines,
    phone: shop.phone,
    email: shop.email,
    gstin: shop.gstin,
    stateCode: shop.stateCode,
    state: indianState(shop.stateCode)?.name ?? shop.stateCode,
  }
}

export type ReceiptData = {
  shop: Awaited<ReturnType<typeof shopDetails>>
  customer: { name: string | null; phone: string }
  order: { number: string; total: number; paidSoFar: number; balance: number }
  payment: { amount: number; method: string; purpose: string; paidAt: string; reference: string | null }
}

/** The receipt for a paid payment, issued once (inside the payment's transaction). */
export async function issueReceipt(tx: Tx, paymentId: string): Promise<Invoice | null> {
  const existing = await tx.invoice.findFirst({ where: { paymentId, kind: 'RECEIPT' } })
  if (existing) return existing
  const payment = await tx.payment.findUniqueOrThrow({ where: { id: paymentId }, include: { order: { include: { customer: true } } } })
  if (!payment.order) return null
  const paidAt = payment.paidAt ?? new Date()
  const { number, financialYear: fy } = await nextInvoiceNumber('RECEIPT', paidAt, tx)
  const order = payment.order
  const data: ReceiptData = {
    shop: await shopDetails(),
    customer: { name: order.customer.name, phone: order.customer.phone },
    order: { number: order.number, total: order.total, paidSoFar: order.amountPaid, balance: Math.max(0, order.total - order.amountPaid) },
    payment: {
      amount: payment.amount,
      method: payment.method,
      purpose: payment.purpose,
      paidAt: paidAt.toISOString(),
      reference: payment.providerPaymentId,
    },
  }
  return tx.invoice.create({
    data: { kind: 'RECEIPT', number, financialYear: fy, orderId: order.id, paymentId, data: data as unknown as Prisma.InputJsonObject },
  })
}

export type TaxInvoiceLine = {
  label: string
  hsn: string
  taxClass: string
  rateBp: number
  taxable: number
  cgst: number
  sgst: number
  igst: number
  amount: number
}

export type TaxInvoiceData = {
  shop: Awaited<ReturnType<typeof shopDetails>>
  customer: { name: string | null; phone: string }
  billTo: Prisma.JsonValue
  placeOfSupply: string
  order: { number: string; date: string }
  lines: TaxInvoiceLine[]
  totals: { taxable: number; cgst: number; sgst: number; igst: number }
  total: number
}

/** The GST tax invoice for an order, issued once (when it is delivered). */
export async function issueTaxInvoice(orderId: string): Promise<Invoice> {
  return db.$transaction(async (tx) => {
    // One at a time per order, so it can't be issued twice.
    await tx.$queryRaw`SELECT "id" FROM "Order" WHERE "id" = ${orderId} FOR UPDATE`
    const existing = await tx.invoice.findFirst({ where: { orderId, kind: 'TAX_INVOICE' } })
    if (existing) return existing

    const order = await tx.order.findUniqueOrThrow({ where: { id: orderId }, include: { lines: true, customer: true } })
    const shop = await shopDetails()
    const supplyCode =
      order.fulfilment === 'COURIER_INTL' ? FOREIGN_STATE_CODE : (order.deliveryStateCode ?? shop.stateCode)
    const lines: TaxInvoiceLine[] = order.lines.map((l) => ({
      label: l.label,
      hsn: l.hsn,
      taxClass: l.taxClass,
      rateBp: l.rateBp,
      taxable: l.taxable,
      cgst: l.cgst,
      sgst: l.sgst,
      igst: l.igst,
      amount: l.amount,
    }))
    const sum = (pick: (l: TaxInvoiceLine) => number) => lines.reduce((s, l) => s + pick(l), 0)
    const data: TaxInvoiceData = {
      shop,
      customer: { name: order.customer.name, phone: order.customer.phone },
      billTo: order.address,
      placeOfSupply:
        supplyCode === FOREIGN_STATE_CODE
          ? `Outside India (${FOREIGN_STATE_CODE})`
          : `${indianState(supplyCode)?.name ?? supplyCode} (${supplyCode})`,
      order: { number: order.number, date: order.createdAt.toISOString() },
      lines,
      totals: { taxable: sum((l) => l.taxable), cgst: sum((l) => l.cgst), sgst: sum((l) => l.sgst), igst: sum((l) => l.igst) },
      total: order.total,
    }
    const { number, financialYear: fy } = await nextInvoiceNumber('TAX_INVOICE', new Date(), tx)
    return tx.invoice.create({
      data: { kind: 'TAX_INVOICE', number, financialYear: fy, orderId, data: data as unknown as Prisma.InputJsonObject },
    })
  })
}

/** A document, if the viewer may see it: the order's own customer, or any staff member. */
export async function getDocument(id: string, viewer: { customerId?: string | null; staff?: boolean }) {
  const doc = await db.invoice.findUnique({ where: { id }, include: { order: { select: { customerId: true, number: true } } } })
  if (!doc) return null
  if (viewer.staff || (viewer.customerId && doc.order?.customerId === viewer.customerId)) return doc
  return null
}
