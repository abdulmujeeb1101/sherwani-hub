// Add-ons: safa (with kalgi), stole, mojari, mala, brooch, pocket square.
import { brightness, shade } from '@/components/garment/colour'
import { mirrorPath, pointsAlong } from '@/components/garment/geometry'
import type { RenderSpec } from '@/components/garment/spec'

/** A safa that stands out against the outfit: gold on dark fabric, maroon on light. */
const safaHex = (fabric: string) => (brightness(fabric) < 0.45 ? '#e6c877' : '#7a1f2b')

function Safa({ hex, kalgi }: { hex: string; kalgi: boolean }) {
  const line = shade(hex, 0.3)
  return (
    <g data-layer="addon-SAFA">
      <path d="M170 68 C164 40 182 24 200 24 C218 24 236 40 230 68 C218 60 182 60 170 68 Z" fill={hex} stroke={line} />
      <path d="M172 58 C186 44 214 40 228 52" fill="none" stroke={line} />
      <path d="M171 47 C190 36 212 34 226 40" fill="none" stroke={line} />
      {/* the tail falling at the side */}
      <path d="M226 48 C240 54 246 70 242 92 L234 90 C237 74 232 62 222 56 Z" fill={hex} stroke={line} />
      {kalgi && (
        <g data-layer="addon-KALGI">
          <path d="M200 30 C196 16 202 6 208 2 C206 12 208 20 204 30 Z" fill="#faf7f0" stroke="#d8d0c0" />
          <circle cx="200" cy="32" r="3.2" fill="#d4af37" stroke="#8c6a2f" />
          <circle cx="200" cy="32" r="1.4" fill="#0f6b4f" />
        </g>
      )}
    </g>
  )
}

function Stole({ fabric }: { fabric: string }) {
  const hex = brightness(fabric) < 0.45 ? '#efe0b8' : shade(fabric, 0.22)
  const line = shade(hex, 0.25)
  return (
    <g data-layer="addon-STOLE">
      <path d="M138 116 L166 108 L264 318 L240 334 Z" fill={hex} stroke={line} />
      <path d="M144 118 L246 328" stroke="#d4af37" strokeWidth="1.2" />
      <path d="M161 112 L258 320" stroke="#d4af37" strokeWidth="1.2" />
      {pointsAlong(241, 336, 265, 320, 6).map((p) => (
        <path key={p.x} d={`M${p.x} ${p.y} l1.5 7`} stroke={line} strokeWidth="1" />
      ))}
    </g>
  )
}

function Mojari() {
  const left = 'M162 552 L194 552 C196 562 190 568 176 568 C166 568 158 566 154 560 C152 556 156 552 162 552 Z'
  const toe = 'M154 560 C148 556 146 550 150 546'
  return (
    <g data-layer="addon-MOJARI" fill="#c9a54b" stroke="#8c6a2f">
      <path d={left} />
      <path d={mirrorPath(left)} />
      <path d={toe} fill="none" />
      <path d={mirrorPath(toe)} fill="none" />
      <g fill="#7a1f2b" stroke="none">
        {[166, 174, 182].map((x) => (
          <circle key={x} cx={x} cy={559} r={1.1} />
        ))}
        {[218, 226, 234].map((x) => (
          <circle key={x} cx={x} cy={559} r={1.1} />
        ))}
      </g>
    </g>
  )
}

function Mala() {
  // Pearls along a curve from one side of the neck, down to the chest and back up.
  const beads = Array.from({ length: 17 }, (_, i) => {
    const t = i / 16
    const x = (1 - t) ** 2 * 186 + 2 * (1 - t) * t * 200 + t ** 2 * 214
    const y = (1 - t) ** 2 * 112 + 2 * (1 - t) * t * 236 + t ** 2 * 112
    return { x, y }
  })
  return (
    <g data-layer="addon-MALA">
      {beads.map((b) => (
        <circle key={`${b.x}-${b.y}`} cx={b.x} cy={b.y} r={2.3} fill="#f7f1e1" stroke="#cfc4ab" strokeWidth="0.6" />
      ))}
      <circle cx="200" cy="182" r="4" fill="#d4af37" stroke="#8c6a2f" />
      <circle cx="200" cy="182" r="1.8" fill="#7a1f2b" />
    </g>
  )
}

function Brooch() {
  return (
    <g data-layer="addon-BROOCH">
      <circle cx="166" cy="160" r="7" fill="#d4af37" stroke="#8c6a2f" />
      <circle cx="166" cy="160" r="3.2" fill="#0f6b4f" />
      {pointsAlong(0, 0, 315, 0, 8).map((p) => {
        const a = (p.x * Math.PI) / 180
        return <circle key={p.x} cx={166 + Math.cos(a) * 9.5} cy={160 + Math.sin(a) * 9.5} r={1.3} fill="#f7f1e1" />
      })}
    </g>
  )
}

function PocketSquare() {
  return (
    <g data-layer="addon-POCKET_SQUARE">
      <path d="M150 178 L172 178" stroke="#00000055" />
      <path d="M154 178 L158 166 L162 178 Z" fill="#faf7f0" stroke="#d8d0c0" />
      <path d="M160 178 L165 168 L169 178 Z" fill="#e6c877" stroke="#b8913a" />
    </g>
  )
}

/** Add-ons that sit on the body (drawn before the head-wear). */
export function BodyAddOns({ spec }: { spec: RenderSpec }) {
  const has = (code: string) => spec.addOns.includes(code)
  return (
    <>
      {has('MOJARI') && <Mojari />}
      {has('STOLE') && <Stole fabric={spec.fabricHex} />}
      {has('MALA') && <Mala />}
      {has('BROOCH') && <Brooch />}
      {has('POCKET_SQUARE') && <PocketSquare />}
    </>
  )
}

export function HeadAddOns({ spec }: { spec: RenderSpec }) {
  if (!spec.addOns.includes('SAFA')) return null
  return <Safa hex={safaHex(spec.fabricHex)} kalgi={spec.addOns.includes('KALGI')} />
}
