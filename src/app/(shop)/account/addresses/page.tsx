import { Pencil, Trash2 } from 'lucide-react'
import { removeAddress } from '@/actions/account'
import { AddressForm } from '@/components/account/AddressForm'
import { Badge } from '@/components/ui/Badge'
import { LinkButton } from '@/components/ui/Button'
import { ConfirmSubmit } from '@/components/ui/ConfirmSubmit'
import { requireCustomer } from '@/lib/auth/session'
import { listAddresses } from '@/lib/data/account'
import { countryName } from '@/lib/places'

export default async function AddressesPage({ searchParams }: PageProps<'/account/addresses'>) {
  const customer = await requireCustomer('/account/addresses')
  const { edit } = await searchParams
  const addresses = await listAddresses(customer.id)
  const editing = typeof edit === 'string' ? addresses.find((a) => a.id === edit) : undefined

  return (
    <div className="flex flex-col gap-10">
      <section>
        <h2 className="text-3xl">Your addresses</h2>
        {addresses.length === 0 ? (
          <p className="mt-3 text-ink/75">No addresses yet. Add one for courier delivery.</p>
        ) : (
          <ul className="mt-4 grid gap-4 md:grid-cols-2">
            {addresses.map((a) => (
              <li key={a.id} className="rounded-xl border border-ink/10 bg-white p-5 text-sm">
                <div className="flex items-center gap-2">
                  <h3 className="text-xl">{a.label}</h3>
                  {a.isDefault && <Badge tone="emerald">Used first</Badge>}
                </div>
                <address className="mt-2 not-italic leading-relaxed text-ink/80">
                  {a.name}
                  <br />
                  {a.line1}
                  {a.line2 && (
                    <>
                      <br />
                      {a.line2}
                    </>
                  )}
                  <br />
                  {a.city}
                  {a.state && `, ${a.state}`} {a.postalCode}
                  <br />
                  {countryName(a.country)} · {a.phone}
                </address>
                <div className="mt-3 flex gap-2">
                  <LinkButton href={`/account/addresses?edit=${a.id}#form`} variant="ghost" size="sm" className="-ml-3">
                    <Pencil className="h-4 w-4" aria-hidden /> Edit
                  </LinkButton>
                  <form action={removeAddress.bind(null, a.id)}>
                    <ConfirmSubmit message={`Delete the address "${a.label}"?`}>
                      <Trash2 className="h-4 w-4" aria-hidden /> Delete
                    </ConfirmSubmit>
                  </form>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section id="form" className="rounded-xl border border-ink/10 bg-white p-5 sm:p-6">
        <h2 className="text-3xl">{editing ? `Edit ${editing.label}` : 'Add an address'}</h2>
        <div className="mt-5">
          <AddressForm key={editing?.id ?? `new-${addresses.length}`} initial={editing} />
        </div>
      </section>
    </div>
  )
}
