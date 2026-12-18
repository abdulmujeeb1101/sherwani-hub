import Link from 'next/link'
import { CalendarCheck, Clock, MapPin, MessageCircle, Ruler, Scissors, Shirt, Sparkles } from 'lucide-react'
import { GarmentSvg } from '@/components/garment/GarmentSvg'
import { defaultSpec } from '@/components/garment/spec'
import { JsonLd } from '@/components/shop/JsonLd'
import { ReviewList } from '@/components/shop/ReviewList'
import { StyleGrid } from '@/components/shop/StyleCard'
import { whatsappLink } from '@/components/shop/nav'
import { LinkButton } from '@/components/ui/Button'
import { ArchFrame, GoldDivider, JaaliPattern } from '@/components/ui/motifs'
import { GARMENT_PLURALS, OCCASIONS, slugForGarment } from '@/lib/catalog-routes'
import { latestReviews, listStyles } from '@/lib/data/catalog'
import { GARMENT_TYPES } from '@/lib/domain/types'
import { getSettings } from '@/lib/settings'

const HOME_OCCASIONS = ['wedding', 'reception', 'sangeet', 'mehendi', 'haldi', 'eid']

const STEPS = [
  { icon: Shirt, title: 'Choose a style', text: 'Start from one of our designs, or a photo you love.' },
  { icon: Sparkles, title: 'Make it yours', text: 'Fabric, collar, embroidery, buttons and add-ons.' },
  { icon: Ruler, title: 'Give measurements', text: 'Enter them, pick a size, or visit us to be measured.' },
  { icon: Scissors, title: 'Trial', text: 'Try it on at the shop or by video; changes are free.' },
  { icon: CalendarCheck, title: 'Ready for your day', text: 'Collect it or have it delivered, anywhere.' },
]

const DAY_NAMES: Record<string, string> = { mon: 'Mon', tue: 'Tue', wed: 'Wed', thu: 'Thu', fri: 'Fri', sat: 'Sat', sun: 'Sun' }

export default async function HomePage({ searchParams }: PageProps<'/'>) {
  const accountDeleted = (await searchParams).account === 'deleted'
  const [styles, reviews, settings] = await Promise.all([listStyles({ sort: 'featured' }), latestReviews(4), getSettings()])
  const featured = styles.filter((s) => s.featured).slice(0, 8)
  const hero = styles.find((s) => s.slug === 'emerald-zardosi-sherwani') ?? styles[0]
  const { shop, hours, policies } = settings
  const openDays = Object.entries(hours.week).filter(([, h]) => h !== null)
  const firstOpen = openDays[0]?.[1]

  return (
    <>
      {accountDeleted && (
        <p role="status" className="bg-cream px-4 py-3 text-center text-sm text-emerald-deep">
          Your account has been deleted. Thank you for visiting {shop.name}.
        </p>
      )}
      <JsonLd
        data={{
          '@context': 'https://schema.org',
          '@type': 'ClothingStore',
          name: shop.name,
          telephone: shop.phone,
          address: { '@type': 'PostalAddress', streetAddress: shop.addressLines.join(', '), addressCountry: 'IN' },
          priceRange: '₹₹₹',
        }}
      />

      <section className="surface-emerald relative overflow-hidden">
        <JaaliPattern />
        <div className="relative mx-auto grid max-w-7xl items-center gap-10 px-4 py-14 sm:px-6 md:grid-cols-2 md:py-20">
          <div className="animate-fade-in">
            <p className="font-label-caps text-xs text-gold-light">Made to measure in {shop.city}</p>
            <h1 className="mt-4 text-5xl leading-[1.05] sm:text-6xl">Crafted for your royal day</h1>
            <p className="mt-5 max-w-md text-lg text-ivory/85">
              Choose a style, make it yours, and we stitch it to your measurements, with a trial before delivery.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <LinkButton href="/design" variant="gold" size="lg">
                Design your sherwani
              </LinkButton>
              <LinkButton href="/book" variant="light" size="lg">
                Book a visit
              </LinkButton>
            </div>
            <p className="mt-5 text-sm text-ivory/75">
              Have a photo of what you want?{' '}
              <Link href="/quote" className="font-semibold text-gold-light underline underline-offset-2">
                Get a quote from your photo
              </Link>
            </p>
          </div>
          {hero && (
            <Link href={`/styles/${hero.slug}`} className="block" aria-label={`See ${hero.name}`}>
              <ArchFrame onDark className="mx-auto aspect-[5/7] w-full max-w-sm">
                <div className="h-full w-full bg-[radial-gradient(circle_at_50%_35%,#f3ead7,#e6dcc4_75%)]">
                  <GarmentSvg spec={hero.spec} title={hero.name} className="h-full w-full p-6" />
                </div>
              </ArchFrame>
            </Link>
          )}
        </div>
      </section>

      <section className="border-b border-gold/30 bg-cream">
        <ul className="mx-auto grid max-w-6xl grid-cols-2 gap-4 px-4 py-6 text-center text-sm sm:px-6 md:grid-cols-4">
          {[
            ['Made to measure', 'Stitched to your size'],
            ['Ready in 2–4 weeks', 'See the date before you order'],
            ['Trial before delivery', 'Changes at no extra cost'],
            [`Free alterations`, `For ${policies.alterationDays} days after delivery`],
          ].map(([t, s]) => (
            <li key={t}>
              <span className="block font-label-caps text-xs text-emerald">{t}</span>
              <span className="text-ink/75">{s}</span>
            </li>
          ))}
        </ul>
      </section>

      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6">
        <SectionHeading eyebrow="Shop by occasion" title="For every event of the wedding" />
        <div className="mt-8 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
          {HOME_OCCASIONS.map((o) => (
            <Link
              key={o}
              href={`/occasions/${o}`}
              className="group surface-emerald relative flex aspect-[4/5] items-end overflow-hidden rounded-t-full border-2 border-gold/60 p-4 transition-transform hover:-translate-y-1"
            >
              <JaaliPattern className="opacity-15" />
              <span className="relative w-full text-center font-display text-2xl text-ivory">{OCCASIONS[o]}</span>
            </Link>
          ))}
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 pb-16 sm:px-6">
        <SectionHeading eyebrow="Collections" title="What we make" />
        <div className="mt-8 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
          {GARMENT_TYPES.map((g) => (
            <Link
              key={g}
              href={`/collections/${slugForGarment(g)}`}
              className="group flex flex-col items-center rounded-xl border border-ink/10 bg-white p-3 text-center shadow-royal hover:border-gold/60"
            >
              <GarmentSvg spec={defaultSpec(g)} title={GARMENT_PLURALS[g]} className="h-40 w-auto" />
              <span className="mt-2 font-semibold text-emerald-deep group-hover:text-emerald">{GARMENT_PLURALS[g]}</span>
            </Link>
          ))}
        </div>
      </section>

      <section className="bg-cream/60 py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <SectionHeading eyebrow="How it works" title="From your idea to your wedding day" />
          <ol className="mt-10 grid gap-6 md:grid-cols-5">
            {STEPS.map(({ icon: Icon, title, text }, i) => (
              <li key={title} className="flex flex-col items-center text-center">
                <span className="flex h-14 w-14 items-center justify-center rounded-full border-2 border-gold bg-white text-emerald">
                  <Icon className="h-6 w-6" aria-hidden />
                </span>
                <span className="mt-3 font-label-caps text-xs text-emerald">Step {i + 1}</span>
                <h3 className="mt-1 text-xl">{title}</h3>
                <p className="mt-1 text-sm text-ink/75">{text}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <SectionHeading eyebrow="Featured" title="Styles to start from" align="left" />
          <LinkButton href="/collections" variant="outline">
            See all styles
          </LinkButton>
        </div>
        <div className="mt-8">
          <StyleGrid styles={featured} />
        </div>
      </section>

      <section className="surface-emerald relative overflow-hidden">
        <JaaliPattern className="opacity-15" />
        <div className="relative mx-auto flex max-w-5xl flex-col items-center gap-5 px-4 py-14 text-center sm:px-6">
          <p className="font-label-caps text-xs text-gold-light">Design studio</p>
          <h2 className="text-4xl sm:text-5xl">Design it yourself, see it as you go</h2>
          <p className="max-w-xl text-ivory/85">
            Pick the fabric, collar, length, embroidery and add-ons, and watch your outfit and its price change with
            every choice.
          </p>
          <LinkButton href="/design" variant="gold" size="lg">
            Open the design studio
          </LinkButton>
        </div>
      </section>

      {reviews.length > 0 && (
        <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6">
          <SectionHeading eyebrow="Reviews" title="What our grooms say" />
          <div className="mt-8">
            <ReviewList reviews={reviews} />
          </div>
        </section>
      )}

      <section className="mx-auto max-w-5xl px-4 pb-8 sm:px-6">
        <GoldDivider />
        <div className="mt-10 grid gap-8 md:grid-cols-2">
          <div>
            <p className="font-label-caps text-xs text-emerald">Visit the shop</p>
            <h2 className="mt-2 text-4xl">See the fabrics in person</h2>
            <p className="mt-3 text-ink/80">
              Come in for a consultation, measurements or a trial. Book a time so we are ready for you.
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              <LinkButton href="/book">Book a visit</LinkButton>
              <a
                href={whatsappLink(shop.whatsapp, `Hello ${shop.name}`)}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex h-11 items-center gap-2 rounded-md border border-emerald px-5 text-sm font-semibold text-emerald hover:bg-emerald/5"
              >
                <MessageCircle className="h-4 w-4" aria-hidden /> WhatsApp us
              </a>
            </div>
          </div>
          <ul className="flex flex-col gap-4 rounded-xl border border-ink/10 bg-white p-6 text-sm">
            <li className="flex gap-3">
              <MapPin className="mt-0.5 h-5 w-5 shrink-0 text-emerald" aria-hidden />
              <span>{shop.addressLines.join(', ')}</span>
            </li>
            <li className="flex gap-3">
              <Clock className="mt-0.5 h-5 w-5 shrink-0 text-emerald" aria-hidden />
              <span>
                {openDays.map(([d]) => DAY_NAMES[d]).join(', ')}
                {firstOpen && `: ${firstOpen.open}–${firstOpen.close}`}
              </span>
            </li>
          </ul>
        </div>
      </section>
    </>
  )
}

function SectionHeading({ eyebrow, title, align = 'center' }: { eyebrow: string; title: string; align?: 'center' | 'left' }) {
  return (
    <div className={align === 'center' ? 'text-center' : ''}>
      <p className="font-label-caps text-xs text-emerald">{eyebrow}</p>
      <h2 className="mt-2 text-4xl sm:text-5xl">{title}</h2>
    </div>
  )
}
