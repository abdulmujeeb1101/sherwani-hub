'use client'
// The walk-in order screen: the customer's phone and name, outfits designed in the studio with
// the measurements taken at the counter, the total and advance, and the payment received.
import { useEffect, useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { Plus, Trash2 } from 'lucide-react'
import { placeWalkInAction, previewWalkInAction, walkInStudio, type WalkInPreview, type WalkInStudio } from '@/actions/admin/walk-in'
import { Studio } from '@/components/studio/Studio'
import { Button } from '@/components/ui/Button'
import { Card, CardBody } from '@/components/ui/Card'
import { Checkbox } from '@/components/ui/Checkbox'
import { Input } from '@/components/ui/Input'
import { Select } from '@/components/ui/Select'
import { toast } from '@/components/ui/Toast'
import type { DesignConfig } from '@/lib/domain/types'
import { MEASUREMENT_GROUPS, MEASUREMENT_LABELS } from '@/lib/measure-guide'
import { formatINR } from '@/lib/money'

type Outfit = { design: DesignConfig; title: string; personName: string; measurements: Record<string, string> }

export type WalkInSettings = {
  appUrl: string
  shopName: string
  advancePercent: number
  rushPercent: number
  today: string
}

const METHODS = [
  { value: 'CASH', label: 'Cash' },
  { value: 'UPI_COUNTER', label: 'UPI at the shop' },
  { value: 'CARD_COUNTER', label: 'Card at the shop' },
]

function measurementsOf(o: Outfit) {
  const values: Record<string, number> = {}
  for (const [k, v] of Object.entries(o.measurements)) if (v.trim() !== '' && Number.isFinite(Number(v))) values[k] = Number(v)
  return Object.keys(values).length > 0 ? { values, source: 'SHOP_MEASURED' as const } : undefined
}

export function WalkInBuilder({ styles, settings }: { styles: { slug: string; name: string }[]; settings: WalkInSettings }) {
  const router = useRouter()
  const [phone, setPhone] = useState('')
  const [name, setName] = useState('')
  const [outfits, setOutfits] = useState<Outfit[]>([])
  const [styleSlug, setStyleSlug] = useState(styles[0]?.slug ?? '')
  const [studio, setStudio] = useState<WalkInStudio | null>(null)
  const [eventDate, setEventDate] = useState('')
  const [rush, setRush] = useState(false)
  const [preview, setPreview] = useState<WalkInPreview | null>(null)
  const [method, setMethod] = useState('CASH')
  const [rupees, setRupees] = useState('')
  const [opening, startOpening] = useTransition()
  const [placing, startPlacing] = useTransition()

  const draft = {
    items: outfits.map((o) => ({ design: o.design, personName: o.personName || undefined, measurements: measurementsOf(o) })),
    eventDate: eventDate || undefined,
    rush,
  }
  const draftKey = JSON.stringify(draft)

  // The total and advance follow every change (the server prices everything).
  useEffect(() => {
    if (outfits.length === 0) return
    let cancelled = false
    const timer = setTimeout(async () => {
      const next = await previewWalkInAction(JSON.parse(draftKey))
      if (cancelled) return
      setPreview(next)
      if (next.ok) setRupees((r) => (r === '' ? String(next.advanceDue / 100) : r))
    }, 300)
    return () => {
      cancelled = true
      clearTimeout(timer)
    }
  }, [draftKey, outfits.length])

  function openStudio() {
    startOpening(async () => {
      const s = await walkInStudio(styleSlug)
      if (!s) toast('That style could not be opened.', 'error')
      setStudio(s)
    })
  }

  function update(i: number, patch: Partial<Outfit>) {
    setOutfits((all) => all.map((o, n) => (n === i ? { ...o, ...patch } : o)))
  }

  function place() {
    const amount = Math.round(Number(rupees) * 100)
    if (!Number.isFinite(amount) || amount <= 0) return toast('Enter the amount received.', 'error')
    startPlacing(async () => {
      const r = await placeWalkInAction({ ...draft, phone, name, advance: { method: method as 'CASH', amount } })
      if (!r.ok) return void toast(r.error, 'error')
      toast(r.message)
      router.push(`/admin/orders/${r.orderId}`)
    })
  }

  if (studio) {
    return (
      <Studio
        catalog={studio.catalog}
        initialDesign={studio.design}
        initialQuote={studio.quote}
        styleName={studio.styleName}
        saved={null}
        signedIn
        profiles={[]}
        appUrl={settings.appUrl}
        shopName={settings.shopName}
        advancePercent={settings.advancePercent}
        rushPercent={settings.rushPercent}
        today={settings.today}
        edit={{
          heading: `Outfit ${outfits.length + 1} for this order`,
          currentTotal: 0,
          rush,
          saveLabel: 'Add to this order',
          allowUnchanged: true,
          onCancel: () => setStudio(null),
          onDone: () => setStudio(null),
          action: async (design) => {
            setOutfits((all) => [...all, { design, title: studio.styleName, personName: '', measurements: {} }])
            return { ok: 'Outfit added' }
          },
        }}
      />
    )
  }

  const ready = phone.trim() && name.trim() && outfits.length > 0 && preview?.ok
  return (
    <div className="flex flex-col gap-6">
      <Card>
        <CardBody className="grid gap-4 sm:grid-cols-2">
          <h2 className="col-span-full text-2xl">Customer</h2>
          <Input label="Phone" name="phone" type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} hint="An existing customer is found by phone." required />
          <Input label="Name" name="name" value={name} onChange={(e) => setName(e.target.value)} maxLength={80} required />
        </CardBody>
      </Card>

      <section aria-labelledby="outfits" className="flex flex-col gap-4">
        <h2 id="outfits" className="text-2xl">
          Outfits
        </h2>
        {outfits.map((o, i) => (
          <Card key={i}>
            <CardBody className="flex flex-col gap-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <p className="text-lg font-semibold">
                  {i + 1}. {o.title}
                </p>
                <Button variant="ghost" size="sm" onClick={() => setOutfits((all) => all.filter((_, n) => n !== i))}>
                  <Trash2 className="h-4 w-4" aria-hidden /> Remove
                </Button>
              </div>
              <Input label="Who it's for" name={`person-${i}`} value={o.personName} onChange={(e) => update(i, { personName: e.target.value })} maxLength={60} />
              <details>
                <summary className="cursor-pointer text-sm font-semibold text-emerald">Measurements taken at the shop (cm)</summary>
                <div className="mt-3 flex flex-col gap-3">
                  {MEASUREMENT_GROUPS.map((g) => (
                    <fieldset key={g.title} className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                      <legend className="col-span-full mb-1 text-sm font-semibold">{g.title}</legend>
                      {g.fields.map((f) => (
                        <Input
                          key={f}
                          label={MEASUREMENT_LABELS[f] + (f === 'weight_kg' ? ' (kg)' : '')}
                          name={`m-${i}-${f}`}
                          type="number"
                          inputMode="decimal"
                          step="0.1"
                          value={o.measurements[f] ?? ''}
                          onChange={(e) => update(i, { measurements: { ...o.measurements, [f]: e.target.value } })}
                        />
                      ))}
                    </fieldset>
                  ))}
                  <p className="text-xs text-ink/65">Entered numbers count as confirmed by the shop, so cutting can start. Leave empty to take them later.</p>
                </div>
              </details>
            </CardBody>
          </Card>
        ))}
        <div className="flex flex-wrap items-end gap-3">
          <Select
            label="Add an outfit, starting from"
            name="style"
            value={styleSlug}
            onChange={(e) => setStyleSlug(e.target.value)}
            options={styles.map((s) => ({ value: s.slug, label: s.name }))}
          />
          <Button variant="outline" onClick={openStudio} disabled={opening || !styleSlug}>
            <Plus className="h-4 w-4" aria-hidden /> {opening ? 'Opening…' : 'Design in the studio'}
          </Button>
        </div>
      </section>

      {outfits.length > 0 && (
        <Card>
          <CardBody className="flex flex-col gap-4">
            <h2 className="text-2xl">Total and payment</h2>
            <div className="grid gap-4 sm:grid-cols-2">
              <Input label="Event date (optional)" name="eventDate" type="date" min={settings.today} value={eventDate} onChange={(e) => setEventDate(e.target.value)} />
              <Checkbox name="rush" label={`Rush (+${settings.rushPercent}%)`} checked={rush} onChange={(e) => setRush(e.target.checked)} />
            </div>
            {preview && !preview.ok && (
              <p className="text-sm font-medium text-maroon" role="alert">
                {preview.error}
              </p>
            )}
            {preview?.ok && (
              <dl className="grid grid-cols-[1fr_auto] gap-y-1 text-sm sm:max-w-sm">
                <dt>Total (GST {formatINR(preview.taxTotal)} included)</dt>
                <dd className="text-right font-semibold">{formatINR(preview.total)}</dd>
                <dt>Advance needed</dt>
                <dd className="text-right font-semibold">{formatINR(preview.advanceDue)}</dd>
                {preview.deadline && (
                  <>
                    <dt>Ready by</dt>
                    <dd className={preview.tight ? 'text-right font-semibold text-maroon' : 'text-right'}>{preview.deadline}</dd>
                  </>
                )}
              </dl>
            )}
            <div className="grid gap-4 sm:grid-cols-2">
              <Select label="Paid by" name="method" value={method} onChange={(e) => setMethod(e.target.value)} options={METHODS} />
              <Input
                label="Amount received (₹)"
                name="rupees"
                type="number"
                inputMode="decimal"
                min={preview?.ok ? preview.advanceDue / 100 : 1}
                max={preview?.ok ? preview.total / 100 : undefined}
                step="0.01"
                value={rupees}
                onChange={(e) => setRupees(e.target.value)}
              />
            </div>
            <Button size="lg" onClick={place} disabled={!ready || placing}>
              {placing ? 'Placing…' : 'Place order and record payment'}
            </Button>
          </CardBody>
        </Card>
      )}
    </div>
  )
}
