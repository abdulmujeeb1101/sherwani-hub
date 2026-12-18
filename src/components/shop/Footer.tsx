import Link from 'next/link'
import { MapPin, MessageCircle, Phone } from 'lucide-react'
import { GoldDivider, JaaliPattern } from '@/components/ui/motifs'
import { Logo } from '@/components/shop/Logo'
import { FOOTER_NAV, whatsappLink } from '@/components/shop/nav'
import type { Settings } from '@/lib/settings-schema'

export function Footer({ shop }: { shop: Settings['shop'] }) {
  return (
    <footer className="surface-emerald relative mt-20 border-t-2 border-gold">
      <JaaliPattern className="opacity-10" />
      <div className="relative mx-auto max-w-7xl px-4 py-14 sm:px-6">
        <div className="grid gap-10 md:grid-cols-[1.4fr_1fr_1fr_1fr]">
          <div className="flex flex-col gap-4">
            <Logo name={shop.name} />
            <p className="max-w-xs text-sm text-ivory/80">
              Sherwanis and menswear stitched to your measurements, with a trial before delivery.
            </p>
            <ul className="flex flex-col gap-2 text-sm text-ivory/85">
              <li className="flex gap-2">
                <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-gold-light" aria-hidden />
                <span>{shop.addressLines.join(', ')}</span>
              </li>
              <li className="flex gap-2">
                <Phone className="mt-0.5 h-4 w-4 shrink-0 text-gold-light" aria-hidden />
                <a href={`tel:${shop.phone}`} className="hover:text-gold-light">
                  {shop.phone}
                </a>
              </li>
              <li className="flex gap-2">
                <MessageCircle className="mt-0.5 h-4 w-4 shrink-0 text-gold-light" aria-hidden />
                <a
                  href={whatsappLink(shop.whatsapp, `Hello ${shop.name}`)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hover:text-gold-light"
                >
                  WhatsApp us
                </a>
              </li>
            </ul>
          </div>

          {Object.entries(FOOTER_NAV).map(([heading, links]) => (
            <nav key={heading} aria-label={heading}>
              <h2 className="font-label-caps text-xs text-gold-light">{heading}</h2>
              <ul className="mt-4 flex flex-col gap-2.5 text-sm">
                {links.map((l) => (
                  <li key={l.href}>
                    <Link href={l.href} className="text-ivory/85 hover:text-gold-light">
                      {l.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>
          ))}
        </div>

        <GoldDivider className="my-10 text-gold-light/70" />

        <div className="flex flex-col gap-2 text-xs text-ivory/70 sm:flex-row sm:justify-between">
          <p>Prices include GST. All payments are in Indian rupees.</p>
          <p>
            © {new Date().getFullYear()} {shop.name}
            {shop.gstin && <> · GSTIN {shop.gstin}</>}
          </p>
        </div>
      </div>
    </footer>
  )
}
