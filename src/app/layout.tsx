import type { Metadata, Viewport } from 'next'
import type { ReactNode } from 'react'
import { Cinzel, Cormorant_Garamond, Manrope } from 'next/font/google'
import { SvgDefs } from '@/components/ui/motifs'
import { Toaster } from '@/components/ui/Toast'
import './globals.css'

// Fonts are downloaded at build time and served from this site (no request to Google).
const display = Cormorant_Garamond({
  subsets: ['latin'],
  weight: ['500', '600', '700'],
  variable: '--font-cormorant',
  display: 'swap',
})
const label = Cinzel({ subsets: ['latin'], weight: ['500', '600', '700'], variable: '--font-cinzel', display: 'swap' })
const body = Manrope({ subsets: ['latin'], variable: '--font-manrope', display: 'swap' })

export const metadata: Metadata = {
  title: { default: 'Sherwani Hub — Made-to-measure sherwanis', template: '%s · Sherwani Hub' },
  description:
    'Sherwanis, bandhgalas, Indo-western and kurta sets, stitched to your measurements. Design your own, book a visit, and follow every stage until delivery.',
}

export const viewport: Viewport = { themeColor: '#0b3d2e' }

export default function RootLayout({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <html lang="en-IN" className={`${display.variable} ${label.variable} ${body.variable}`}>
      <body className="min-h-dvh">
        <SvgDefs />
        {children}
        <Toaster />
      </body>
    </html>
  )
}
