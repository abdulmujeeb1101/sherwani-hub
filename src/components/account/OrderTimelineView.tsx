// An order's progress as the customer sees it: each outfit's stages so far, with stage photos and clips.
// Used on the account order page and the guest tracking page (so it has no server-only code).
import Image from 'next/image'
import { Check, Truck } from 'lucide-react'
import { Badge } from '@/components/ui/Badge'
import type { OrderTimeline } from '@/lib/data/tracking'

const dayFmt = new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' })
const timeFmt = new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Kolkata' })
const showDay = (d: string) => dayFmt.format(new Date(`${d}T00:00:00Z`))

export function OrderTimelineView({ timeline }: { timeline: OrderTimeline }) {
  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap gap-x-6 gap-y-1 text-sm text-ink/75">
        <span>Placed {timeFmt.format(new Date(timeline.placedAt))}</span>
        {timeline.eventDate && <span>Event {showDay(timeline.eventDate)}</span>}
      </div>
      {timeline.courier && (
        <p className="flex flex-wrap items-center gap-2 rounded-lg border border-emerald/25 bg-emerald/5 px-4 py-3 text-sm">
          <Truck className="h-4 w-4 text-emerald" aria-hidden />
          Sent with {timeline.courier.name}, tracking number {timeline.courier.trackingNumber}
          {timeline.courier.url && (
            <a href={timeline.courier.url} target="_blank" rel="noreferrer" className="font-semibold text-emerald underline">
              Track the parcel
            </a>
          )}
        </p>
      )}
      {timeline.items.map((item) => (
        <section key={item.id} aria-label={item.title} className="rounded-xl border border-ink/10 bg-white p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-xl">
              {item.title}
              {item.personName && <span className="text-base font-normal text-ink/70"> · for {item.personName}</span>}
            </h3>
            {item.stageLabel && <Badge tone={item.stage === 'DELIVERED' || item.stage === 'READY' ? 'emerald' : 'gold'}>{item.stageLabel}</Badge>}
          </div>
          {(item.trialDate || item.dueDate) && (
            <p className="mt-1 text-sm text-ink/70">
              {item.trialDate && <>Trial {showDay(item.trialDate)}. </>}
              {item.dueDate && item.stage !== 'DELIVERED' && <>Expected ready by {showDay(item.dueDate)}.</>}
            </p>
          )}
          {item.events.length > 0 && (
            <ol className="mt-4 flex flex-col gap-4 border-l-2 border-gold/50 pl-5">
              {item.events.map((e, n) => (
                <li key={n} className="relative">
                  <span className="absolute top-0.5 -left-[1.95rem] grid h-5 w-5 place-items-center rounded-full bg-emerald text-ivory">
                    <Check className="h-3 w-3" aria-hidden />
                  </span>
                  <p className="font-semibold">{e.label}</p>
                  <p className="text-xs text-ink/65">{timeFmt.format(new Date(e.at))}</p>
                  {e.media.length > 0 && (
                    <ul className="mt-2 flex flex-wrap gap-2">
                      {e.media.map((m) =>
                        m.kind === 'video' ? (
                          <li key={m.url} className="h-28 w-44 overflow-hidden rounded-md border border-ink/10 bg-ink">
                            <video src={m.url} controls playsInline preload="metadata" aria-label={`Video: ${e.label}`} className="h-full w-full object-cover" />
                          </li>
                        ) : (
                          <li key={m.url} className="relative h-28 w-20 overflow-hidden rounded-md border border-ink/10">
                            <a href={m.url} target="_blank" rel="noreferrer">
                              <Image src={m.url} alt={`Photo: ${e.label}`} fill unoptimized className="object-cover" />
                            </a>
                          </li>
                        ),
                      )}
                    </ul>
                  )}
                </li>
              ))}
            </ol>
          )}
        </section>
      ))}
    </div>
  )
}
