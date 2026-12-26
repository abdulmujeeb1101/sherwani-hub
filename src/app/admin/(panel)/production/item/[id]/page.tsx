// The workshop's phone page for one outfit (the job card's QR code opens it): what to make, big
// buttons to move it on, and stage photos. No customer contact details or money, for any role.
import type { Metadata } from 'next'
import Image from 'next/image'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { ArrowLeft } from 'lucide-react'
import { StageMover } from '@/components/admin/StageMover'
import { TailorItemDetails } from '@/components/admin/TailorItemDetails'
import { Badge } from '@/components/ui/Badge'
import { Card, CardBody } from '@/components/ui/Card'
import { requireStaff } from '@/lib/auth/session'
import { OrderActionError, tailorItemView } from '@/lib/data/production'
import { GARMENT_LABELS } from '@/lib/domain/types'
import { STAGE_NAMES } from '@/lib/stage-names'

export const metadata: Metadata = { title: 'Outfit' }

const dayFmt = new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' })
const showDay = (d: string) => dayFmt.format(new Date(`${d}T00:00:00Z`))
const timeFmt = new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Kolkata' })

async function load(id: string) {
  try {
    return await tailorItemView(id)
  } catch (e) {
    if (e instanceof OrderActionError && e.code === 'NOT_FOUND') notFound()
    throw e
  }
}

export default async function ProductionItemPage({ params }: PageProps<'/admin/production/item/[id]'>) {
  await requireStaff()
  const { id } = await params
  const item = await load(id)
  if (!item.stage) notFound()

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-6">
      <Link href="/admin/production" className="inline-flex items-center gap-1 text-sm font-semibold text-emerald hover:underline">
        <ArrowLeft className="h-4 w-4" aria-hidden /> Production board
      </Link>

      <div>
        <div className="flex flex-wrap items-center gap-2">
          <Badge tone="emerald">{STAGE_NAMES[item.stage]}</Badge>
          {item.rush && <Badge tone="maroon">Rush</Badge>}
          {item.hasEmbroidery && <Badge tone="gold">Embroidery</Badge>}
        </div>
        <h1 className="mt-2 text-4xl">{item.title}</h1>
        <p className="mt-1 text-ink/75">
          {item.orderNumber}
          {item.garmentType && ` · ${GARMENT_LABELS[item.garmentType]}`}
          {(item.personName ?? item.customerFirstName) && ` · for ${item.personName ?? item.customerFirstName}`}
        </p>
        <p className="mt-1 text-ink/75">
          {[
            item.dueDate && `Due ${showDay(item.dueDate)}`,
            item.trialDate && `trial ${showDay(item.trialDate)}`,
            item.eventDate && `event ${showDay(item.eventDate)}`,
            item.tailorName && `with ${item.tailorName}`,
          ]
            .filter(Boolean)
            .join(' · ')}
        </p>
      </div>

      <Card>
        <CardBody>
          {/* Handing over is done from the order page, so the tax invoice is issued with it. */}
          <StageMover itemId={item.id} version={item.version} next={item.nextStages.filter((s) => s !== 'DELIVERED')} />
          {item.stage === 'READY' && <p className="text-sm text-ink/70">Ready. The front desk hands it over from the order page.</p>}
        </CardBody>
      </Card>

      <Card>
        <CardBody>
          <TailorItemDetails item={item} />
        </CardBody>
      </Card>

      {item.referencePhotos.length > 0 && (
        <section>
          <h2 className="text-2xl">Reference photos</h2>
          <ul className="mt-3 grid grid-cols-3 gap-2 sm:grid-cols-4">
            {item.referencePhotos.map((url) => (
              <li key={url} className="relative aspect-[3/4] overflow-hidden rounded-lg border border-ink/10 bg-white">
                <a href={url} target="_blank" rel="noreferrer">
                  <Image src={url} alt="Customer's reference photo" fill unoptimized className="object-cover" />
                </a>
              </li>
            ))}
          </ul>
        </section>
      )}

      {item.stageMedia.length > 0 && (
        <section>
          <h2 className="text-2xl">Stage photos and clips</h2>
          <ul className="mt-3 grid grid-cols-3 gap-2 sm:grid-cols-4">
            {item.stageMedia.map((p) => (
              <li key={p.url} className="relative aspect-[3/4] overflow-hidden rounded-lg border border-ink/10 bg-white">
                {p.kind === 'video' ? (
                  <video src={p.url} controls playsInline preload="metadata" aria-label={`Clip at ${STAGE_NAMES[p.stage]}`} className="h-full w-full bg-ink object-cover" />
                ) : (
                  <a href={p.url} target="_blank" rel="noreferrer">
                    <Image src={p.url} alt={`Photo at ${STAGE_NAMES[p.stage]}`} fill unoptimized className="object-cover" />
                  </a>
                )}
                <span className="pointer-events-none absolute inset-x-0 top-0 bg-ink/60 px-1.5 py-0.5 text-[11px] text-ivory">{STAGE_NAMES[p.stage]}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section>
        <h2 className="text-2xl">History</h2>
        <ol className="mt-3 flex flex-col gap-2 text-sm">
          {item.history
            .slice()
            .reverse()
            .map((h, n) => (
              <li key={n} className="rounded-md border border-ink/10 bg-white px-3 py-2">
                <span className="font-semibold">{STAGE_NAMES[h.to]}</span>
                <span className="text-ink/65">
                  {' '}
                  · {timeFmt.format(new Date(h.at))}
                  {h.by && ` · ${h.by}`}
                </span>
                {h.note && <p className="mt-0.5 text-ink/80">{h.note}</p>}
              </li>
            ))}
        </ol>
      </section>
    </div>
  )
}
