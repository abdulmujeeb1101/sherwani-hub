// The tailor's job card: an A5 sheet that travels with the fabric. Its QR code opens the outfit's
// workshop page on a phone. Built from the tailor view, so it never shows contact details or money.
import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import QRCode from 'qrcode'
import { TailorItemDetails } from '@/components/admin/TailorItemDetails'
import { PrintButton } from '@/components/ui/PrintButton'
import { requireStaff } from '@/lib/auth/session'
import { db } from '@/lib/db'
import { tailorItemView } from '@/lib/data/production'
import { GARMENT_LABELS } from '@/lib/domain/types'
import { STAGE_NAMES } from '@/lib/stage-names'

export const metadata: Metadata = { title: 'Job card' }

const dayFmt = new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' })
const showDay = (d: string) => dayFmt.format(new Date(`${d}T00:00:00Z`))

export default async function JobCardPage({ params }: PageProps<'/admin/orders/[id]/job-card/[itemId]'>) {
  await requireStaff()
  const { id, itemId } = await params
  const belongs = await db.orderItem.findFirst({ where: { id: itemId, orderId: id, stage: { not: null } }, select: { id: true } })
  if (!belongs) notFound()
  const item = await tailorItemView(itemId)

  const link = `${process.env.APP_URL ?? 'http://localhost:3000'}/admin/production/item/${item.id}`
  const qr = await QRCode.toString(link, { type: 'svg', margin: 0, errorCorrectionLevel: 'M' })

  return (
    <>
      <style>{'@page { size: A5 portrait; margin: 8mm; }'}</style>
      <div className="mb-4 flex justify-end print:hidden">
        <PrintButton />
      </div>
      <article className="mx-auto w-full max-w-[148mm] rounded-lg border border-ink/20 bg-white p-6 text-ink print:max-w-none print:rounded-none print:border-0 print:p-0">
        <header className="flex items-start justify-between gap-4 border-b-2 border-ink pb-3">
          <div className="min-w-0">
            <p className="font-sans text-xs font-semibold uppercase tracking-wide text-ink/70">Job card · {item.orderNumber}</p>
            <h1 className="mt-1 text-2xl leading-tight">{item.title}</h1>
            <p className="mt-1 text-sm">
              {item.garmentType && GARMENT_LABELS[item.garmentType]}
              {(item.personName ?? item.customerFirstName) && ` · for ${item.personName ?? item.customerFirstName}`}
            </p>
            <p className="mt-1 text-sm font-semibold">
              {item.dueDate ? `Due ${showDay(item.dueDate)}` : 'No due date'}
              {item.trialDate && ` · trial ${showDay(item.trialDate)}`}
              {item.eventDate && ` · event ${showDay(item.eventDate)}`}
              {item.rush && ' · RUSH'}
            </p>
            <p className="mt-0.5 text-sm">Tailor: {item.tailorName ?? '________________'}</p>
          </div>
          <div className="flex shrink-0 flex-col items-center gap-1">
            <div className="h-24 w-24" role="img" aria-label="QR code to open this outfit in the workshop" dangerouslySetInnerHTML={{ __html: qr }} />
            <span className="text-[10px] text-ink/65">Scan to update</span>
          </div>
        </header>

        <div className="mt-4">
          <TailorItemDetails item={item} compact />
        </div>

        <footer className="mt-5 border-t border-ink/30 pt-3">
          <p className="font-sans text-xs font-semibold uppercase tracking-wide text-ink/70">Stages</p>
          <ul className="mt-2 grid grid-cols-3 gap-x-3 gap-y-2 text-xs">
            {(['FABRIC_READY', 'CUTTING', ...(item.hasEmbroidery ? (['EMBROIDERY'] as const) : []), 'STITCHING', 'TRIAL_READY', 'FINISHING', 'READY'] as const).map((s) => (
              <li key={s} className="flex items-center gap-1.5">
                <span aria-hidden className="inline-block h-3.5 w-3.5 border border-ink" />
                {STAGE_NAMES[s]}
              </li>
            ))}
          </ul>
        </footer>
      </article>
    </>
  )
}
