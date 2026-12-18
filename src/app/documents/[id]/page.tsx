// A receipt or GST tax invoice as a printable page ("Save as PDF" from the print dialog). Only the
// order's customer and front-desk staff (owner, sales) can open it; tailors never see payments.
import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { PrintButton } from '@/components/ui/PrintButton'
import { getCustomer, getStaff } from '@/lib/auth/session'
import { getDocument, type ReceiptData, type TaxInvoiceData } from '@/lib/data/documents'
import { formatINR } from '@/lib/money'

export const metadata: Metadata = { title: 'Document', robots: { index: false, follow: false } }

const METHOD_LABELS: Record<string, string> = {
  RAZORPAY: 'Online (Razorpay)',
  TEST: 'Test payment',
  CASH: 'Cash',
  UPI_COUNTER: 'UPI at the shop',
  CARD_COUNTER: 'Card at the shop',
  GIFT_CARD: 'Gift card',
  STORE_CREDIT: 'Store credit',
}
const PURPOSE_LABELS: Record<string, string> = { ADVANCE: 'Advance', BALANCE: 'Balance', FULL: 'Full payment', ALTERATION: 'Alteration' }

const dateFmt = new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Asia/Kolkata' })
const percent = (bp: number) => `${bp / 100}%`

export default async function DocumentPage({ params }: PageProps<'/documents/[id]'>) {
  const { id } = await params
  const [customer, staff] = await Promise.all([getCustomer(), getStaff()])
  const doc = await getDocument(id, { customerId: customer?.id, staff: Boolean(staff && staff.role !== 'TAILOR') })
  if (!doc) notFound()

  return (
    <main className="mx-auto max-w-3xl bg-white px-6 py-10 text-ink print:max-w-none print:p-0">
      <div className="mb-6 flex justify-end print:hidden">
        <PrintButton />
      </div>
      {doc.kind === 'RECEIPT' ? (
        <Receipt number={doc.number} data={doc.data as unknown as ReceiptData} />
      ) : (
        <TaxInvoice number={doc.number} issuedAt={doc.issuedAt} data={doc.data as unknown as TaxInvoiceData} />
      )}
    </main>
  )
}

function ShopHeader({ shop, title, number, date }: { shop: ReceiptData['shop']; title: string; number: string; date: string }) {
  return (
    <header className="flex flex-wrap items-start justify-between gap-6 border-b-2 border-gold pb-5">
      <div>
        <p className="font-display text-3xl text-emerald-deep">{shop.name}</p>
        <p className="mt-1 text-sm text-ink/75">{shop.addressLines.join(', ')}</p>
        <p className="text-sm text-ink/75">
          {shop.phone} · {shop.email}
        </p>
        {shop.gstin && <p className="mt-1 text-sm font-semibold">GSTIN {shop.gstin}</p>}
      </div>
      <div className="text-right">
        <h1 className="text-3xl">{title}</h1>
        <p className="mt-1 text-sm font-semibold">{number}</p>
        <p className="text-sm text-ink/75">{date}</p>
      </div>
    </header>
  )
}

function Receipt({ number, data }: { number: string; data: ReceiptData }) {
  return (
    <article>
      <ShopHeader shop={data.shop} title="Receipt" number={number} date={dateFmt.format(new Date(data.payment.paidAt))} />
      <dl className="mt-6 grid grid-cols-[auto_1fr] gap-x-8 gap-y-2 text-sm">
        <dt className="text-ink/65">Received from</dt>
        <dd>
          {data.customer.name ?? 'Customer'} · {data.customer.phone}
        </dd>
        <dt className="text-ink/65">For order</dt>
        <dd>{data.order.number}</dd>
        <dt className="text-ink/65">Payment</dt>
        <dd>
          {PURPOSE_LABELS[data.payment.purpose] ?? data.payment.purpose} · {METHOD_LABELS[data.payment.method] ?? data.payment.method}
          {data.payment.reference && <span className="text-ink/60"> · ref {data.payment.reference}</span>}
        </dd>
      </dl>
      <p className="mt-8 flex items-baseline justify-between border-y border-ink/15 py-4">
        <span className="font-semibold">Amount received</span>
        <span className="text-2xl font-semibold">{formatINR(data.payment.amount)}</span>
      </p>
      <dl className="mt-4 ml-auto grid max-w-xs grid-cols-[1fr_auto] gap-x-6 gap-y-1 text-sm">
        <dt className="text-ink/65">Order total</dt>
        <dd className="text-right">{formatINR(data.order.total)}</dd>
        <dt className="text-ink/65">Paid so far</dt>
        <dd className="text-right">{formatINR(data.order.paidSoFar)}</dd>
        <dt className="font-semibold">Balance</dt>
        <dd className="text-right font-semibold">{formatINR(data.order.balance)}</dd>
      </dl>
      <p className="mt-10 text-xs text-ink/60">
        A receipt for a payment towards your order. The GST tax invoice is issued when your order is delivered.
      </p>
    </article>
  )
}

function TaxInvoice({ number, issuedAt, data }: { number: string; issuedAt: Date; data: TaxInvoiceData }) {
  const billTo = (data.billTo ?? null) as null | { name?: string; line1?: string; line2?: string | null; city?: string; state?: string; postalCode?: string; country?: string }
  return (
    <article>
      <ShopHeader shop={data.shop} title="Tax invoice" number={number} date={dateFmt.format(issuedAt)} />
      <div className="mt-6 grid gap-6 text-sm sm:grid-cols-2">
        <div>
          <p className="font-label-caps text-xs text-emerald">Bill to</p>
          <p className="mt-1">{data.customer.name ?? 'Customer'}</p>
          <p className="text-ink/75">{data.customer.phone}</p>
          {billTo && (
            <p className="text-ink/75">
              {[billTo.line1, billTo.line2, billTo.city, billTo.state, billTo.postalCode].filter(Boolean).join(', ')}
            </p>
          )}
        </div>
        <div className="sm:text-right">
          <p>
            <span className="text-ink/65">Order</span> {data.order.number}
          </p>
          <p>
            <span className="text-ink/65">Place of supply</span> {data.placeOfSupply}
          </p>
        </div>
      </div>
      <div className="mt-6 overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-ink/20 text-xs uppercase tracking-wide text-ink/60">
            <tr>
              <th className="py-2 pr-2">Item</th>
              <th className="py-2 pr-2">HSN/SAC</th>
              <th className="py-2 pr-2 text-right">Taxable</th>
              <th className="py-2 pr-2 text-right">Rate</th>
              <th className="py-2 pr-2 text-right">CGST</th>
              <th className="py-2 pr-2 text-right">SGST</th>
              <th className="py-2 pr-2 text-right">IGST</th>
              <th className="py-2 text-right">Amount</th>
            </tr>
          </thead>
          <tbody>
            {data.lines.map((l, i) => (
              <tr key={`${l.label}-${i}`} className="border-b border-ink/10">
                <td className="py-2 pr-2">{l.label}</td>
                <td className="py-2 pr-2">{l.hsn}</td>
                <td className="py-2 pr-2 text-right">{formatINR(l.taxable)}</td>
                <td className="py-2 pr-2 text-right">{percent(l.rateBp)}</td>
                <td className="py-2 pr-2 text-right">{formatINR(l.cgst)}</td>
                <td className="py-2 pr-2 text-right">{formatINR(l.sgst)}</td>
                <td className="py-2 pr-2 text-right">{formatINR(l.igst)}</td>
                <td className="py-2 text-right">{formatINR(l.amount)}</td>
              </tr>
            ))}
          </tbody>
          <tfoot className="font-semibold">
            <tr>
              <td className="py-3" colSpan={2}>
                Total
              </td>
              <td className="py-3 pr-2 text-right">{formatINR(data.totals.taxable)}</td>
              <td />
              <td className="py-3 pr-2 text-right">{formatINR(data.totals.cgst)}</td>
              <td className="py-3 pr-2 text-right">{formatINR(data.totals.sgst)}</td>
              <td className="py-3 pr-2 text-right">{formatINR(data.totals.igst)}</td>
              <td className="py-3 text-right">{formatINR(data.total)}</td>
            </tr>
          </tfoot>
        </table>
      </div>
      <p className="mt-10 text-xs text-ink/60">Prices include GST. Tax is not payable on reverse charge.</p>
    </article>
  )
}
