// The fabric form (new and edit). Stock is entered in metres; it's stored in cm.
import { saveFabricAction } from '@/actions/admin/catalog'
import { ActionForm, SubmitButton } from '@/components/admin/ActionForm'
import { Checkbox } from '@/components/ui/Checkbox'
import { Input } from '@/components/ui/Input'
import { Select } from '@/components/ui/Select'
import type { Fabric } from '@/generated/prisma/client'
import { GARMENT_LABELS, GARMENT_TYPES } from '@/lib/domain/types'

const TYPES = ['RAW_SILK', 'BROCADE', 'VELVET', 'JACQUARD', 'SILK', 'COTTON_SILK', 'LINEN', 'SUITING', 'CHANDERI']
const TEXTURES = ['PLAIN', 'BROCADE', 'VELVET', 'JACQUARD', 'RAW_SILK', 'LINEN', 'SILK']
const words = (code: string) => code.charAt(0) + code.slice(1).toLowerCase().replaceAll('_', ' ')

export function FabricForm({ fabric }: { fabric: Fabric | null }) {
  return (
    <ActionForm action={saveFabricAction.bind(null, fabric?.id ?? null)} className="max-w-3xl gap-5">
      <div className="grid gap-4 sm:grid-cols-2">
        <Input label="Name" name="name" defaultValue={fabric?.name} required maxLength={80} />
        <Input label="Web address" name="slug" defaultValue={fabric?.slug} required maxLength={80} pattern="[a-z0-9]+(-[a-z0-9]+)*" hint="e.g. emerald-velvet" />
        <Select label="Type" name="type" defaultValue={fabric?.type ?? 'SILK'} options={TYPES.map((t) => ({ value: t, label: words(t) }))} />
        <Select
          label="Texture (for the drawing)"
          name="texture"
          defaultValue={fabric?.texture ?? 'PLAIN'}
          options={TEXTURES.map((t) => ({ value: t, label: words(t) }))}
        />
        <Input label="Colour name" name="colourName" defaultValue={fabric?.colourName} required maxLength={40} />
        <Input label="Colour family" name="colourFamily" defaultValue={fabric?.colourFamily} required maxLength={30} hint="Used by the colour filter, e.g. green, ivory, maroon" />
        <Input label="Colour" name="colourHex" type="color" defaultValue={fabric?.colourHex ?? '#0F5132'} required />
        <Input
          label="Price per metre with GST (₹)"
          name="rupeesPerMetre"
          type="number"
          inputMode="numeric"
          min={1}
          step="1"
          defaultValue={fabric ? fabric.pricePerMetre / 100 : undefined}
          required
        />
        <Input label="In stock (metres)" name="stockMetres" type="number" inputMode="decimal" min={0} step="0.01" defaultValue={fabric ? fabric.stockCm / 100 : 0} required />
        <Input
          label="Warn when below (metres)"
          name="lowStockMetres"
          type="number"
          inputMode="decimal"
          min={0}
          step="0.01"
          defaultValue={fabric ? fabric.lowStockCm / 100 : 0}
          required
          hint="0 = no warning"
        />
      </div>
      <fieldset className="flex flex-col gap-2">
        <legend className="mb-1 text-sm font-semibold">Used for</legend>
        <div className="flex flex-wrap gap-x-6 gap-y-2">
          {GARMENT_TYPES.map((g) => (
            <Checkbox key={g} name="garmentTypes" value={g} label={GARMENT_LABELS[g]} defaultChecked={fabric ? fabric.garmentTypes.includes(g) : true} />
          ))}
        </div>
      </fieldset>
      <Checkbox name="active" label="Show on the site" defaultChecked={fabric?.active ?? true} />
      <SubmitButton>{fabric ? 'Save changes' : 'Create fabric'}</SubmitButton>
    </ActionForm>
  )
}
