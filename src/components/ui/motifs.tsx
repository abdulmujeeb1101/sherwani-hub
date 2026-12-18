// Royal ornaments: the jaali lattice, the Mughal arch frame, the gold divider and the buta.
import type { CSSProperties, ReactNode } from 'react'
import { cn } from '@/lib/cn'

/** Shared SVG patterns, rendered once in the root layout. */
export function SvgDefs() {
  return (
    <svg aria-hidden width="0" height="0" className="absolute" style={{ color: '#b8913a' }}>
      <defs>
        {/* An eight-point star lattice, like a carved marble screen. */}
        <pattern id="sh-jaali" width="36" height="36" patternUnits="userSpaceOnUse">
          <path
            d="M18 2 L22 14 L34 18 L22 22 L18 34 L14 22 L2 18 L14 14 Z"
            fill="none"
            stroke="currentColor"
            strokeWidth="0.7"
          />
          <circle cx="18" cy="18" r="3.2" fill="none" stroke="currentColor" strokeWidth="0.7" />
          <path
            d="M0 0 L6 6 M36 0 L30 6 M0 36 L6 30 M36 36 L30 30"
            stroke="currentColor"
            strokeWidth="0.7"
          />
        </pattern>
      </defs>
    </svg>
  )
}

/** A faint gold lattice over its parent (which must be `relative`). */
export function JaaliPattern({ className }: { className?: string }) {
  return (
    <svg
      aria-hidden
      className={cn('pointer-events-none absolute inset-0 h-full w-full opacity-20', className)}
    >
      <rect width="100%" height="100%" fill="url(#sh-jaali)" />
    </svg>
  )
}

const ARCH = 'M0 140 L0 48 C0 26 22 10 50 0 C78 10 100 26 100 48 L100 140 Z'
const ARCH_INNER = 'M4 140 L4 49 C4 29 24 14 50 5 C76 14 96 29 96 49 L96 140'
const archMask = `url("data:image/svg+xml;utf8,${encodeURIComponent(
  `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 140' preserveAspectRatio='none'><path d='${ARCH}'/></svg>`,
)}")`
const maskStyle: CSSProperties = {
  maskImage: archMask,
  WebkitMaskImage: archMask,
  maskSize: '100% 100%',
  WebkitMaskSize: '100% 100%',
  maskRepeat: 'no-repeat',
  WebkitMaskRepeat: 'no-repeat',
}

/** Frames its children in a Mughal arch with a double gold outline. */
export function ArchFrame({
  children,
  className,
  onDark = false,
}: {
  children: ReactNode
  className?: string
  /** Use the light gold outline on emerald backgrounds. */
  onDark?: boolean
}) {
  return (
    <div className={cn('relative', className)}>
      <div className="h-full w-full" style={maskStyle}>
        {children}
      </div>
      <svg
        aria-hidden
        viewBox="0 0 100 140"
        preserveAspectRatio="none"
        className={cn(
          'pointer-events-none absolute inset-0 h-full w-full',
          onDark ? 'text-gold-light' : 'text-gold',
        )}
      >
        <path d={ARCH} fill="none" stroke="currentColor" strokeWidth="2" vectorEffect="non-scaling-stroke" />
        <path
          d={ARCH_INNER}
          fill="none"
          stroke="currentColor"
          strokeWidth="1"
          opacity="0.7"
          vectorEffect="non-scaling-stroke"
        />
      </svg>
    </div>
  )
}

/** A thin gold rule with a small diamond in the middle. */
export function GoldDivider({ className }: { className?: string }) {
  return (
    <div role="presentation" className={cn('flex items-center gap-3 text-gold', className)}>
      <span className="h-px flex-1 bg-current opacity-60" />
      <svg width="10" height="10" viewBox="0 0 10 10" aria-hidden>
        <path d="M5 0 L10 5 L5 10 L0 5 Z" fill="currentColor" />
      </svg>
      <span className="h-px flex-1 bg-current opacity-60" />
    </div>
  )
}

/** The paisley (buta) mark. Decorative unless given a label. */
export function Buta({ className, label }: { className?: string; label?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      className={cn('h-6 w-6', className)}
      role={label ? 'img' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
    >
      <path
        d="M12.5 2.2c-4.6 0-8 3.6-8 8.4 0 5.6 4.6 9.6 10.6 11.2-1.8-2.1-2.4-4.1-1.6-6.1 1-2.5 4.3-3.2 4.3-7.1 0-3.6-2.4-6.4-5.3-6.4z"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinejoin="round"
      />
      <path
        d="M11.6 6.6c-1.9.3-3.2 2-3 4 .3 2.4 2.6 3.5 4.5 2.7 1.6-.7 1.9-2.6.9-3.6-.8-.8-2-.6-2.4.3"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.2"
        strokeLinecap="round"
      />
    </svg>
  )
}
