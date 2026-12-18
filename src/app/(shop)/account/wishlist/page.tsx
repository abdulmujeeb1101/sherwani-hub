import { StyleGrid } from '@/components/shop/StyleCard'
import { LinkButton } from '@/components/ui/Button'
import { EmptyState } from '@/components/ui/EmptyState'
import { requireCustomer } from '@/lib/auth/session'
import { wishlistStyleIds } from '@/lib/data/account'
import { listStyles } from '@/lib/data/catalog'

export default async function WishlistPage() {
  const customer = await requireCustomer('/account/wishlist')
  const [ids, styles] = await Promise.all([wishlistStyleIds(customer.id), listStyles({ sort: 'featured' })])
  const saved = styles.filter((s) => ids.includes(s.id))

  return (
    <div className="flex flex-col gap-6">
      <h2 className="text-3xl">Wishlist</h2>
      {saved.length === 0 ? (
        <EmptyState
          title="Nothing saved yet"
          action={
            <LinkButton href="/collections" className="mt-2">
              Browse styles
            </LinkButton>
          }
        >
          Tap the heart on any style to keep it here.
        </EmptyState>
      ) : (
        <StyleGrid styles={saved} />
      )}
    </div>
  )
}
