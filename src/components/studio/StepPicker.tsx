'use client'
// The controls for one studio step: fabric, a group of choices, add-ons, monogram, or notes.
import { useState, type ReactNode } from 'react'
import { Shirt } from 'lucide-react'
import { FabricSwatch } from '@/components/shop/FabricSwatch'
import { Checkbox } from '@/components/ui/Checkbox'
import { Input } from '@/components/ui/Input'
import { RadioCards } from '@/components/ui/RadioCards'
import { Textarea } from '@/components/ui/Textarea'
import { cn } from '@/lib/cn'
import type { StudioCatalog, StudioGroup } from '@/lib/data/studio'
import { EMBROIDERY_DETAILS, embroideryLevelOf } from '@/lib/domain/design'
import type { DesignConfig } from '@/lib/domain/types'
import { formatINR } from '@/lib/money'

export const STEP_NAMES: Record<number, string> = {
  1: 'Fabric',
  2: 'Collar',
  3: 'Length',
  4: 'Buttons',
  5: 'Embroidery',
  6: 'Bottom wear',
  7: 'Lining and fit',
  8: 'Complete the look',
  9: 'Monogram',
  10: 'Notes and photos',
}

export type StudioStep = { n: number; name: string; groups: StudioGroup[] }
type Update = (change: (d: DesignConfig) => DesignConfig) => void

const priceHint = (paise: number) => (paise > 0 ? `+${formatINR(paise)}` : 'Included')
const human = (code: string) => code.charAt(0) + code.slice(1).toLowerCase().replaceAll('_', ' ')

function ErrorText({ message }: { message?: string }) {
  return message ? (
    <p className="mt-2 text-sm font-medium text-maroon" role="alert">
      {message}
    </p>
  ) : null
}

export function StepPicker({
  step,
  catalog,
  design,
  errors,
  onChange,
  photos,
}: {
  step: StudioStep
  catalog: StudioCatalog
  design: DesignConfig
  errors: Record<string, string>
  onChange: Update
  /** The reference-photo area (step 10), which the studio owns because it uploads. */
  photos: ReactNode
}) {
  if (step.n === 1) return <FabricPicker catalog={catalog} design={design} error={errors.fabric} onChange={onChange} />
  if (step.n === 10) {
    return (
      <div className="flex flex-col gap-6">
        <Textarea
          label="Notes for the tailor"
          name="notes"
          rows={4}
          maxLength={1000}
          placeholder="Anything we should know: a colour to match, a fit you like, the venue…"
          value={design.notes ?? ''}
          onChange={(e) => {
            const notes = e.target.value.slice(0, 1000)
            onChange((d) => ({ ...d, notes: notes || undefined }))
          }}
          error={errors.notes}
        />
        {photos}
      </div>
    )
  }

  const level = embroideryLevelOf(design)
  return (
    <div className="flex flex-col gap-8">
      {step.groups.map((group) => {
        if (EMBROIDERY_DETAILS.has(group.code) && level === 'NONE') return null
        if (group.code === 'addons') return <AddOnPicker key={group.code} group={group} design={design} error={errors.addOns} onChange={onChange} />
        if (group.code === 'monogram') return <MonogramInput key={group.code} group={group} design={design} error={errors.monogram} onChange={onChange} />
        return <GroupPicker key={group.code} group={group} design={design} error={errors[group.code]} onChange={onChange} />
      })}
      {step.n === 5 && level === 'NONE' && (
        <p className="text-sm text-ink/70">No embroidery: a clean, plain finish. Choose a level to add some.</p>
      )}
    </div>
  )
}

function setOption(onChange: Update, code: string, value: string | string[] | undefined) {
  onChange((d) => {
    const options = { ...d.options }
    if (value === undefined || (Array.isArray(value) && value.length === 0)) delete options[code]
    else options[code] = value
    return { ...d, options }
  })
}

function GroupPicker({ group, design, error, onChange }: { group: StudioGroup; design: DesignConfig; error?: string; onChange: Update }) {
  const chosen = design.options[group.code]
  if (group.multi) {
    const selected = Array.isArray(chosen) ? chosen : chosen ? [chosen] : []
    return (
      <fieldset>
        <legend className="mb-3 font-label-caps text-xs text-emerald">{group.name}</legend>
        <div className="grid gap-3 sm:grid-cols-2">
          {group.values.map((v) => (
            <Checkbox
              key={v.code}
              name={`opt-${group.code}`}
              value={v.code}
              label={v.label}
              hint={v.price > 0 ? priceHint(v.price) : undefined}
              checked={selected.includes(v.code)}
              onChange={(e) =>
                setOption(
                  onChange,
                  group.code,
                  e.target.checked ? [...selected, v.code] : selected.filter((c) => c !== v.code),
                )
              }
            />
          ))}
        </div>
        <ErrorText message={error} />
      </fieldset>
    )
  }
  return (
    <div>
      <RadioCards
        legend={group.name}
        name={`opt-${group.code}`}
        value={typeof chosen === 'string' ? chosen : ''}
        onChange={(value) => setOption(onChange, group.code, value)}
        options={group.values.map((v) => ({ value: v.code, label: v.label, hint: priceHint(v.price) }))}
      />
      {group.helpText && <p className="mt-2 text-xs text-ink/65">{group.helpText}</p>}
      <ErrorText message={error} />
    </div>
  )
}

function AddOnPicker({ group, design, error, onChange }: { group: StudioGroup; design: DesignConfig; error?: string; onChange: Update }) {
  return (
    <fieldset>
      <legend className="mb-1 font-label-caps text-xs text-emerald">{group.name}</legend>
      <p className="mb-4 text-sm text-ink/70">Made to go with your outfit. Each is billed on its own line.</p>
      <div className="grid gap-3 sm:grid-cols-2">
        {group.values.map((v) => (
          <Checkbox
            key={v.code}
            name="addons"
            value={v.code}
            label={v.label}
            hint={formatINR(v.price)}
            checked={design.addOns.includes(v.code)}
            onChange={(e) =>
              onChange((d) => ({
                ...d,
                addOns: e.target.checked ? [...d.addOns, v.code] : d.addOns.filter((c) => c !== v.code),
              }))
            }
          />
        ))}
      </div>
      <ErrorText message={error} />
    </fieldset>
  )
}

function MonogramInput({ group, design, error, onChange }: { group: StudioGroup; design: DesignConfig; error?: string; onChange: Update }) {
  const price = group.values[0]?.price ?? 0
  return (
    <div className="max-w-xs">
      <Input
        label={`Initials (${priceHint(price)})`}
        name="monogram"
        placeholder="e.g. AMK"
        autoComplete="off"
        maxLength={3}
        hint={group.helpText ?? 'Up to 3 letters, stitched inside.'}
        value={design.monogram ?? ''}
        onChange={(e) => {
          const initials = e.target.value.toUpperCase().replace(/[^A-Z]/g, '').slice(0, 3)
          onChange((d) => ({ ...d, monogram: initials || undefined }))
        }}
        error={error}
      />
    </div>
  )
}

function FabricPicker({ catalog, design, error, onChange }: { catalog: StudioCatalog; design: DesignConfig; error?: string; onChange: Update }) {
  const types = [...new Set(catalog.fabrics.map((f) => f.type))]
  const [type, setType] = useState<string | null>(null)
  const shown = type ? catalog.fabrics.filter((f) => f.type === type) : catalog.fabrics
  const value = design.fabric.kind === 'OWN' ? 'OWN' : design.fabric.fabricId

  return (
    <div>
      <p className="mb-4 text-sm text-ink/75">
        Prices are per metre and already in the total. The amount of fabric depends on the garment and length.
      </p>
      {types.length > 1 && (
        <div className="mb-4 flex flex-wrap gap-2" role="group" aria-label="Fabric type">
          {[null, ...types].map((t) => (
            <button
              key={t ?? 'all'}
              type="button"
              aria-pressed={type === t}
              onClick={() => setType(t)}
              className={cn(
                'rounded-full border px-3 py-1 text-xs font-semibold transition-colors',
                type === t ? 'border-emerald bg-emerald text-ivory' : 'border-ink/20 text-ink/80 hover:border-emerald',
              )}
            >
              {t ? human(t) : 'All'}
            </button>
          ))}
        </div>
      )}
      <RadioCards
        legend="Fabric"
        name="fabric"
        value={value}
        columns="grid-cols-2 sm:grid-cols-3"
        onChange={(v) =>
          onChange((d) => ({ ...d, fabric: v === 'OWN' ? { kind: 'OWN' } : { kind: 'SHOP', fabricId: v } }))
        }
        options={[
          ...shown.map((f) => ({
            value: f.id,
            label: f.name,
            hint: `${formatINR(f.pricePerMetre)} a metre${f.lowStock ? ' · few metres left' : ''}`,
            media: <FabricSwatch hex={f.colourHex} texture={f.texture} label="" className="h-16 w-full rounded-md" />,
          })),
          {
            value: 'OWN',
            label: "I'll bring my own fabric",
            hint: 'Stitching only',
            media: (
              <span className="flex h-16 w-full items-center justify-center rounded-md border border-dashed border-ink/25">
                <Shirt className="h-6 w-6 text-ink/50" aria-hidden />
              </span>
            ),
          },
        ]}
      />
      <ErrorText message={error} />
    </div>
  )
}
