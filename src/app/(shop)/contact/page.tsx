// Contact: address with a map, phone, WhatsApp, email, opening hours and a message form.
import type { Metadata } from 'next'
import { Mail, MapPin, MessageCircle, Phone } from 'lucide-react'
import { EnquiryForm } from '@/components/shop/EnquiryForm'
import { whatsappLink } from '@/components/shop/nav'
import { Card, CardBody } from '@/components/ui/Card'
import { getSettings } from '@/lib/settings'

export const metadata: Metadata = { title: 'Contact us', description: 'Visit, call, WhatsApp or write to us.' }

const DAYS = [
  ['mon', 'Monday'],
  ['tue', 'Tuesday'],
  ['wed', 'Wednesday'],
  ['thu', 'Thursday'],
  ['fri', 'Friday'],
  ['sat', 'Saturday'],
  ['sun', 'Sunday'],
] as const

const to12h = (t: string) => {
  const [h, m] = t.split(':').map(Number) as [number, number]
  return `${((h + 11) % 12) + 1}${m ? `:${String(m).padStart(2, '0')}` : ''} ${h < 12 ? 'am' : 'pm'}`
}

export default async function ContactPage() {
  const { shop, hours } = await getSettings()
  return (
    <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
      <p className="font-label-caps text-xs text-emerald">Contact</p>
      <h1 className="mt-1 text-4xl sm:text-5xl">Come and see us</h1>
      <div className="mt-8 grid gap-8 lg:grid-cols-2">
        <div className="flex flex-col gap-6">
          <ul className="flex flex-col gap-3">
            <li className="flex items-start gap-3">
              <MapPin className="mt-1 h-5 w-5 shrink-0 text-emerald" aria-hidden />
              <address className="not-italic">
                {shop.name}
                {shop.addressLines.map((l) => (
                  <span key={l} className="block">
                    {l}
                  </span>
                ))}
              </address>
            </li>
            <li className="flex items-center gap-3">
              <Phone className="h-5 w-5 text-emerald" aria-hidden />
              <a href={`tel:${shop.phone}`} className="font-semibold text-emerald underline">
                {shop.phone}
              </a>
            </li>
            <li className="flex items-center gap-3">
              <MessageCircle className="h-5 w-5 text-emerald" aria-hidden />
              <a href={whatsappLink(shop.whatsapp, `Hello ${shop.name}!`)} className="font-semibold text-emerald underline" target="_blank" rel="noopener noreferrer">
                WhatsApp us
              </a>
            </li>
            <li className="flex items-center gap-3">
              <Mail className="h-5 w-5 text-emerald" aria-hidden />
              <a href={`mailto:${shop.email}`} className="font-semibold text-emerald underline">
                {shop.email}
              </a>
            </li>
          </ul>
          <section aria-labelledby="hours">
            <h2 id="hours" className="text-2xl">
              Opening hours
            </h2>
            <dl className="mt-3 grid max-w-xs grid-cols-[1fr_auto] gap-y-1 text-sm">
              {DAYS.map(([key, label]) => {
                const day = hours.week[key]
                return (
                  <div key={key} className="contents">
                    <dt>{label}</dt>
                    <dd className="text-right">{day ? `${to12h(day.open)} – ${to12h(day.close)}` : 'Closed'}</dd>
                  </div>
                )
              })}
            </dl>
          </section>
          <iframe
            title={`Map showing ${shop.name}`}
            src={`https://maps.google.com/maps?q=${encodeURIComponent(shop.mapQuery)}&output=embed`}
            className="h-72 w-full rounded-xl border border-ink/10"
            loading="lazy"
            referrerPolicy="no-referrer-when-downgrade"
          />
        </div>
        <Card>
          <CardBody>
            <h2 className="mb-4 text-2xl">Send us a message</h2>
            <EnquiryForm />
          </CardBody>
        </Card>
      </div>
    </div>
  )
}
