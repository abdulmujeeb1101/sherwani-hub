// What a tailor needs to make one outfit: the design choices, fabric, measurements and notes.
// Shared by the workshop phone page and the printed job card. It only ever gets a TailorItem,
// which has no customer contact details or money.
import type { TailorItem } from '@/lib/data/production'
import { MEASUREMENT_FIELDS, type MeasurementField } from '@/lib/domain/measurements'
import { MEASUREMENT_LABELS } from '@/lib/measure-guide'
import { cn } from '@/lib/cn'

const STATUS: Record<TailorItem['measurementStatus'], string> = {
  PENDING: 'Not confirmed yet',
  STANDARD_SIZE: 'Standard size',
  ESTIMATE: 'Estimate: confirm at the trial',
  CONFIRMED: 'Confirmed',
  NOT_NEEDED: 'Not needed',
}

function showMeasurement(field: MeasurementField, value: number): string {
  if (field === 'weight_kg') return `${value} kg`
  if (field === 'foot_size') return String(value)
  return `${value} cm · ${(value / 2.54).toFixed(1)} in`
}

export function TailorItemDetails({ item, compact = false }: { item: TailorItem; compact?: boolean }) {
  const measurements: [MeasurementField, number][] = []
  for (const f of MEASUREMENT_FIELDS) {
    const v = item.measurements?.[f]
    if (typeof v === 'number') measurements.push([f, v])
  }
  const heading = cn('font-sans font-semibold uppercase tracking-wide text-ink/70', compact ? 'text-xs' : 'text-sm')

  return (
    <div className={cn('grid gap-6', compact ? 'grid-cols-2 gap-4 text-xs' : 'sm:grid-cols-2')}>
      <section>
        <h2 className={heading}>Design</h2>
        <dl className="mt-2 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1">
          <dt className="text-ink/65">Fabric</dt>
          <dd className="flex items-center gap-2">
            {item.fabric === 'OWN' ? (
              "Customer's own fabric"
            ) : item.fabric ? (
              <>
                <span aria-hidden className="inline-block h-3.5 w-3.5 rounded-full ring-1 ring-ink/20" style={{ backgroundColor: item.fabric.colourHex }} />
                {item.fabric.name}
              </>
            ) : (
              '—'
            )}
          </dd>
          {item.design.map((d) => (
            <div key={d.label} className="contents">
              <dt className="text-ink/65">{d.label}</dt>
              <dd>{d.value}</dd>
            </div>
          ))}
        </dl>
        {item.quoteNote && (
          <p className="mt-3 whitespace-pre-line rounded-md bg-cream/70 p-3">
            <span className="font-semibold">Brief: </span>
            {item.quoteNote}
          </p>
        )}
      </section>

      <section>
        <h2 className={heading}>Measurements</h2>
        <p className={cn('mt-1 font-semibold', item.measurementStatus === 'CONFIRMED' ? 'text-emerald-deep' : 'text-maroon')}>
          {STATUS[item.measurementStatus]}
        </p>
        {measurements.length > 0 ? (
          <dl className="mt-2 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1">
            {measurements.map(([f, v]) => (
              <div key={f} className="contents">
                <dt className="text-ink/65">{MEASUREMENT_LABELS[f]}</dt>
                <dd className="tabular-nums">{showMeasurement(f, v)}</dd>
              </div>
            ))}
          </dl>
        ) : (
          <p className="mt-2 text-ink/65">No numbers on this outfit.</p>
        )}
      </section>
    </div>
  )
}
