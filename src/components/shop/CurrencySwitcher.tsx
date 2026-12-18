'use client'
import { useRouter } from 'next/navigation'
import { useTransition } from 'react'
import { setCurrency } from '@/actions/preferences'

const OPTIONS = ['INR', 'USD', 'GBP', 'AED', 'CAD', 'EUR'] as const

/** Lets visitors abroad see rough prices in their currency. Payment is always in ₹. */
export function CurrencySwitcher({ current }: { current: string }) {
  const router = useRouter()
  const [pending, startTransition] = useTransition()
  return (
    <label className="flex shrink-0 items-center gap-1.5">
      <span className="sr-only">Show prices in</span>
      <select
        value={OPTIONS.includes(current as (typeof OPTIONS)[number]) ? current : 'INR'}
        disabled={pending}
        onChange={(e) => {
          const value = e.target.value
          startTransition(async () => {
            await setCurrency(value)
            router.refresh()
          })
        }}
        className="rounded border border-emerald-deep/20 bg-transparent px-1.5 py-0.5 text-xs font-semibold text-emerald-deep"
      >
        {OPTIONS.map((c) => (
          <option key={c} value={c}>
            {c === 'INR' ? '₹ INR' : c}
          </option>
        ))}
      </select>
    </label>
  )
}
