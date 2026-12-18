// Small colour helpers for the drawn outfits.

function toRgb(hex: string): [number, number, number] {
  const h = hex.replace('#', '')
  const full = h.length === 3 ? h.split('').map((c) => c + c).join('') : h
  if (!/^[0-9a-fA-F]{6}$/.test(full)) return [136, 136, 136]
  return [0, 2, 4].map((i) => parseInt(full.slice(i, i + 2), 16)) as [number, number, number]
}

/** Moves `hex` towards `target` by `amount` (0–1). */
export function mix(hex: string, target: string, amount: number): string {
  const a = toRgb(hex)
  const b = toRgb(target)
  return `#${a.map((v, i) => Math.round(v + (b[i]! - v) * amount).toString(16).padStart(2, '0')).join('')}`
}

export const tint = (hex: string, amount: number) => mix(hex, '#ffffff', amount)
export const shade = (hex: string, amount: number) => mix(hex, '#000000', amount)

/** Perceived brightness, 0 (black) to 1 (white). */
export function brightness(hex: string): number {
  const [r, g, b] = toRgb(hex)
  return (0.299 * r + 0.587 * g + 0.114 * b) / 255
}

/** A short, stable id from any text (same input → same id, so server and browser agree). */
export function hashId(input: string): string {
  let h = 5381
  for (let i = 0; i < input.length; i++) h = ((h << 5) + h + input.charCodeAt(i)) | 0
  return (h >>> 0).toString(36)
}
