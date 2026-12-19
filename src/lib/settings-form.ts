// Turns a settings section into form fields, and a submitted form back into the section's value
// (which the settings schema then checks). Field names carry their type and path, e.g.
// "n:deadline.capacityItems". Money is shown in rupees; opening hours as days with a "closed" box;
// lists of things and tax rules are edited as JSON.
import type { SettingsKey } from '@/lib/settings-schema'

export type FormField =
  | { kind: 'text'; name: string; label: string; value: string; hint?: string }
  | { kind: 'number'; name: string; label: string; value: number; hint?: string }
  | { kind: 'rupees'; name: string; label: string; value: number; hint?: string }
  | { kind: 'bool'; name: string; label: string; value: boolean; hint?: string }
  | { kind: 'select'; name: string; label: string; value: string; options: string[]; hint?: string }
  | { kind: 'lines'; name: string; label: string; value: string; hint?: string }
  | { kind: 'json'; name: string; label: string; value: string; hint?: string }
  | { kind: 'day'; name: string; label: string; open: string | null; close: string | null }
  | { kind: 'group'; label: string; fields: FormField[] }

/** Paths (key.path) holding paise, shown in rupees. */
const MONEY = new Set([
  'hours.homeVisitFee',
  'payments.minAdvance',
  'shipping.local',
  'shipping.india',
  'shipping.international',
  'loyalty.pointValue',
  'loyalty.referralNewCustomerOff',
  'swatch.fee',
])

const CHOICES: Record<string, string[]> = {
  'policies.freeCancelBefore': ['FABRIC_READY', 'CUTTING', 'STITCHING'],
}

const LABELS: Record<string, string> = {
  addressLines: 'Address',
  stateCode: 'GST state code',
  gstin: 'GSTIN',
  mapQuery: 'Map search text',
  invoicePrefix: 'Order and invoice prefix',
  week: 'Opening hours',
  slotMinutes: 'Appointment length (minutes)',
  perSlot: 'People per appointment time',
  homeVisitFee: 'Home visit fee',
  homeVisitCity: 'Home visits only in',
  advancePercent: 'Advance (%)',
  minAdvance: 'Smallest advance',
  registered: 'GST registered',
  splitSets: 'Tax top and bottom as separate pieces',
  exportZeroRated: 'Exports zero-rated (LUT)',
  classes: 'Tax classes',
  local: 'Pickup or local delivery',
  india: 'Courier in India',
  international: 'Courier abroad',
  courierDays: 'Courier days',
  in: 'In India',
  intl: 'Abroad',
  rates: 'Units per ₹1 (only to show rough prices)',
  metresCm: 'Fabric per garment (cm)',
  extraLengthCm: 'Extra fabric for longer lengths (cm)',
  sizeFactorAboveChestCm: 'Bigger sizes from chest (cm)',
  sizeFactor: 'Fabric multiplier for bigger sizes',
  baseDays: 'Making days per garment',
  embroideryExtraDays: 'Extra days for embroidery',
  capacityItems: 'Workshop capacity (outfits at once)',
  itemsPerDay: 'Outfits finished per day',
  trialBufferDays: 'Days kept for the trial',
  safetyDays: 'Safety days before the event',
  rushReduction: 'Rush shortens making time by (0 to 0.9)',
  rushPercent: 'Rush fee (%)',
  alterationWeight: 'Weight of an alteration (0 to 1)',
  alterationDays: 'Free alterations for (days)',
  freeCancelBefore: 'Free cancellation until stage',
  salesMaxDiscountPercent: 'Most a salesperson may take off (%)',
  validDays: 'Quotes valid for (days)',
}

function words(key: string): string {
  if (LABELS[key]) return LABELS[key]
  if (/^[A-Z_]+$/.test(key)) return key.charAt(0) + key.slice(1).toLowerCase().replaceAll('_', ' ')
  const spaced = key.replace(/([a-z])([A-Z])/g, '$1 $2').toLowerCase()
  return spaced.charAt(0).toUpperCase() + spaced.slice(1)
}

const isPlainObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)

function fieldsFor(key: string, path: string, name: string, value: unknown): FormField {
  const full = path ? `${key}.${path}` : key
  const label = path ? words(name) : 'Value'
  if (path.startsWith('week.')) {
    const day = value as { open: string; close: string } | null
    return { kind: 'day', name: `d:${path}`, label, open: day?.open ?? null, close: day?.close ?? null }
  }
  if (MONEY.has(full)) return { kind: 'rupees', name: `r:${path}`, label: `${label} (₹)`, value: (value as number) / 100 }
  if (CHOICES[full]) return { kind: 'select', name: `s:${path}`, label, value: String(value), options: CHOICES[full] }
  if (typeof value === 'boolean') return { kind: 'bool', name: `b:${path}`, label, value }
  if (typeof value === 'number') return { kind: 'number', name: `n:${path}`, label, value }
  if (typeof value === 'string') return { kind: 'text', name: `s:${path}`, label, value }
  if (Array.isArray(value) && value.every((v) => typeof v === 'string')) {
    return { kind: 'lines', name: `l:${path}`, label, value: value.join('\n'), hint: 'One per line.' }
  }
  // A tax rule switches its fields with its kind, and lists of objects can grow: edit them as JSON.
  if (isPlainObject(value) && !('kind' in value)) {
    return { kind: 'group', label, fields: Object.entries(value).map(([k, v]) => fieldsFor(key, path ? `${path}.${k}` : k, k, v)) }
  }
  return { kind: 'json', name: `j:${path}`, label, value: JSON.stringify(value, null, 2), hint: 'Written as JSON.' }
}

/** The form fields for one settings section, from its current value. */
export function settingsFields(key: SettingsKey, value: unknown): FormField[] {
  if (!isPlainObject(value)) return [fieldsFor(key, '', key, value)]
  if (key === 'hours') {
    const { week, ...rest } = value as { week: Record<string, unknown> }
    return [
      { kind: 'group', label: words('week'), fields: Object.entries(week).map(([d, v]) => fieldsFor(key, `week.${d}`, d, v)) },
      ...Object.entries(rest).map(([k, v]) => fieldsFor(key, k, k, v)),
    ]
  }
  return Object.entries(value).map(([k, v]) => fieldsFor(key, k, k, v))
}

function setPath(target: Record<string, unknown>, path: string, value: unknown) {
  const parts = path.split('.')
  let node = target
  for (const part of parts.slice(0, -1)) {
    if (!isPlainObject(node[part])) node[part] = {}
    node = node[part] as Record<string, unknown>
  }
  node[parts.at(-1)!] = value
}

/** Rebuilds a section's value from submitted form entries (in the order the browser sends them). */
export function settingsFromForm(entries: Iterable<[string, string]>): unknown {
  const last = new Map<string, string>()
  for (const [name, value] of entries) last.set(name, value)

  let root: unknown = {}
  const days = new Map<string, { open?: string; close?: string; closed?: boolean }>()
  for (const [name, raw] of last) {
    const colon = name.indexOf(':')
    if (colon !== 1) continue
    const type = name[0]
    const path = name.slice(2)
    if (type === 'd') {
      const dayPath = path.replace(/\.(open|close|closed)$/, '')
      const field = path.slice(dayPath.length + 1) as 'open' | 'close' | 'closed'
      const day = days.get(dayPath) ?? {}
      if (field === 'closed') day.closed = raw === '1'
      else day[field] = raw
      days.set(dayPath, day)
      continue
    }
    let value: unknown
    if (type === 'n') value = raw.trim() === '' ? NaN : Number(raw)
    else if (type === 'r') value = raw.trim() === '' ? NaN : Math.round(Number(raw) * 100)
    else if (type === 'b') value = raw === '1'
    else if (type === 's') value = raw.trim()
    else if (type === 'l') value = raw.split('\n').map((s) => s.trim()).filter(Boolean)
    else if (type === 'j') {
      try {
        value = JSON.parse(raw)
      } catch {
        value = raw
      }
    } else continue
    if (path === '') root = value
    else setPath(root as Record<string, unknown>, path, value)
  }
  for (const [path, d] of days) setPath(root as Record<string, unknown>, path, d.closed ? null : { open: d.open ?? '', close: d.close ?? '' })
  return root
}
