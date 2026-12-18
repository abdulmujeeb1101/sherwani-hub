/**
 * Turns a phone number typed in any common way into E.164 (e.g. "+919876543210"), or null.
 *
 * - Numbers starting with "+" are international: 8–15 digits are accepted as they are.
 * - Otherwise it must be an Indian mobile: 10 digits starting 6–9, optionally written with a
 *   leading 0 or 91 (e.g. "098765 43210", "919876543210").
 */
export function normalizePhone(input: string): string | null {
  const trimmed = input.trim()
  const international = /^\(?\+/.test(trimmed)
  const digits = trimmed.replace(/[\s\-().+]/g, '')
  if (!/^\d+$/.test(digits)) return null

  if (international) {
    if (digits.startsWith('91')) return indianMobile(digits.slice(2))
    return digits.length >= 8 && digits.length <= 15 ? `+${digits}` : null
  }

  if (digits.length === 11 && digits.startsWith('0')) return indianMobile(digits.slice(1))
  if (digits.length === 12 && digits.startsWith('91')) return indianMobile(digits.slice(2))
  return indianMobile(digits)
}

function indianMobile(tenDigits: string): string | null {
  return /^[6-9]\d{9}$/.test(tenDigits) ? `+91${tenDigits}` : null
}
