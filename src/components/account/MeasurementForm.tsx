'use client'
// Add or edit a set of measurements: typed in, from a standard size, or estimated from height and
// weight. Values are shown in inches or cm; the server stores cm.
import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { saveMeasurements } from '@/actions/account'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { RadioCards } from '@/components/ui/RadioCards'
import { Select } from '@/components/ui/Select'
import { toast } from '@/components/ui/Toast'
import {
  STANDARD_SIZES,
  estimateMeasurements,
  fromCm,
  isLengthField,
  standardSize,
  toCm,
  type MeasurementField,
  type StandardSize,
  type Unit,
} from '@/lib/domain/measurements'
import { MEASUREMENT_GROUPS, MEASUREMENT_LABELS, unitLabel } from '@/lib/measure-guide'

type Method = 'ENTERED' | 'STANDARD_SIZE' | 'ESTIMATE'
type Body = { shoulderSlope?: string; posture?: string; belly?: string; fit?: string }

export type ProfileForForm = {
  id: string
  name: string
  relation: string | null
  unit: Unit
  /** In cm. */
  values: Record<string, number>
  body: Body
  source: Method | 'SHOP_MEASURED'
  standardSize: string | null
}

const BODY_OPTIONS: { key: keyof Body; label: string; options: { value: string; label: string }[] }[] = [
  { key: 'shoulderSlope', label: 'Shoulders', options: [{ value: 'NORMAL', label: 'Normal' }, { value: 'SLOPING', label: 'Sloping' }, { value: 'SQUARE', label: 'Square' }] },
  { key: 'posture', label: 'Posture', options: [{ value: 'NORMAL', label: 'Normal' }, { value: 'ERECT', label: 'Very upright' }, { value: 'STOOPED', label: 'Leans forward' }] },
  { key: 'belly', label: 'Stomach', options: [{ value: 'FLAT', label: 'Flat' }, { value: 'AVERAGE', label: 'Average' }, { value: 'PROMINENT', label: 'Prominent' }] },
  { key: 'fit', label: 'Fit you like', options: [{ value: 'SLIM', label: 'Slim' }, { value: 'REGULAR', label: 'Regular' }, { value: 'RELAXED', label: 'Relaxed' }] },
]

const isLength = (field: string) => isLengthField(field as MeasurementField)

/** cm values → the strings shown in the form, in `unit`. */
function toDisplay(valuesCm: Record<string, number>, unit: Unit): Record<string, string> {
  const out: Record<string, string> = {}
  for (const [field, v] of Object.entries(valuesCm)) out[field] = String(isLength(field) ? fromCm(v, unit) : v)
  return out
}

export function MeasurementForm({ initial }: { initial?: ProfileForForm }) {
  const router = useRouter()
  const [method, setMethod] = useState<Method>(initial && initial.source !== 'SHOP_MEASURED' ? initial.source : 'ENTERED')
  const [name, setName] = useState(initial?.name ?? 'Me')
  const [relation, setRelation] = useState(initial?.relation ?? '')
  const [unit, setUnit] = useState<Unit>(initial?.unit ?? 'in')
  const [values, setValues] = useState<Record<string, string>>(() => toDisplay(initial?.values ?? {}, initial?.unit ?? 'in'))
  const [body, setBody] = useState<Body>(initial?.body ?? {})
  const [size, setSize] = useState(initial?.standardSize ?? '')
  const [estimate, setEstimate] = useState({ height: '', weight: '', build: 'AVERAGE' as 'SLIM' | 'AVERAGE' | 'HEAVY' })
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [saving, startSaving] = useTransition()

  function switchUnit(next: Unit) {
    if (next === unit) return
    const converted: Record<string, string> = {}
    for (const [field, text] of Object.entries(values)) {
      const n = Number(text)
      converted[field] = text.trim() && Number.isFinite(n) && isLength(field) ? String(fromCm(toCm(n, unit), next)) : text
    }
    setValues(converted)
    setUnit(next)
  }

  function pickSize(next: string) {
    setSize(next)
    if ((STANDARD_SIZES as readonly string[]).includes(next)) setValues(toDisplay(standardSize(next as StandardSize), unit))
  }

  function workOutEstimate() {
    const heightCm = Number(estimate.height)
    const weightKg = Number(estimate.weight)
    if (!(heightCm >= 140 && heightCm <= 215) || !(weightKg >= 35 && weightKg <= 200)) {
      setErrors({ estimate: 'Enter your height in cm (140–215) and weight in kg (35–200).' })
      return
    }
    setErrors({})
    setValues(toDisplay(estimateMeasurements({ heightCm, weightKg, build: estimate.build }), unit))
  }

  function save() {
    const numbers: Record<string, number> = {}
    for (const [field, text] of Object.entries(values)) if (text.trim()) numbers[field] = Number(text)
    startSaving(async () => {
      const result = await saveMeasurements({
        id: initial?.id,
        name,
        relation: relation || undefined,
        unit,
        values: numbers,
        body: Object.fromEntries(Object.entries(body).filter(([, v]) => v)),
        source: method,
        standardSize: method === 'STANDARD_SIZE' ? size || undefined : undefined,
      })
      if (result.ok) {
        toast('Measurements saved')
        setErrors({})
        router.push('/account/measurements')
      } else {
        setErrors(result.errors)
        toast('Please check the marked measurements.', 'error')
      }
    })
  }

  return (
    <div className="flex flex-col gap-6">
      <RadioCards
        legend="How would you like to give them?"
        name="method"
        value={method}
        onChange={(v) => setMethod(v as Method)}
        columns="grid-cols-1 sm:grid-cols-3"
        options={[
          { value: 'ENTERED', label: 'Enter them myself', hint: 'With the guide below' },
          { value: 'STANDARD_SIZE', label: 'Pick a standard size', hint: 'S to 3XL; adjusted at the trial' },
          { value: 'ESTIMATE', label: 'Estimate them', hint: 'From height, weight and build' },
        ]}
      />

      {method === 'STANDARD_SIZE' && (
        <div className="max-w-xs">
          <Select
            label="Your usual size"
            name="standardSize"
            value={size}
            onChange={(e) => pickSize(e.target.value)}
            options={[{ value: '', label: 'Choose a size' }, ...STANDARD_SIZES.map((s) => ({ value: s, label: s }))]}
            error={errors.standardSize}
          />
        </div>
      )}

      {method === 'ESTIMATE' && (
        <div className="rounded-lg border border-gold/40 bg-gold-light/15 p-4">
          <p className="text-sm font-semibold">Estimate: confirmed at your trial</p>
          <div className="mt-3 grid gap-4 sm:grid-cols-4 sm:items-end">
            <Input label="Height (cm)" name="estHeight" type="number" inputMode="decimal" value={estimate.height} onChange={(e) => setEstimate({ ...estimate, height: e.target.value })} />
            <Input label="Weight (kg)" name="estWeight" type="number" inputMode="decimal" value={estimate.weight} onChange={(e) => setEstimate({ ...estimate, weight: e.target.value })} />
            <Select
              label="Build"
              name="estBuild"
              value={estimate.build}
              onChange={(e) => setEstimate({ ...estimate, build: e.target.value as 'SLIM' | 'AVERAGE' | 'HEAVY' })}
              options={[
                { value: 'SLIM', label: 'Slim' },
                { value: 'AVERAGE', label: 'Average' },
                { value: 'HEAVY', label: 'Heavy' },
              ]}
            />
            <Button variant="outline" onClick={workOutEstimate}>
              Work them out
            </Button>
          </div>
          {errors.estimate && <p className="mt-2 text-sm text-maroon">{errors.estimate}</p>}
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-3">
        <Input label="Whose measurements?" name="profileName" placeholder="Me, Father, Brother…" maxLength={40} value={name} onChange={(e) => setName(e.target.value)} error={errors.name} />
        <Input label="Relation (optional)" name="relation" placeholder="e.g. Groom's brother" maxLength={40} value={relation} onChange={(e) => setRelation(e.target.value)} />
        <fieldset>
          <legend className="mb-1.5 text-sm font-semibold text-ink">Unit</legend>
          <div className="flex gap-2" role="group">
            {(['in', 'cm'] as const).map((u) => (
              <button
                key={u}
                type="button"
                aria-pressed={unit === u}
                onClick={() => switchUnit(u)}
                className={
                  unit === u
                    ? 'h-11 flex-1 rounded-md border border-emerald bg-emerald text-sm font-semibold text-ivory'
                    : 'h-11 flex-1 rounded-md border border-ink/20 bg-white text-sm font-semibold text-ink/80 hover:border-emerald'
                }
              >
                {u === 'in' ? 'Inches' : 'Centimetres'}
              </button>
            ))}
          </div>
        </fieldset>
      </div>

      {MEASUREMENT_GROUPS.map((group) => (
        <fieldset key={group.title}>
          <legend className="mb-3 font-label-caps text-xs text-emerald">{group.title}</legend>
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
            {group.fields.map((field) => (
              <Input
                key={field}
                label={`${MEASUREMENT_LABELS[field]} (${unitLabel(field, unit)})`}
                name={`m-${field}`}
                type="number"
                inputMode="decimal"
                step="any"
                min={0}
                value={values[field] ?? ''}
                onChange={(e) => setValues({ ...values, [field]: e.target.value })}
                error={errors[field]}
              />
            ))}
          </div>
        </fieldset>
      ))}
      {errors.values && <p className="text-sm text-maroon">{errors.values}</p>}

      <fieldset>
        <legend className="mb-3 font-label-caps text-xs text-emerald">About your build (optional)</legend>
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          {BODY_OPTIONS.map((b) => (
            <Select
              key={b.key}
              label={b.label}
              name={`body-${b.key}`}
              value={body[b.key] ?? ''}
              onChange={(e) => setBody({ ...body, [b.key]: e.target.value || undefined })}
              options={[{ value: '', label: '—' }, ...b.options]}
            />
          ))}
        </div>
      </fieldset>

      {errors.form && <p className="text-sm text-maroon" role="alert">{errors.form}</p>}
      <div className="flex flex-wrap gap-3">
        <Button size="lg" onClick={save} disabled={saving}>
          {saving ? 'Saving…' : initial ? 'Save changes' : 'Save measurements'}
        </Button>
        {initial && (
          <Button size="lg" variant="ghost" onClick={() => router.push('/account/measurements')}>
            Cancel
          </Button>
        )}
      </div>
    </div>
  )
}
