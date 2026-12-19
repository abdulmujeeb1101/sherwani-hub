// About the shop: how a made-to-measure outfit is made here, from design to alterations.
import type { Metadata } from 'next'
import { LinkButton } from '@/components/ui/Button'
import { getSettings } from '@/lib/settings'

export async function generateMetadata(): Promise<Metadata> {
  const { shop } = await getSettings()
  return { title: 'About us', description: `${shop.name} makes sherwanis and wedding wear to measure in ${shop.city}.` }
}

const STEPS = [
  { title: 'You design it', body: 'Start from one of our styles and change the collar, length, embroidery, fabric and more in the design studio, or send us a photo of something you love.' },
  { title: 'We measure you', body: 'Visit the shop, book a home visit, or enter your measurements with our guide. Cutting starts only when they are confirmed.' },
  { title: 'Our tailors make it', body: 'Every outfit is cut and stitched for you in our workshop. You can follow each step, with photos, from your account.' },
  { title: 'You try it on', body: 'Every outfit gets a trial before it is finished, so it fits on the day.' },
  { title: 'We keep it right', body: 'Alterations are free for a while after delivery, and we are a message away on WhatsApp.' },
]

export default async function AboutPage() {
  const { shop, policies } = await getSettings()
  return (
    <div className="mx-auto max-w-3xl px-4 py-12 sm:px-6">
      <p className="font-label-caps text-xs text-emerald">About us</p>
      <h1 className="mt-1 text-4xl sm:text-5xl">Made for you, in {shop.city}</h1>
      <p className="mt-4 text-lg text-ink/80">
        {shop.name} makes sherwanis, bandhgalas, kurta sets and suits to measure, for grooms, their families and every celebration in between.
      </p>
      <ol className="mt-10 flex flex-col gap-6">
        {STEPS.map((s, i) => (
          <li key={s.title} className="flex gap-4">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-emerald font-semibold text-ivory" aria-hidden>
              {i + 1}
            </span>
            <div>
              <h2 className="text-2xl">{s.title}</h2>
              <p className="mt-1 text-ink/80">{i === 4 ? s.body.replace('for a while', `for ${policies.alterationDays} days`) : s.body}</p>
            </div>
          </li>
        ))}
      </ol>
      <div className="mt-10 flex flex-wrap gap-3">
        <LinkButton href="/design">Design your outfit</LinkButton>
        <LinkButton href="/book" variant="outline">
          Book a visit
        </LinkButton>
      </div>
    </div>
  )
}
