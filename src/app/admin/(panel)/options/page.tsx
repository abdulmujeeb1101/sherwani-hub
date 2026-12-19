// Option prices: each choice's name, price, extra making days, order and availability. New choices
// need a matching drawing, so they're added by a developer (round 2 brings that to this page).
import type { Metadata } from 'next'
import { saveOptionValueAction } from '@/actions/admin/catalog'
import { ActionForm, SubmitButton } from '@/components/admin/ActionForm'
import { Card, CardBody } from '@/components/ui/Card'
import { Checkbox } from '@/components/ui/Checkbox'
import { Input } from '@/components/ui/Input'
import { requireStaff } from '@/lib/auth/session'
import { db } from '@/lib/db'
import { GARMENT_LABELS } from '@/lib/domain/types'

export const metadata: Metadata = { title: 'Options and prices' }

export default async function OptionsPage() {
  await requireStaff('OWNER', 'SALES')
  const groups = await db.optionGroup.findMany({ include: { values: { orderBy: { sort: 'asc' } } }, orderBy: [{ step: 'asc' }, { sort: 'asc' }] })
  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-4xl">Options and prices</h1>
      <p className="max-w-3xl text-ink/80">
        Prices include GST and are added to the style&apos;s stitching price. Extra days add to the making time. Changes apply to new prices straight away;
        orders already placed keep their price.
      </p>
      {groups.map((g) => (
        <Card key={g.id}>
          <CardBody className="flex flex-col gap-3">
            <h2 className="text-2xl">{g.name}</h2>
            <p className="text-sm text-ink/70">
              {g.garmentTypes.length ? g.garmentTypes.map((t) => GARMENT_LABELS[t]).join(', ') : 'Every garment'}
              {g.multi ? ' · several can be chosen' : ''}
              {g.required ? ' · required' : ''}
            </p>
            <ul className="flex flex-col divide-y divide-ink/10">
              {g.values.map((v) => (
                <li key={v.id} className="py-3">
                  <ActionForm action={saveOptionValueAction.bind(null, v.id)} className="flex-row flex-wrap items-end gap-3">
                    <Input label="Name" name={`label-${v.id}`} defaultValue={v.label} required maxLength={60} className="min-w-48 flex-1" />
                    <Input label="Price (₹)" name={`rupees-${v.id}`} type="number" inputMode="numeric" min={0} step="1" defaultValue={v.price / 100} required className="w-32" />
                    <Input label="Extra days" name={`extraDays-${v.id}`} type="number" inputMode="numeric" min={0} max={60} defaultValue={v.extraDays} required className="w-28" />
                    <Input label="Order" name={`sort-${v.id}`} type="number" inputMode="numeric" min={0} max={1000} defaultValue={v.sort} required className="w-24" />
                    <Checkbox name="active" value={v.id} label="Offered" defaultChecked={v.active} className="pb-3" />
                    <SubmitButton variant="outline">Save</SubmitButton>
                  </ActionForm>
                </li>
              ))}
            </ul>
          </CardBody>
        </Card>
      ))}
    </div>
  )
}
