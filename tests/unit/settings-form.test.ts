import { describe, expect, it } from 'vitest'
import { settingsFields, settingsFromForm, type FormField } from '@/lib/settings-form'
import { SettingsSchema, type SettingsKey } from '@/lib/settings-schema'

const defaults = SettingsSchema.parse({})

/** What a browser would send for these fields, unchanged. */
function submit(fields: FormField[]): [string, string][] {
  const out: [string, string][] = []
  for (const f of fields) {
    switch (f.kind) {
      case 'group':
        out.push(...submit(f.fields))
        break
      case 'bool':
        out.push([f.name, '0'])
        if (f.value) out.push([f.name, '1'])
        break
      case 'day':
        out.push([`${f.name}.open`, f.open ?? ''], [`${f.name}.close`, f.close ?? ''])
        if (f.open === null) out.push([`${f.name}.closed`, '1'])
        break
      default:
        out.push([f.name, String(f.value)])
    }
  }
  return out
}

describe('settings form', () => {
  it('gives back every setting unchanged when nothing is edited', () => {
    for (const key of Object.keys(defaults) as SettingsKey[]) {
      const back = settingsFromForm(submit(settingsFields(key, defaults[key])))
      expect(SettingsSchema.shape[key].parse(back), key).toEqual(defaults[key])
    }
  })

  it('shows money in rupees and opening hours as days', () => {
    const fields = settingsFields('hours', defaults.hours)
    const fee = fields.find((f) => f.kind === 'rupees')
    expect(fee).toMatchObject({ label: 'Home visit fee (₹)', value: defaults.hours.homeVisitFee / 100 })
    const week = fields.find((f) => f.kind === 'group')
    expect(week?.kind === 'group' && week.fields.filter((f) => f.kind === 'day')).toHaveLength(7)
  })

  it("offers no setting that round 1 doesn't use (split sets for GST, a local delivery fee)", () => {
    const labels = (fields: FormField[]): string[] => fields.flatMap((f) => (f.kind === 'group' ? labels(f.fields) : [f.label]))
    expect(labels(settingsFields('gst', defaults.gst))).not.toContain('Tax top and bottom as separate pieces')
    expect(labels(settingsFields('shipping', defaults.shipping)).join(' ')).not.toMatch(/local delivery/i)
  })

  it('reads a closed day and a changed fee', () => {
    const entries = submit(settingsFields('hours', defaults.hours)).map(([k, v]): [string, string] =>
      k.endsWith('homeVisitFee') ? [k, '750'] : [k, v],
    )
    entries.push(['d:week.mon.closed', '1'])
    const back = SettingsSchema.shape.hours.parse(settingsFromForm(entries))
    expect(back.homeVisitFee).toBe(75000)
    expect(back.week.mon).toBeNull()
  })
})
