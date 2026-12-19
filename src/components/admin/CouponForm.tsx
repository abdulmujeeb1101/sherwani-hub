// The coupon form (new and edit). Dates are India dates; the end date is included.
import { saveCouponAction } from '@/actions/admin/catalog'
import { ActionForm, SubmitButton } from '@/components/admin/ActionForm'
import { Checkbox } from '@/components/ui/Checkbox'
import { Input } from '@/components/ui/Input'
import { Select } from '@/components/ui/Select'
import type { Coupon } from '@/generated/prisma/client'
import { addDays, istDate } from '@/lib/dates'

export function CouponForm({ coupon }: { coupon: Coupon | null }) {
  const flat = coupon?.kind === 'FLAT'
  return (
    <ActionForm action={saveCouponAction.bind(null, coupon?.id ?? null)} className="max-w-3xl gap-5">
      <div className="grid gap-4 sm:grid-cols-2">
        <Input label="Code" name="code" defaultValue={coupon?.code} required maxLength={20} pattern="[A-Za-z0-9]{3,20}" hint="3 to 20 letters or numbers, e.g. DIWALI10" />
        <Select
          label="Discount"
          name="kind"
          defaultValue={coupon?.kind ?? 'PERCENT'}
          options={[
            { value: 'PERCENT', label: 'A percentage off' },
            { value: 'FLAT', label: 'A fixed amount off' },
          ]}
        />
        <Input
          label="Amount (% or ₹)"
          name="value"
          type="number"
          inputMode="numeric"
          min={1}
          step="1"
          defaultValue={coupon ? (flat ? coupon.value / 100 : coupon.value) : undefined}
          required
          hint="A percentage (up to 90) or rupees, by the choice above."
        />
        <Input
          label="Most it can take off (₹, optional)"
          name="maxDiscountRupees"
          type="number"
          inputMode="numeric"
          min={1}
          step="1"
          defaultValue={coupon?.maxDiscount ? coupon.maxDiscount / 100 : undefined}
          hint="For percentage coupons."
        />
        <Input label="Smallest order (₹)" name="minOrderRupees" type="number" inputMode="numeric" min={0} step="1" defaultValue={coupon ? coupon.minOrder / 100 : 0} />
        <div />
        <Input label="Starts (optional)" name="startsOn" type="date" defaultValue={coupon?.startsAt ? istDate(coupon.startsAt) : undefined} />
        <Input label="Last day (optional)" name="endsOn" type="date" defaultValue={coupon?.endsAt ? addDays(istDate(coupon.endsAt), -1) : undefined} />
        <Input label="Total uses (optional)" name="usageLimit" type="number" inputMode="numeric" min={1} step="1" defaultValue={coupon?.usageLimit ?? undefined} />
        <Input label="Uses per customer (optional)" name="perCustomerLimit" type="number" inputMode="numeric" min={1} step="1" defaultValue={coupon?.perCustomerLimit ?? undefined} />
      </div>
      <div className="flex flex-wrap gap-6">
        <Checkbox name="firstOrderOnly" label="First order only" defaultChecked={coupon?.firstOrderOnly ?? false} />
        <Checkbox name="active" label="Can be used" defaultChecked={coupon?.active ?? true} />
      </div>
      <SubmitButton>{coupon ? 'Save changes' : 'Create coupon'}</SubmitButton>
    </ActionForm>
  )
}
