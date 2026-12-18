import Image from 'next/image'
import Link from 'next/link'
import { GarmentSvg } from '@/components/garment/GarmentSvg'
import { Price } from '@/components/ui/Price'
import { SampleBadge } from '@/components/shop/SampleBadge'
import { WishlistButton } from '@/components/shop/WishlistButton'
import { getCustomer } from '@/lib/auth/session'
import { OCCASIONS } from '@/lib/catalog-routes'
import { wishlistStyleIds } from '@/lib/data/account'
import type { StyleCardData } from '@/lib/data/catalog'

/** `linkTo="design"` opens the style in the design studio instead of its page. */
export type StyleLinkTo = 'style' | 'design'

export function StyleCard({
  style,
  linkTo = 'style',
  saved = false,
}: {
  style: StyleCardData
  linkTo?: StyleLinkTo
  /** Whether the signed-in customer has it in their wishlist. */
  saved?: boolean
}) {
  return (
    <article className="group relative flex flex-col overflow-hidden rounded-xl border border-ink/10 bg-white shadow-royal transition-shadow hover:shadow-lg">
      <div className="relative aspect-[4/5] bg-gradient-to-b from-cream/70 to-ivory">
        {style.image ? (
          <Image src={style.image} alt={style.name} fill sizes="(min-width: 1024px) 25vw, 50vw" className="object-cover" />
        ) : (
          <GarmentSvg spec={style.spec} title={style.name} className="h-full w-full p-3 transition-transform duration-300 group-hover:scale-[1.03]" />
        )}
        {style.isSample && <SampleBadge className="absolute left-3 top-3" />}
      </div>
      <div className="flex flex-1 flex-col gap-1.5 p-4">
        <h3 className="text-xl leading-tight">
          <Link
            href={linkTo === 'design' ? `/design?style=${style.slug}` : `/styles/${style.slug}`}
            className="after:absolute after:inset-0"
          >
            {style.name}
          </Link>
        </h3>
        <p className="text-xs text-ink/65">{style.occasions.map((o) => OCCASIONS[o] ?? o).join(' · ')}</p>
        <p className="mt-auto pt-1 text-ink">
          <Price paise={style.priceFrom} prefix="From" />
        </p>
      </div>
      {/* Above the card-wide link, so the heart gets its own clicks. */}
      <WishlistButton styleId={style.id} styleName={style.name} initialSaved={saved} className="absolute right-3 top-3 z-10" />
    </article>
  )
}

/** A grid of style cards, with hearts filled for the signed-in customer's saved styles. */
export async function StyleGrid({ styles, linkTo }: { styles: StyleCardData[]; linkTo?: StyleLinkTo }) {
  const customer = await getCustomer()
  const saved = customer ? await wishlistStyleIds(customer.id) : []
  return (
    <div className="grid grid-cols-2 gap-4 sm:gap-6 lg:grid-cols-4">
      {styles.map((s) => (
        <StyleCard key={s.id} style={s} linkTo={linkTo} saved={saved.includes(s.id)} />
      ))}
    </div>
  )
}
