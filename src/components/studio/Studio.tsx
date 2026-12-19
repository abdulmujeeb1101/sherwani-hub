'use client'
// The design studio (design §5.2): step by step, with a live drawing, a live server price, a
// deadline check, Save / Share, and Add to cart.
import { useEffect, useMemo, useState } from 'react'
import Image from 'next/image'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { Check, ChevronLeft, ChevronRight, Copy, ImagePlus, MessageCircle, Save, ShoppingBag, X } from 'lucide-react'
import { addDesignToCart, quoteStudioDesign, saveDesign, type StudioQuote } from '@/actions/studio'
import { GarmentSvg } from '@/components/garment/GarmentSvg'
import { specFromDesign } from '@/components/garment/spec'
import { Button, LinkButton } from '@/components/ui/Button'
import { Dialog } from '@/components/ui/Dialog'
import { FileInput } from '@/components/ui/FileInput'
import { Input } from '@/components/ui/Input'
import { Select } from '@/components/ui/Select'
import { toast } from '@/components/ui/Toast'
import { ArchFrame } from '@/components/ui/motifs'
import { cn } from '@/lib/cn'
import type { Courier, StudioCatalog } from '@/lib/data/studio'
import { GARMENT_LABELS, type DesignConfig } from '@/lib/domain/types'
import { formatINR } from '@/lib/money'
import { DeadlineBadge } from './DeadlineBadge'
import { PriceSummary } from './PriceSummary'
import { STEP_NAMES, StepPicker, type StudioStep } from './StepPicker'

const MAX_PHOTOS = 5

type QuoteInputs = { design: DesignConfig; eventDate: string; courier: Courier; rush: boolean }
const keyOf = (i: QuoteInputs) => JSON.stringify(i)

export type StudioProps = {
  catalog: StudioCatalog
  initialDesign: DesignConfig
  initialQuote: StudioQuote
  styleName: string
  /** The saved design this studio was opened from, and whether this visitor owns it. */
  saved: { token: string; title: string; isOwner: boolean } | null
  signedIn: boolean
  /** The signed-in customer's measurement profiles, for "whose measurements" at add to cart. */
  profiles: { id: string; name: string }[]
  appUrl: string
  shopName: string
  advancePercent: number
  rushPercent: number
  /** Today, India time. */
  today: string
  /**
   * Edit mode: changing an outfit already ordered. Save / Share, Add to cart and the deadline check
   * give way to one "Save changes" button that calls `action`.
   */
  edit?: {
    action: (design: DesignConfig) => Promise<{ ok?: string; error?: string }>
    /** The outfit's price now, to show the difference. */
    currentTotal: number
    /** The order's rush choice, kept for the price. */
    rush: boolean
    /** Where to go after saving or cancelling; or handle it in place with onDone / onCancel. */
    doneHref?: string
    onDone?: () => void
    onCancel?: () => void
    heading: string
    /** The button's words, e.g. "Add to this order". Default "Save changes". */
    saveLabel?: string
    /** Allow saving a design that hasn't been changed (a new outfit taken as it is). */
    allowUnchanged?: boolean
  }
}

export function Studio(props: StudioProps) {
  const { catalog, styleName, signedIn, advancePercent, rushPercent } = props
  const garment = GARMENT_LABELS[props.initialDesign.garmentType]
  const router = useRouter()

  const [design, setDesign] = useState<DesignConfig>(props.initialDesign)
  const [stepIndex, setStepIndex] = useState(0)
  const [eventDate, setEventDate] = useState('')
  const [courier, setCourier] = useState<Courier>('NONE')
  const [rush, setRush] = useState(props.edit?.rush ?? false)
  const [quoted, setQuoted] = useState({
    key: keyOf({ design: props.initialDesign, eventDate: '', courier: 'NONE', rush: props.edit?.rush ?? false }),
    quote: props.initialQuote,
  })

  const inputsKey = keyOf({ design, eventDate, courier, rush })
  const stale = quoted.key !== inputsKey
  const quote = quoted.quote
  const errors = quote.ok ? {} : quote.errors

  // Every change asks the server for the price, 250 ms after the last one.
  useEffect(() => {
    if (!stale) return
    let cancelled = false
    const timer = setTimeout(async () => {
      try {
        const next = await quoteStudioDesign(design, { eventDate: eventDate || undefined, courier, rush })
        if (!cancelled) setQuoted({ key: inputsKey, quote: next })
      } catch {
        if (!cancelled) toast('Could not update the price. Please check your connection.', 'error')
      }
    }, 250)
    return () => {
      cancelled = true
      clearTimeout(timer)
    }
  }, [stale, inputsKey, design, eventDate, courier, rush])

  const steps: StudioStep[] = useMemo(() => {
    const fromGroups = [...new Set(catalog.groups.map((g) => g.step))].filter((n) => n > 1 && n < 10).sort((a, b) => a - b)
    return [1, ...fromGroups, 10].map((n) => ({
      n,
      name: STEP_NAMES[n] ?? `Step ${n}`,
      groups: catalog.groups.filter((g) => g.step === n),
    }))
  }, [catalog])
  const step = steps[stepIndex] ?? steps[0]!

  const stepOfError = (key: string): number | undefined => {
    if (key === 'fabric') return 1
    if (key === 'notes' || key === 'referenceFileIds') return 10
    const code = key === 'addOns' ? 'addons' : key
    return catalog.groups.find((g) => g.code === code)?.step
  }
  const stepsWithErrors = new Set(Object.keys(errors).map(stepOfError).filter((n): n is number => n !== undefined))

  const renderValues = useMemo(
    () => catalog.groups.flatMap((g) => g.values.map((v) => ({ groupCode: g.code, code: v.code, renderKey: v.renderKey }))),
    [catalog],
  )
  const fabricChoice = design.fabric
  const fabric = fabricChoice.kind === 'SHOP' ? catalog.fabrics.find((f) => f.id === fabricChoice.fabricId) : undefined
  const spec = useMemo(
    () => specFromDesign(design, { fabric: fabric ? { colourHex: fabric.colourHex, texture: fabric.texture } : null, values: renderValues }),
    [design, fabric, renderValues],
  )

  // ---- Save and share -------------------------------------------------------------------------
  const [shareOpen, setShareOpen] = useState(false)
  const [title, setTitle] = useState(props.saved?.title ?? `My ${styleName}`)
  const [lastSave, setLastSave] = useState<{ token: string; key: string } | null>(
    props.saved?.isOwner ? { token: props.saved.token, key: JSON.stringify([props.initialDesign, props.saved.title]) } : null,
  )
  const [saving, setSaving] = useState(false)
  const [copied, setCopied] = useState(false)
  const saveKey = JSON.stringify([design, title])
  const savedNow = lastSave?.key === saveKey ? lastSave.token : null
  const shareUrl = savedNow ? `${props.appUrl}/design/s/${savedNow}` : null

  async function save(): Promise<string | null> {
    if (savedNow) return savedNow
    setSaving(true)
    try {
      const result = await saveDesign(design, title, lastSave?.token ?? props.saved?.token)
      if (!result.ok) {
        toast(result.error, 'error')
        return null
      }
      setLastSave({ token: result.shareToken, key: saveKey })
      window.history.replaceState(null, '', `/design?saved=${result.shareToken}`)
      toast(signedIn ? 'Saved to your account' : 'Saved. Sign in to keep your designs in your account.')
      return result.shareToken
    } catch {
      toast('Could not save. Please check your connection.', 'error')
      return null
    } finally {
      setSaving(false)
    }
  }

  async function copyLink() {
    if (!shareUrl) return
    try {
      await navigator.clipboard.writeText(shareUrl)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      toast('Could not copy. Select the link and copy it instead.', 'info')
    }
  }

  // ---- Add to cart ----------------------------------------------------------------------------
  const [cartOpen, setCartOpen] = useState(false)
  const [personName, setPersonName] = useState('')
  const [profileId, setProfileId] = useState('')
  const [adding, setAdding] = useState(false)
  const [added, setAdded] = useState(false)

  function pickProfile(id: string) {
    setProfileId(id)
    const profile = props.profiles.find((p) => p.id === id)
    if (profile && !personName.trim()) setPersonName(profile.name)
  }

  async function addToCart() {
    setAdding(true)
    try {
      const result = await addDesignToCart(design, personName.trim(), profileId || undefined)
      if (result.ok) setAdded(true)
      else toast(result.error, 'error')
    } catch {
      toast('Could not add to the cart. Please check your connection.', 'error')
    } finally {
      setAdding(false)
    }
  }

  // ---- Edit mode: save changes to an ordered outfit -------------------------------------------
  const [savingChange, setSavingChange] = useState(false)
  const unchanged = !props.edit?.allowUnchanged && JSON.stringify(design) === JSON.stringify(props.initialDesign)
  async function saveChange() {
    if (!props.edit) return
    setSavingChange(true)
    try {
      const result = await props.edit.action(design)
      if (result.error) toast(result.error, 'error')
      else {
        toast(result.ok ?? 'Saved')
        if (props.edit.onDone) props.edit.onDone()
        else if (props.edit.doneHref) {
          router.push(props.edit.doneHref)
          router.refresh()
        }
      }
    } catch {
      toast('Could not save. Please check your connection.', 'error')
    } finally {
      setSavingChange(false)
    }
  }
  const priceChange = props.edit && quote.ok ? quote.price.total - props.edit.currentTotal : 0

  // ---- Reference photos -----------------------------------------------------------------------
  const photoIds = design.referenceFileIds ?? []
  const [uploading, setUploading] = useState(false)

  async function uploadPhotos(files: File[]) {
    setUploading(true)
    try {
      for (const file of files.slice(0, MAX_PHOTOS - photoIds.length)) {
        const body = new FormData()
        body.append('file', file)
        const res = await fetch('/api/upload', { method: 'POST', body })
        const json = (await res.json().catch(() => ({}))) as { id?: string; error?: string }
        if (!res.ok || !json.id) {
          toast(json.error ?? 'Could not upload that photo.', 'error')
          continue
        }
        const id = json.id
        setDesign((d) => ({ ...d, referenceFileIds: [...(d.referenceFileIds ?? []), id].slice(0, MAX_PHOTOS) }))
      }
    } finally {
      setUploading(false)
    }
  }

  async function signInForPhotos() {
    const token = await save()
    if (token) router.push(`/login?next=${encodeURIComponent(`/design?saved=${token}`)}`)
  }

  const photos = (
    <div>
      <p className="font-label-caps text-xs text-emerald">Reference photos</p>
      <p className="mt-1 text-sm text-ink/75">Up to {MAX_PHOTOS} photos of designs you like. Only you and the shop can see them.</p>
      {signedIn ? (
        <>
          {photoIds.length > 0 && (
            <ul className="mt-3 flex flex-wrap gap-3">
              {photoIds.map((id) => (
                <li key={id} className="relative h-24 w-20 overflow-hidden rounded-md border border-ink/15">
                  <Image src={`/api/files/${id}`} alt="Your reference photo" fill unoptimized className="object-cover" />
                  <button
                    type="button"
                    onClick={() => setDesign((d) => ({ ...d, referenceFileIds: photoIds.filter((p) => p !== id) }))}
                    className="absolute right-1 top-1 rounded-full bg-ink/70 p-1 text-ivory hover:bg-ink"
                    aria-label="Remove this photo"
                  >
                    <X className="h-3 w-3" aria-hidden />
                  </button>
                </li>
              ))}
            </ul>
          )}
          {photoIds.length < MAX_PHOTOS && (
            <div className="mt-3">
              <FileInput name="photos" label={uploading ? 'Uploading…' : 'Add photos'} hint="JPEG, PNG or WebP, up to 10 MB each." multiple onFiles={uploadPhotos} />
            </div>
          )}
        </>
      ) : (
        <Button variant="outline" className="mt-3" onClick={signInForPhotos} disabled={saving}>
          <ImagePlus className="h-4 w-4" aria-hidden /> Sign in to add photos
        </Button>
      )}
      {errors.referenceFileIds && (
        <p className="mt-2 text-sm font-medium text-maroon" role="alert">
          {errors.referenceFileIds}
        </p>
      )}
    </div>
  )

  const canOrder = quote.ok && !stale
  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-2">
        <div>
          <p className="font-label-caps text-xs text-emerald">Design studio · {styleName}</p>
          <h1 className="mt-1 text-4xl sm:text-5xl">{props.edit ? props.edit.heading : `Design your ${garment.toLowerCase()}`}</h1>
        </div>
        <p className="text-sm text-ink/75">
          Step {stepIndex + 1} of {steps.length} · <span className="font-semibold text-ink">{step.name}</span>
        </p>
      </div>

      {errors.style && (
        <p className="mt-4 rounded-md bg-maroon/10 px-4 py-3 text-sm text-maroon" role="alert">
          {errors.style}{' '}
          <Link href="/design" className="font-semibold underline">
            Start from another style
          </Link>
        </p>
      )}

      <nav aria-label="Studio steps" className="mt-5 -mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0">
        <ol className="flex w-max gap-2 pb-1">
          {steps.map((s, i) => (
            <li key={s.n}>
              <button
                type="button"
                onClick={() => setStepIndex(i)}
                aria-current={i === stepIndex ? 'step' : undefined}
                className={cn(
                  'flex items-center gap-1.5 whitespace-nowrap rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors',
                  i === stepIndex ? 'border-gold bg-gold-light/50 text-ink' : 'border-ink/15 bg-white text-ink/75 hover:border-emerald',
                  stepsWithErrors.has(s.n) && 'border-maroon text-maroon',
                )}
              >
                <span aria-hidden>{i + 1}</span> {s.name}
                {stepsWithErrors.has(s.n) && <span className="sr-only"> (needs attention)</span>}
              </button>
            </li>
          ))}
        </ol>
      </nav>

      <div className="mt-6 grid gap-8 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
        <div className="lg:sticky lg:top-6 lg:self-start">
          <ArchFrame className="mx-auto aspect-[5/7] w-full max-w-[16rem] sm:max-w-xs lg:max-w-sm">
            <div className="h-full w-full bg-[radial-gradient(circle_at_50%_35%,#fbf7ee,#efe6d2_75%)]">
              <GarmentSvg spec={spec} title={`Drawing of your ${garment.toLowerCase()}`} className="h-full w-full p-6" />
            </div>
          </ArchFrame>
          <p className="mt-2 text-center text-xs text-ink/60">A drawing of your choices. Colours on screen vary a little.</p>
        </div>

        <div className="flex min-w-0 flex-col gap-6">
          <section aria-label={step.name} className="rounded-xl border border-ink/10 bg-white p-5 sm:p-6">
            <h2 className="mb-5 text-2xl">{step.name}</h2>
            <StepPicker step={step} catalog={catalog} design={design} errors={errors} onChange={setDesign} photos={photos} />
          </section>

          <div className="flex items-center justify-between gap-3">
            <Button variant="ghost" onClick={() => setStepIndex((i) => Math.max(0, i - 1))} disabled={stepIndex === 0}>
              <ChevronLeft className="h-4 w-4" aria-hidden /> Back
            </Button>
            {stepIndex < steps.length - 1 ? (
              <Button variant="outline" onClick={() => setStepIndex((i) => Math.min(steps.length - 1, i + 1))}>
                Next: {steps[stepIndex + 1]?.name} <ChevronRight className="h-4 w-4" aria-hidden />
              </Button>
            ) : props.edit ? (
              <Button onClick={saveChange} disabled={!canOrder || unchanged || savingChange}>
                <Check className="h-4 w-4" aria-hidden /> {props.edit.saveLabel ?? 'Save changes'}
              </Button>
            ) : (
              <Button onClick={() => setCartOpen(true)} disabled={!canOrder}>
                <ShoppingBag className="h-4 w-4" aria-hidden /> Add to cart
              </Button>
            )}
          </div>

          <PriceSummary quote={quote} stale={stale} advancePercent={advancePercent} />
          {stepsWithErrors.size > 0 && (
            <p className="-mt-3 text-sm text-maroon">
              Needs attention:{' '}
              {steps
                .map((s, i) => ({ s, i }))
                .filter(({ s }) => stepsWithErrors.has(s.n))
                .map(({ s, i }, k) => (
                  <span key={s.n}>
                    {k > 0 && ', '}
                    <button type="button" className="font-semibold underline" onClick={() => setStepIndex(i)}>
                      {s.name}
                    </button>
                  </span>
                ))}
            </p>
          )}

          {props.edit ? (
            <div className="flex flex-col gap-3 rounded-xl border border-gold/40 bg-gold-light/15 p-4">
              <p className="text-sm">
                {unchanged
                  ? 'Make your changes above, then save them.'
                  : !quote.ok || stale
                    ? 'Working out the new price…'
                    : priceChange === 0
                      ? 'The price stays the same.'
                      : priceChange > 0
                        ? `This adds ${formatINR(priceChange)} to your order.`
                        : `This takes ${formatINR(-priceChange)} off your order.`}
              </p>
              <div className="flex flex-wrap gap-3">
                <Button size="lg" className="flex-1" onClick={saveChange} disabled={!canOrder || unchanged || savingChange}>
                  <Check className="h-5 w-5" aria-hidden /> {savingChange ? 'Saving…' : (props.edit.saveLabel ?? 'Save changes')}
                </Button>
                {props.edit.onCancel ? (
                  <Button size="lg" variant="outline" onClick={props.edit.onCancel}>
                    Cancel
                  </Button>
                ) : (
                  props.edit.doneHref && (
                    <LinkButton size="lg" variant="outline" href={props.edit.doneHref}>
                      Cancel
                    </LinkButton>
                  )
                )}
              </div>
            </div>
          ) : (
            <>
            <DeadlineBadge
              eventDate={eventDate}
              courier={courier}
              rush={rush}
              onEventDate={setEventDate}
              onCourier={setCourier}
              onRush={setRush}
              deadline={quote.ok ? quote.deadline : undefined}
              error={errors.eventDate}
              minDate={props.today}
              rushPercent={rushPercent}
              stale={stale}
            />

            <div className="flex flex-wrap gap-3">
              <Button size="lg" className="flex-1" onClick={() => setCartOpen(true)} disabled={!canOrder}>
                <ShoppingBag className="h-5 w-5" aria-hidden /> Add to cart
              </Button>
              <Button size="lg" variant="outline" onClick={() => setShareOpen(true)}>
                <Save className="h-5 w-5" aria-hidden /> Save
              </Button>
              <Button size="lg" variant="outline" onClick={() => setShareOpen(true)}>
                <MessageCircle className="h-5 w-5" aria-hidden /> Share
              </Button>
            </div>
            </>
          )}
        </div>
      </div>

      <Dialog open={shareOpen} onClose={() => setShareOpen(false)} title="Save and share your design">
        <div className="flex flex-col gap-4">
          <Input label="Name of the design" name="designTitle" maxLength={80} value={title} onChange={(e) => setTitle(e.target.value)} />
          {shareUrl ? (
            <>
              <p className="text-sm text-ink/75">Anyone with this link can see your design. They can&apos;t change it.</p>
              <p className="break-all rounded-md bg-cream px-3 py-2 text-sm">{shareUrl}</p>
              <div className="flex flex-wrap gap-3">
                <a
                  href={`https://wa.me/?text=${encodeURIComponent(`My ${garment.toLowerCase()} design from ${props.shopName}: ${shareUrl}`)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex h-11 items-center gap-2 rounded-md bg-emerald px-5 text-sm font-semibold text-ivory hover:bg-emerald-deep"
                >
                  <MessageCircle className="h-4 w-4" aria-hidden /> Send on WhatsApp
                </a>
                <Button variant="outline" onClick={copyLink}>
                  {copied ? <Check className="h-4 w-4" aria-hidden /> : <Copy className="h-4 w-4" aria-hidden />}
                  {copied ? 'Copied' : 'Copy link'}
                </Button>
              </div>
            </>
          ) : (
            <Button onClick={save} disabled={saving || !quote.ok}>
              <Save className="h-4 w-4" aria-hidden /> {saving ? 'Saving…' : 'Save and get a link'}
            </Button>
          )}
          {!signedIn && (
            <p className="text-xs text-ink/65">
              <Link
                href={`/login?next=${encodeURIComponent(savedNow ? `/design?saved=${savedNow}` : '/design')}`}
                className="font-semibold text-emerald underline"
              >
                Sign in
              </Link>{' '}
              and save again to keep this design in your account.
            </p>
          )}
        </div>
      </Dialog>

      <Dialog
        open={cartOpen}
        onClose={() => {
          setCartOpen(false)
          setAdded(false)
        }}
        title={added ? 'Added to your cart' : 'Add to cart'}
      >
        {added ? (
          <div className="flex flex-col gap-4">
            <p className="text-sm text-ink/80">
              Your {garment.toLowerCase()} is in your cart.
              {profileId ? '' : ' You can add measurements later, or visit us to be measured.'}
            </p>
            <div className="flex flex-wrap gap-3">
              <LinkButton href="/cart">View cart</LinkButton>
              <Button
                variant="outline"
                onClick={() => {
                  setCartOpen(false)
                  setAdded(false)
                }}
              >
                Keep designing
              </Button>
            </div>
          </div>
        ) : (
          <div className="flex flex-col gap-4">
            <Input
              label="Who is this outfit for?"
              name="personName"
              placeholder="e.g. Me, Father, Brother"
              maxLength={60}
              value={personName}
              onChange={(e) => setPersonName(e.target.value)}
              hint="Helps when you order for the family."
            />
            {props.profiles.length > 0 ? (
              <Select
                label="Measurements"
                name="profileId"
                value={profileId}
                onChange={(e) => pickProfile(e.target.value)}
                options={[
                  { value: '', label: 'Add later, or be measured at the shop' },
                  ...props.profiles.map((p) => ({ value: p.id, label: p.name })),
                ]}
              />
            ) : (
              <p className="text-sm text-ink/75">
                You can add measurements later{signedIn ? '' : ' after signing in'}, or{' '}
                <Link href="/book?type=MEASUREMENT" className="font-semibold text-emerald underline">
                  visit us to be measured
                </Link>
                .
              </p>
            )}
            {quote.ok && (
              <p className="text-sm text-ink/80">
                Price: <span className="font-semibold">{formatINR(quote.price.total)}</span> including GST. You confirm the
                event date at checkout.
              </p>
            )}
            <Button onClick={addToCart} disabled={adding || !canOrder}>
              <ShoppingBag className="h-4 w-4" aria-hidden /> {adding ? 'Adding…' : 'Add to cart'}
            </Button>
          </div>
        )}
      </Dialog>
    </div>
  )
}
