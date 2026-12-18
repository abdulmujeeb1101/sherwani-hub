'use client'
// Add or edit a delivery address, in India (state + PIN) or abroad.
import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { saveAddressForm } from '@/actions/account'
import { Button } from '@/components/ui/Button'
import { Checkbox } from '@/components/ui/Checkbox'
import { Input } from '@/components/ui/Input'
import { Select } from '@/components/ui/Select'
import { toast } from '@/components/ui/Toast'
import { COUNTRIES, INDIAN_STATES } from '@/lib/places'

export type AddressForForm = {
  id: string
  label: string
  name: string
  phone: string
  line1: string
  line2: string | null
  city: string
  state: string
  stateCode: string
  postalCode: string
  country: string
  isDefault: boolean
}

export function AddressForm({
  initial,
  defaultCountry = 'IN',
  onSaved,
}: {
  initial?: AddressForForm
  defaultCountry?: string
  /** Used inside checkout: called after saving instead of going back to the address list. */
  onSaved?: () => void
}) {
  const router = useRouter()
  const [form, setForm] = useState({
    label: initial?.label ?? 'Home',
    name: initial?.name ?? '',
    phone: initial?.phone ?? '',
    line1: initial?.line1 ?? '',
    line2: initial?.line2 ?? '',
    city: initial?.city ?? '',
    country: initial?.country ?? defaultCountry,
    stateCode: initial?.country === 'IN' ? initial.stateCode : '',
    state: initial && initial.country !== 'IN' ? initial.state : '',
    postalCode: initial?.postalCode ?? '',
    isDefault: initial?.isDefault ?? false,
  })
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [saving, startSaving] = useTransition()
  const india = form.country === 'IN'
  const set = (key: keyof typeof form) => (e: { target: { value: string } }) => setForm({ ...form, [key]: e.target.value })

  function save() {
    startSaving(async () => {
      const result = await saveAddressForm({
        id: initial?.id,
        ...form,
        line2: form.line2 || undefined,
        stateCode: india ? form.stateCode : undefined,
        state: india ? undefined : form.state,
      })
      if (result.ok) {
        toast('Address saved')
        setErrors({})
        if (onSaved) onSaved()
        else router.push('/account/addresses')
      } else {
        setErrors(result.errors)
      }
    })
  }

  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <Input label="Label" name="label" placeholder="Home, Office…" maxLength={30} value={form.label} onChange={set('label')} error={errors.label} />
      <Select
        label="Country"
        name="country"
        value={form.country}
        onChange={set('country')}
        options={[{ value: 'IN', label: 'India' }, ...COUNTRIES.map((c) => ({ value: c.code, label: c.name }))]}
        error={errors.country}
      />
      <Input label="Full name" name="addrName" autoComplete="name" maxLength={80} value={form.name} onChange={set('name')} error={errors.name} />
      <Input
        label="Phone"
        name="addrPhone"
        type="tel"
        autoComplete="tel"
        hint={india ? undefined : 'With the country code, e.g. +1 415 555 0123'}
        value={form.phone}
        onChange={set('phone')}
        error={errors.phone}
      />
      <Input className="sm:col-span-2" label="Address" name="line1" autoComplete="address-line1" maxLength={120} value={form.line1} onChange={set('line1')} error={errors.line1} />
      <Input className="sm:col-span-2" label="Area, landmark (optional)" name="line2" autoComplete="address-line2" maxLength={120} value={form.line2} onChange={set('line2')} />
      <Input label="City" name="city" autoComplete="address-level2" maxLength={60} value={form.city} onChange={set('city')} error={errors.city} />
      {india ? (
        <Select
          label="State"
          name="stateCode"
          value={form.stateCode}
          onChange={set('stateCode')}
          options={[{ value: '', label: 'Choose the state' }, ...INDIAN_STATES.map((s) => ({ value: s.code, label: s.name }))]}
          error={errors.stateCode}
        />
      ) : (
        <Input label="State or region" name="state" autoComplete="address-level1" maxLength={60} value={form.state} onChange={set('state')} error={errors.state} />
      )}
      <Input
        label={india ? 'PIN code' : 'Postal code'}
        name="postalCode"
        autoComplete="postal-code"
        inputMode={india ? 'numeric' : 'text'}
        maxLength={12}
        value={form.postalCode}
        onChange={set('postalCode')}
        error={errors.postalCode}
      />
      <div className="flex items-end pb-2">
        <Checkbox name="isDefault" label="Use this address first" checked={form.isDefault} onChange={(e) => setForm({ ...form, isDefault: e.target.checked })} />
      </div>
      {errors.form && <p className="text-sm text-maroon sm:col-span-2" role="alert">{errors.form}</p>}
      <div className="flex flex-wrap gap-3 sm:col-span-2">
        <Button size="lg" onClick={save} disabled={saving}>
          {saving ? 'Saving…' : 'Save address'}
        </Button>
        {initial && (
          <Button size="lg" variant="ghost" onClick={() => router.push('/account/addresses')}>
            Cancel
          </Button>
        )}
      </div>
    </div>
  )
}
