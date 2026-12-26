// The style form (new and edit): details, price, default fabric and the default choice for each
// option group that fits the garment. The server checks the choices like the studio does.
import { saveStyleAction } from '@/actions/admin/catalog'
import { ActionForm, SubmitButton } from '@/components/admin/ActionForm'
import { Checkbox } from '@/components/ui/Checkbox'
import { Input } from '@/components/ui/Input'
import { Select } from '@/components/ui/Select'
import { Textarea } from '@/components/ui/Textarea'
import type { Fabric, Style } from '@/generated/prisma/client'
import type { GroupWithValues } from '@/lib/data/catalog'
import { GARMENT_LABELS, type GarmentType } from '@/lib/domain/types'

/** Add-ons and the monogram are chosen by the customer, not set on a style. */
const CUSTOMER_ONLY = new Set(['addons', 'monogram'])

export function StyleForm({ style, garmentType, groups, fabrics }: { style: Style | null; garmentType: GarmentType; groups: GroupWithValues[]; fabrics: Fabric[] }) {
  const fits = (types: GarmentType[]) => types.length === 0 || types.includes(garmentType)
  const defaults = (style?.defaultOptions ?? {}) as Record<string, string | string[]>
  return (
    <ActionForm action={saveStyleAction.bind(null, style?.id ?? null, garmentType)} className="max-w-3xl gap-5">
      <p className="text-sm">
        Garment: <strong>{GARMENT_LABELS[garmentType]}</strong>
      </p>
      <div className="grid gap-4 sm:grid-cols-2">
        <Input label="Name" name="name" defaultValue={style?.name} required maxLength={80} />
        <Input label="Web address" name="slug" defaultValue={style?.slug} required maxLength={80} pattern="[a-z0-9]+(-[a-z0-9]+)*" hint="e.g. ivory-raw-silk-sherwani" />
      </div>
      <Textarea label="Description" name="description" defaultValue={style?.description} rows={3} required maxLength={2000} />
      <div className="grid gap-4 sm:grid-cols-3">
        <Input
          label="Stitching price with GST (₹)"
          name="stitchingRupees"
          type="number"
          inputMode="numeric"
          min={1}
          step="1"
          defaultValue={style ? style.stitchingPrice / 100 : undefined}
          required
          hint="Without fabric."
        />
        <Input label="Occasions" name="occasions" defaultValue={style?.occasions.join(', ')} hint="Comma separated, e.g. wedding, reception" />
        <Input
          label="Making days (optional)"
          name="makingDaysOverride"
          type="number"
          inputMode="numeric"
          min={1}
          max={180}
          defaultValue={style?.makingDaysOverride ?? undefined}
          hint="Only if this style takes longer than usual: the days it takes as designed. Ready dates use it (more or less embroidery still changes them)."
        />
      </div>
      <Select
        label="Default fabric"
        name="defaultFabricId"
        defaultValue={style?.defaultFabricId ?? ''}
        options={[{ value: '', label: "Customer's own fabric" }, ...fabrics.map((f) => ({ value: f.id, label: `${f.name}${f.active ? '' : ' (hidden)'}` }))]}
      />
      <fieldset className="grid gap-4 sm:grid-cols-2">
        <legend className="mb-2 text-lg font-semibold">Default choices</legend>
        {groups
          .filter((g) => !CUSTOMER_ONLY.has(g.code) && fits(g.garmentTypes))
          .map((g) => {
            const values = g.values.filter((v) => fits(v.garmentTypes))
            const current = defaults[g.code]
            if (g.multi) {
              const chosen = new Set(Array.isArray(current) ? current : current ? [current] : [])
              return (
                <div key={g.id} className="flex flex-col gap-2">
                  <input type="hidden" name="multi" value={g.code} />
                  <p className="text-sm font-semibold">{g.name}</p>
                  {values.map((v) => (
                    <Checkbox key={v.id} name={`opt_${g.code}`} value={v.code} label={v.label + (v.active ? '' : ' (hidden)')} defaultChecked={chosen.has(v.code)} />
                  ))}
                </div>
              )
            }
            return (
              <Select
                key={g.id}
                label={g.name}
                name={`opt_${g.code}`}
                defaultValue={typeof current === 'string' ? current : ''}
                options={[...(g.required ? [] : [{ value: '', label: '—' }]), ...values.map((v) => ({ value: v.code, label: v.label + (v.active ? '' : ' (hidden)') }))]}
              />
            )
          })}
      </fieldset>
      <div className="grid gap-4 sm:grid-cols-2">
        <Input label="Search title (optional)" name="seoTitle" defaultValue={style?.seoTitle ?? undefined} maxLength={70} />
        <Input label="Search description (optional)" name="seoDescription" defaultValue={style?.seoDescription ?? undefined} maxLength={160} />
      </div>
      <div className="flex flex-wrap gap-6">
        <Checkbox name="active" label="Show on the site" defaultChecked={style?.active ?? true} />
        <Checkbox name="featured" label="Feature on the home page" defaultChecked={style?.featured ?? false} />
      </div>
      <SubmitButton>{style ? 'Save changes' : 'Create style'}</SubmitButton>
    </ActionForm>
  )
}
