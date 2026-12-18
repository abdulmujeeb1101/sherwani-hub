import { Pencil, Share2, Trash2 } from 'lucide-react'
import { removeSavedDesign } from '@/actions/account'
import { GarmentSvg } from '@/components/garment/GarmentSvg'
import { defaultSpec } from '@/components/garment/spec'
import { LinkButton } from '@/components/ui/Button'
import { ConfirmSubmit } from '@/components/ui/ConfirmSubmit'
import { EmptyState } from '@/components/ui/EmptyState'
import { requireCustomer } from '@/lib/auth/session'
import { listSavedDesigns } from '@/lib/data/account'
import { quoteDesign } from '@/lib/data/studio'
import { DesignConfigSchema } from '@/lib/domain/types'
import { formatINR } from '@/lib/money'

export default async function SavedDesignsPage() {
  const customer = await requireCustomer('/account/designs')
  const rows = await listSavedDesigns(customer.id)
  const designs = await Promise.all(
    rows.map(async (row) => {
      const parsed = DesignConfigSchema.safeParse(row.design)
      const quote = parsed.success ? await quoteDesign(parsed.data) : null
      return {
        row,
        spec: quote?.ok ? quote.spec : parsed.success ? defaultSpec(parsed.data.garmentType) : null,
        price: quote?.ok ? quote.price.total : null,
      }
    }),
  )

  return (
    <div className="flex flex-col gap-6">
      <h2 className="text-3xl">Saved designs</h2>
      {designs.length === 0 ? (
        <EmptyState
          title="No saved designs yet"
          action={
            <LinkButton href="/design" className="mt-2">
              Open the design studio
            </LinkButton>
          }
        >
          Press Save in the design studio to keep a design here and get a link to share it.
        </EmptyState>
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {designs.map(({ row, spec, price }) => (
            <li key={row.id} className="flex flex-col rounded-xl border border-ink/10 bg-white p-4">
              <div className="flex h-56 items-center justify-center rounded-t-full bg-[radial-gradient(circle_at_50%_35%,#fbf7ee,#efe6d2_75%)]">
                {spec && <GarmentSvg spec={spec} title={row.title} className="h-full w-full p-4" />}
              </div>
              <h3 className="mt-3 text-xl">{row.title}</h3>
              <p className="text-sm text-ink/70">
                {price !== null ? `${formatINR(price)} today` : 'Some choices are no longer available'}
              </p>
              <div className="mt-3 flex flex-wrap gap-1">
                <LinkButton href={`/design?saved=${row.shareToken}`} variant="ghost" size="sm" className="-ml-3">
                  <Pencil className="h-4 w-4" aria-hidden /> Open
                </LinkButton>
                <LinkButton href={`/design/s/${row.shareToken}`} variant="ghost" size="sm">
                  <Share2 className="h-4 w-4" aria-hidden /> Share page
                </LinkButton>
                <form action={removeSavedDesign.bind(null, row.id)}>
                  <ConfirmSubmit message={`Delete "${row.title}"? Its share link will stop working.`}>
                    <Trash2 className="h-4 w-4" aria-hidden /> Delete
                  </ConfirmSubmit>
                </form>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
