// Money is always whole paise (integers). These helpers round and format it for people.

const inr = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  maximumFractionDigits: 0,
  minimumFractionDigits: 0,
})

/** ₹ in whole rupees with Indian digit grouping, e.g. 2857500 → "₹28,575". */
export function formatINR(paise: number): string {
  return inr.format(paise / 100)
}

/** Rounds paise to the nearest whole rupee (halves round up), e.g. 1066650 → 1066700. */
export function roundToRupee(paise: number): number {
  return Math.round(paise / 100) * 100
}

/**
 * An amount staff typed in rupees, as paise, only if it is a whole number of rupees above zero
 * ("4000" → 400000). Anything else ("4000.50", "4,000", "", "-5") is null, so a typo is refused
 * instead of being rounded into a different amount.
 */
export function wholeRupeesToPaise(value: FormDataEntryValue | null): number | null {
  const text = typeof value === 'string' ? value.trim() : ''
  if (!/^\d{1,9}$/.test(text)) return null
  const rupees = Number(text)
  return rupees > 0 ? rupees * 100 : null
}

export type DisplayCurrency = 'USD' | 'GBP' | 'AED' | 'CAD' | 'EUR'
export const DISPLAY_CURRENCIES: DisplayCurrency[] = ['USD', 'GBP', 'AED', 'CAD', 'EUR']

/**
 * A price as the visitor sees it: always ₹, plus a rough amount in the currency they picked
 * (null when they use ₹ or picked something unknown).
 */
export function formatPrice(
  paise: number,
  currency: string,
  rates: Partial<Record<DisplayCurrency, number>>,
): { inr: string; approx: string | null } {
  const known = (DISPLAY_CURRENCIES as string[]).includes(currency) && rates[currency as DisplayCurrency]
  return {
    inr: formatINR(paise),
    approx: known ? convertForDisplay(paise, currency as DisplayCurrency, rates) : null,
  }
}

/**
 * A rough price in another currency for visitors abroad, e.g. "≈ $337".
 * `rates` holds units of that currency per ₹1 (set by staff). Customers are always charged in ₹.
 */
export function convertForDisplay(
  paise: number,
  currency: DisplayCurrency,
  rates: Partial<Record<DisplayCurrency, number>>,
): string {
  const rate = rates[currency]
  if (rate === undefined) throw new Error(`No exchange rate set for ${currency}`)
  const amount = (paise / 100) * rate
  const formatted = new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency,
    maximumFractionDigits: 0,
    minimumFractionDigits: 0,
  }).format(amount)
  return `≈ ${formatted}`
}
