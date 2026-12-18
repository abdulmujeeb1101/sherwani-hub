// A price in ₹, plus a rough amount in the visitor's chosen currency (cookie "currency").
import { cookies } from 'next/headers'
import { cn } from '@/lib/cn'
import { formatPrice } from '@/lib/money'
import { getSettings } from '@/lib/settings'

export async function Price({
  paise,
  className,
  prefix,
}: {
  paise: number
  className?: string
  /** e.g. "From" */
  prefix?: string
}) {
  // Cookies first, so a build-time pre-render stops before touching the database.
  const jar = await cookies()
  const settings = await getSettings()
  const { inr, approx } = formatPrice(paise, jar.get('currency')?.value ?? 'INR', settings.currency.rates)
  return (
    <span className={cn('whitespace-nowrap', className)}>
      {prefix && <span className="mr-1 text-ink/70">{prefix}</span>}
      <span className="font-semibold">{inr}</span>
      {approx && <span className="ml-1.5 text-sm font-normal text-ink/65">({approx})</span>}
    </span>
  )
}
