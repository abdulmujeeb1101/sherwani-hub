import type { Metadata } from 'next'
import Image from 'next/image'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { CalendarCheck, Clock, MessageCircle, Share2 } from 'lucide-react'
import { GarmentSvg } from '@/components/garment/GarmentSvg'
import { FabricSwatch } from '@/components/shop/FabricSwatch'
import { JsonLd } from '@/components/shop/JsonLd'
import { ReviewList, Stars } from '@/components/shop/ReviewList'
import { SampleBadge } from '@/components/shop/SampleBadge'
import { WishlistButton } from '@/components/shop/WishlistButton'
import { whatsappLink } from '@/components/shop/nav'
import { LinkButton } from '@/components/ui/Button'
import { ArchFrame, GoldDivider } from '@/components/ui/motifs'
import { Price } from '@/components/ui/Price'
import { getCustomer } from '@/lib/auth/session'
import { GARMENT_PLURALS, OCCASIONS, slugForGarment } from '@/lib/catalog-routes'
import { wishlistStyleIds } from '@/lib/data/account'
import { getStyle } from '@/lib/data/catalog'
import { formatINR } from '@/lib/money'
import { getSettings } from '@/lib/settings'

export async function generateMetadata({ params }: PageProps<'/styles/[slug]'>): Promise<Metadata> {
  const style = await getStyle((await params).slug)
  if (!style) return {}
  return { title: style.seoTitle ?? style.name, description: style.seoDescription ?? style.description }
}

export default async function StylePage({ params }: PageProps<'/styles/[slug]'>) {
  const customer = await getCustomer()
  const [style, settings, wished] = await Promise.all([
    getStyle((await params).slug),
    getSettings(),
    customer ? wishlistStyleIds(customer.id) : ([] as string[]),
  ])
  if (!style) notFound()
  const { shop } = settings
  const pageUrl = `${process.env.APP_URL ?? 'http://localhost:3000'}/styles/${style.slug}`
  const rating = style.reviews.length
    ? style.reviews.reduce((s, r) => s + r.rating, 0) / style.reviews.length
    : null

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6">
      <JsonLd
        data={{
          '@context': 'https://schema.org',
          '@type': 'Product',
          name: style.name,
          description: style.description,
          brand: { '@type': 'Brand', name: shop.name },
          offers: {
            '@type': 'Offer',
            priceCurrency: 'INR',
            price: (style.priceFrom / 100).toFixed(0),
            availability: 'https://schema.org/PreOrder',
            url: pageUrl,
          },
        }}
      />
      <JsonLd
        data={{
          '@context': 'https://schema.org',
          '@type': 'BreadcrumbList',
          itemListElement: [
            { '@type': 'ListItem', position: 1, name: 'Collections', item: '/collections' },
            { '@type': 'ListItem', position: 2, name: GARMENT_PLURALS[style.garmentType], item: `/collections/${slugForGarment(style.garmentType)}` },
            { '@type': 'ListItem', position: 3, name: style.name },
          ],
        }}
      />

      <nav aria-label="Breadcrumb" className="text-sm text-ink/70">
        <Link href="/collections" className="hover:text-emerald">
          Collections
        </Link>{' '}
        /{' '}
        <Link href={`/collections/${slugForGarment(style.garmentType)}`} className="hover:text-emerald">
          {GARMENT_PLURALS[style.garmentType]}
        </Link>
      </nav>

      <div className="mt-6 grid gap-10 lg:grid-cols-2">
        <div className="flex flex-col gap-4">
          <ArchFrame className="mx-auto aspect-[5/7] w-full max-w-md">
            <div className="relative h-full w-full bg-[radial-gradient(circle_at_50%_35%,#fbf7ee,#efe6d2_75%)]">
              {style.images[0] ? (
                <Image src={style.images[0].url} alt={style.images[0].alt} fill sizes="(min-width:1024px) 40vw, 90vw" className="object-cover" priority />
              ) : (
                <GarmentSvg spec={style.spec} title={style.name} className="h-full w-full p-8" />
              )}
            </div>
          </ArchFrame>
          {style.images.length > 1 && (
            <ul className="flex gap-2 overflow-x-auto">
              {style.images.map((img) => (
                <li key={img.url} className="relative h-24 w-20 shrink-0 overflow-hidden rounded-md border border-ink/10">
                  <Image src={img.url} alt={img.alt} fill sizes="80px" className="object-cover" />
                </li>
              ))}
            </ul>
          )}
          {!style.images.length && (
            <p className="text-center text-xs text-ink/60">Drawing of the design. Photos of real outfits are added by the shop.</p>
          )}
        </div>

        <div>
          <div className="flex flex-wrap items-center gap-2">
            {style.occasions.map((o) => (
              <Link key={o} href={`/occasions/${o}`} className="rounded-full bg-cream px-3 py-1 text-xs font-semibold text-emerald-deep hover:bg-gold-light/40">
                {OCCASIONS[o] ?? o}
              </Link>
            ))}
            {style.isSample && <SampleBadge />}
          </div>
          <h1 className="mt-3 text-4xl leading-tight sm:text-5xl">{style.name}</h1>
          {rating !== null && (
            <p className="mt-2 flex items-center gap-2 text-sm text-ink/75">
              <Stars rating={Math.round(rating)} /> {style.reviews.length} review{style.reviews.length === 1 ? '' : 's'}
            </p>
          )}
          <p className="mt-4 text-2xl text-ink">
            <Price paise={style.priceFrom} prefix="From" />
          </p>
          <p className="mt-1 text-xs text-ink/65">With the fabric and choices shown. Prices include GST.</p>
          <p className="mt-5 text-ink/85">{style.description}</p>

          <ul className="mt-6 flex flex-col gap-2 text-sm">
            <li className="flex items-center gap-2">
              <Clock className="h-4 w-4 text-emerald" aria-hidden /> Made in about {style.makingDays} days, plus a trial
            </li>
            <li className="flex items-center gap-2">
              <CalendarCheck className="h-4 w-4 text-emerald" aria-hidden /> Pay {settings.payments.advancePercent}% to start, the rest when it&apos;s ready
            </li>
          </ul>

          <div className="mt-8 flex flex-wrap gap-3">
            <LinkButton href={`/design?style=${style.slug}`} size="lg">
              Customise this style
            </LinkButton>
            <LinkButton href="/book" variant="outline" size="lg">
              Book a visit
            </LinkButton>
          </div>
          <div className="mt-4 flex flex-wrap gap-4 text-sm font-semibold">
            <WishlistButton styleId={style.id} styleName={style.name} initialSaved={wished.includes(style.id)} variant="button" />
            <a
              href={whatsappLink(shop.whatsapp, `Hello ${shop.name}, I'd like to know more about the ${style.name}: ${pageUrl}`)}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-1.5 text-emerald hover:underline"
            >
              <MessageCircle className="h-4 w-4" aria-hidden /> Ask on WhatsApp
            </a>
            <a
              href={`https://wa.me/?text=${encodeURIComponent(`${style.name} — ${pageUrl}`)}`}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-1.5 text-emerald hover:underline"
            >
              <Share2 className="h-4 w-4" aria-hidden /> Share on WhatsApp
            </a>
          </div>

          <GoldDivider className="my-8" />

          <h2 className="text-2xl">The design</h2>
          <dl className="mt-3 grid grid-cols-2 gap-x-6 gap-y-2 text-sm">
            {style.fabric && (
              <>
                <dt className="text-ink/65">Fabric</dt>
                <dd className="flex items-center gap-2">
                  <FabricSwatch hex={style.fabric.colourHex} texture={style.fabric.texture} label={style.fabric.name} className="h-5 w-5 rounded" />
                  {style.fabric.name}
                </dd>
              </>
            )}
            {style.choices.map((c) => (
              <div key={`${c.group}-${c.value}`} className="contents">
                <dt className="text-ink/65">{c.group}</dt>
                <dd>{c.value}</dd>
              </div>
            ))}
          </dl>

          {style.addOns.length > 0 && (
            <>
              <h2 className="mt-8 text-2xl">Complete the look</h2>
              <ul className="mt-3 grid gap-2 text-sm sm:grid-cols-2">
                {style.addOns.map((a) => (
                  <li key={a.code} className="flex justify-between rounded-md border border-ink/10 bg-white px-3 py-2">
                    <span>{a.label}</span>
                    <span className="font-semibold">{formatINR(a.price)}</span>
                  </li>
                ))}
              </ul>
              <p className="mt-2 text-xs text-ink/65">Add these in the design studio.</p>
            </>
          )}
        </div>
      </div>

      <section className="mt-16">
        <h2 className="text-3xl">Reviews</h2>
        <div className="mt-6">
          <ReviewList reviews={style.reviews} />
        </div>
      </section>
    </div>
  )
}
