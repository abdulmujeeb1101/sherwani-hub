import Link from 'next/link'
import { CalendarCheck, Package, Pencil, Trash2 } from 'lucide-react'
import { removeMeasurements } from '@/actions/account'
import { MeasurementForm, type ProfileForForm } from '@/components/account/MeasurementForm'
import { MeasureGuide } from '@/components/shop/MeasureGuide'
import { Badge } from '@/components/ui/Badge'
import { LinkButton } from '@/components/ui/Button'
import { ConfirmSubmit } from '@/components/ui/ConfirmSubmit'
import { requireCustomer } from '@/lib/auth/session'
import { listMeasurementProfiles } from '@/lib/data/account'
import { fromCm, isLengthField, type MeasurementField, type Unit } from '@/lib/domain/measurements'
import { MEASUREMENT_LABELS, unitLabel } from '@/lib/measure-guide'
import { getSettings } from '@/lib/settings'

const KEY_FIELDS: MeasurementField[] = ['chest', 'waist', 'shoulder', 'sleeve', 'garment_length']

const SOURCE_LABELS = {
  ENTERED: 'Entered by you',
  STANDARD_SIZE: 'Standard size',
  ESTIMATE: 'Estimate: confirmed at trial',
  SHOP_MEASURED: 'Measured at the shop',
} as const

export default async function MeasurementsPage({ searchParams }: PageProps<'/account/measurements'>) {
  const customer = await requireCustomer('/account/measurements')
  const { edit } = await searchParams
  const [profiles, settings] = await Promise.all([listMeasurementProfiles(customer.id), getSettings()])
  const editing = typeof edit === 'string' ? profiles.find((p) => p.id === edit) : undefined

  return (
    <div className="flex flex-col gap-10">
      <section>
        <h2 className="text-3xl">Your measurements</h2>
        {profiles.length === 0 ? (
          <p className="mt-3 text-ink/75">None yet. Add them below, or visit us and we measure you.</p>
        ) : (
          <ul className="mt-4 grid gap-4 md:grid-cols-2">
            {profiles.map((p) => {
              const values = (p.values ?? {}) as Record<string, number>
              const unit = (p.unit === 'cm' ? 'cm' : 'in') as Unit
              return (
                <li key={p.id} className="rounded-xl border border-ink/10 bg-white p-5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-2xl">
                      {p.name}
                      {p.relation && <span className="ml-2 text-base text-ink/60">{p.relation}</span>}
                    </h3>
                    <Badge tone={p.source === 'SHOP_MEASURED' ? 'emerald' : p.source === 'ESTIMATE' ? 'gold' : 'neutral'}>
                      {SOURCE_LABELS[p.source]}
                      {p.source === 'STANDARD_SIZE' && p.standardSize ? ` ${p.standardSize}` : ''}
                    </Badge>
                  </div>
                  <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-1 text-sm">
                    {KEY_FIELDS.filter((f) => values[f] !== undefined).map((f) => (
                      <div key={f} className="contents">
                        <dt className="text-ink/65">{MEASUREMENT_LABELS[f]}</dt>
                        <dd>
                          {isLengthField(f) ? fromCm(values[f]!, unit) : values[f]} {unitLabel(f, unit)}
                        </dd>
                      </div>
                    ))}
                  </dl>
                  <div className="mt-3 flex gap-2">
                    <LinkButton href={`/account/measurements?edit=${p.id}#form`} variant="ghost" size="sm" className="-ml-3">
                      <Pencil className="h-4 w-4" aria-hidden /> Edit
                    </LinkButton>
                    <form action={removeMeasurements.bind(null, p.id)}>
                      <ConfirmSubmit message={`Delete the measurements for ${p.name}?`}>
                        <Trash2 className="h-4 w-4" aria-hidden /> Delete
                      </ConfirmSubmit>
                    </form>
                  </div>
                </li>
              )
            })}
          </ul>
        )}
      </section>

      <section id="form" className="rounded-xl border border-ink/10 bg-white p-5 sm:p-6">
        <h2 className="text-3xl">{editing ? `Edit ${editing.name}` : 'Add measurements'}</h2>
        {editing?.source === 'SHOP_MEASURED' && (
          <p className="mt-2 text-sm text-ink/75">We took these at the shop. If you change the numbers, we check them again at your trial.</p>
        )}
        <div className="mt-5">
          {/* A new key after each save starts an empty form for the next person. */}
          <MeasurementForm key={editing?.id ?? `new-${profiles.length}`} initial={editing ? toForm(editing) : undefined} />
        </div>
      </section>

      <section className="grid gap-4 md:grid-cols-2">
        <div className="rounded-xl border border-ink/10 bg-white p-5">
          <CalendarCheck className="h-6 w-6 text-emerald" aria-hidden />
          <h3 className="mt-2 text-2xl">Be measured at the shop</h3>
          <p className="mt-1 text-sm text-ink/75">Book a visit at the shop or at home. It takes about 20 minutes.</p>
          <LinkButton href="/book?type=MEASUREMENT" variant="outline" className="mt-4">
            Book a measurement visit
          </LinkButton>
        </div>
        <div className="rounded-xl border border-ink/10 bg-white p-5">
          <Package className="h-6 w-6 text-emerald" aria-hidden />
          <h3 className="mt-2 text-2xl">Send us an outfit that fits</h3>
          <p className="mt-1 text-sm text-ink/75">
            Courier a kurta or sherwani that fits you well, with your phone number inside. We copy its measurements and
            send it back with your order. Address: {settings.shop.addressLines.join(', ')}.
          </p>
          <p className="mt-2 text-sm">
            Questions?{' '}
            <Link href="/contact" className="font-semibold text-emerald underline">
              Contact us
            </Link>
          </p>
        </div>
      </section>

      <section>
        <h2 className="text-3xl">How to measure</h2>
        <div className="mt-4">
          <MeasureGuide />
        </div>
      </section>
    </div>
  )
}

function toForm(p: Awaited<ReturnType<typeof listMeasurementProfiles>>[number]): ProfileForForm {
  return {
    id: p.id,
    name: p.name,
    relation: p.relation,
    unit: p.unit === 'cm' ? 'cm' : 'in',
    values: (p.values ?? {}) as Record<string, number>,
    body: (p.body ?? {}) as ProfileForForm['body'],
    source: p.source,
    standardSize: p.standardSize,
  }
}
