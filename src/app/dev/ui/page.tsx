// Component showcase for checking the look (development only; 404 in production).
import { notFound } from 'next/navigation'
import { Package, Scissors } from 'lucide-react'
import { DataTable } from '@/components/admin/DataTable'
import { StatCard } from '@/components/admin/StatCard'
import { Badge } from '@/components/ui/Badge'
import { Button, LinkButton } from '@/components/ui/Button'
import { Card, CardBody } from '@/components/ui/Card'
import { Checkbox } from '@/components/ui/Checkbox'
import { EmptyState } from '@/components/ui/EmptyState'
import { Input } from '@/components/ui/Input'
import { ArchFrame, Buta, GoldDivider, JaaliPattern } from '@/components/ui/motifs'
import { Price } from '@/components/ui/Price'
import { RadioCards } from '@/components/ui/RadioCards'
import { Select } from '@/components/ui/Select'
import { Stepper } from '@/components/ui/Stepper'
import { Textarea } from '@/components/ui/Textarea'
import { SampleBadge } from '@/components/shop/SampleBadge'
import { GarmentSvg } from '@/components/garment/GarmentSvg'
import { defaultSpec, type RenderSpec } from '@/components/garment/spec'
import { InteractiveDemo } from './InteractiveDemo'

const OUTFITS: { title: string; spec: RenderSpec }[] = [
  {
    title: 'Emerald velvet sherwani, heavy gold zardosi, safa, stole and mojari',
    spec: {
      ...defaultSpec('SHERWANI', '#0f6b4f'),
      texture: 'VELVET',
      length: 'ANKLE',
      embroidery: { level: 'HEAVY', colourHex: '#d4af37', placements: [] },
      addOns: ['SAFA', 'KALGI', 'STOLE', 'MOJARI'],
    },
  },
  {
    title: 'Ivory brocade Indo-western with a shawl collar',
    spec: {
      ...defaultSpec('INDO_WESTERN', '#efe3c6'),
      texture: 'BROCADE',
      collar: 'SHAWL',
      buttons: 'PEARL',
      embroidery: { level: 'MEDIUM', colourHex: '#b8913a', placements: ['COLLAR', 'BORDER'] },
      addOns: ['MALA'],
    },
  },
  {
    title: 'Maroon jacquard bandhgala with breeches, brooch and pocket square',
    spec: {
      ...defaultSpec('BANDHGALA', '#7a1f2b'),
      texture: 'JACQUARD',
      bottom: 'BREECHES',
      buttons: 'KUNDAN',
      addOns: ['BROOCH', 'POCKET_SQUARE'],
    },
  },
  {
    title: 'Mint linen kurta set with tone-on-tone thread work',
    spec: {
      ...defaultSpec('KURTA_SET', '#b9d8c2'),
      texture: 'LINEN',
      embroidery: { level: 'ALL_OVER', colourHex: '#8fb79c', placements: ['COLLAR'] },
    },
  },
  {
    title: 'Navy raw-silk Nehru jacket over an ivory kurta',
    spec: { ...defaultSpec('NEHRU_JACKET', '#1f2f55'), texture: 'RAW_SILK', buttons: 'BRASS' },
  },
  {
    title: 'Charcoal silk suit with peak lapels',
    spec: { ...defaultSpec('SUIT', '#33363b'), texture: 'SILK', collar: 'PEAK', addOns: ['POCKET_SQUARE'] },
  },
]

export const metadata = { title: 'UI showcase', robots: { index: false } }

const COLOURS = [
  ['emerald-deep', '#0B3D2E', 'bg-emerald-deep'],
  ['emerald', '#0F6B4F', 'bg-emerald'],
  ['gold', '#B8913A', 'bg-gold'],
  ['gold-light', '#E6C877', 'bg-gold-light'],
  ['ivory', '#FBF7EE', 'bg-ivory'],
  ['cream', '#F3EAD7', 'bg-cream'],
  ['ink', '#1E1B16', 'bg-ink'],
  ['maroon', '#7A1F2B', 'bg-maroon'],
] as const

const orders = [
  { number: 'SH-2026-00041', customer: 'Arjun', stage: 'Embroidery', due: '14 Dec' },
  { number: 'SH-2026-00042', customer: 'Kabir', stage: 'Trial ready', due: '18 Dec' },
]

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="flex flex-col gap-5">
      <h2 className="text-3xl">{title}</h2>
      {children}
    </section>
  )
}

export default function UiShowcase() {
  if (process.env.NODE_ENV === 'production') notFound()
  return (
    <main id="main" className="mx-auto flex max-w-5xl flex-col gap-14 px-4 py-12 sm:px-6">
      <header>
        <p className="font-label-caps text-xs text-emerald">Development only</p>
        <h1 className="mt-2 text-5xl">Sherwani Hub UI</h1>
      </header>

      <Section title="Drawn outfits">
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
          {OUTFITS.map((o) => (
            <figure key={o.title} className="rounded-xl border border-ink/10 bg-white p-3">
              <GarmentSvg spec={o.spec} title={o.title} className="h-auto w-full" />
              <figcaption className="mt-2 text-xs text-ink/75">{o.title}</figcaption>
            </figure>
          ))}
        </div>
      </Section>

      <Section title="Colours">
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {COLOURS.map(([name, hex, cls]) => (
            <div key={name} className="overflow-hidden rounded-lg border border-ink/10 bg-white">
              <div className={`h-16 ${cls}`} />
              <p className="px-3 py-2 text-xs">
                <span className="font-semibold">{name}</span> {hex}
              </p>
            </div>
          ))}
        </div>
      </Section>

      <Section title="Type">
        <p className="font-label-caps text-xs text-emerald">Cinzel label</p>
        <h3 className="text-4xl">Cormorant Garamond heading</h3>
        <p className="max-w-prose">
          Manrope body text. Every outfit is stitched to your measurements, with a trial before delivery.
        </p>
      </Section>

      <Section title="Buttons and badges">
        <div className="flex flex-wrap gap-3">
          <Button>Primary</Button>
          <Button variant="gold">Gold</Button>
          <Button variant="outline">Outline</Button>
          <Button variant="ghost">Ghost</Button>
          <Button variant="danger">Cancel order</Button>
          <Button disabled>Disabled</Button>
          <LinkButton href="/" variant="outline" size="sm">
            Link button
          </LinkButton>
        </div>
        <div className="surface-emerald flex flex-wrap gap-3 rounded-lg p-4">
          <Button variant="gold">Gold on emerald</Button>
          <Button variant="light">Light on emerald</Button>
        </div>
        <div className="flex flex-wrap gap-2">
          <Badge tone="emerald">In production</Badge>
          <Badge tone="gold">Trial ready</Badge>
          <Badge tone="maroon">Late</Badge>
          <Badge>Draft</Badge>
          <SampleBadge />
        </div>
      </Section>

      <Section title="Forms">
        <div className="grid gap-5 sm:grid-cols-2">
          <Input label="Full name" name="name" placeholder="Arjun Mehta" />
          <Input label="Chest (inches)" name="chest" error="Should be between 28 and 67" defaultValue="300" />
          <Select
            label="Garment"
            name="garment"
            options={[
              { value: 'SHERWANI', label: 'Sherwani' },
              { value: 'BANDHGALA', label: 'Bandhgala' },
            ]}
          />
          <Textarea label="Notes" name="notes" hint="Anything the tailor should know" rows={3} />
        </div>
        <Checkbox name="optin" label="Send me offers on WhatsApp" hint="You can stop any time." />
        <RadioCards
          legend="Length"
          name="length"
          defaultValue="ANKLE"
          options={[
            { value: 'KNEE', label: 'Knee' },
            { value: 'CALF', label: 'Calf', hint: '+0.25 m fabric' },
            { value: 'ANKLE', label: 'Ankle', hint: '+0.5 m fabric' },
          ]}
        />
      </Section>

      <Section title="Interactive">
        <InteractiveDemo />
      </Section>

      <Section title="Progress and prices">
        <Stepper steps={['Fabric', 'Collar', 'Length', 'Embroidery', 'Add-ons']} current={2} />
        <p className="text-lg">
          <Price paise={2857500} prefix="From" />
        </p>
      </Section>

      <Section title="Ornaments">
        <div className="grid gap-6 sm:grid-cols-2">
          <div className="surface-emerald relative overflow-hidden rounded-xl p-8">
            <JaaliPattern />
            <ArchFrame onDark className="relative mx-auto aspect-[5/7] w-48">
              <div className="h-full w-full bg-emerald" />
            </ArchFrame>
          </div>
          <div className="flex flex-col items-center justify-center gap-6 rounded-xl border border-ink/10 bg-white p-8">
            <ArchFrame className="aspect-[5/7] w-40">
              <div className="h-full w-full bg-cream" />
            </ArchFrame>
            <Buta className="h-10 w-10 text-gold" label="Paisley" />
          </div>
        </div>
        <GoldDivider />
      </Section>

      <Section title="Cards, tables and empty states">
        <div className="grid gap-4 sm:grid-cols-2">
          <StatCard label="Items due this week" value={7} hint="2 need a trial" icon={<Scissors className="h-5 w-5" />} />
          <StatCard label="Late items" value={2} alert icon={<Package className="h-5 w-5" />} />
        </div>
        <Card>
          <CardBody>
            <h3 className="text-2xl">Card</h3>
            <p className="mt-2 text-sm text-ink/75">White card with a soft emerald shadow.</p>
          </CardBody>
        </Card>
        <DataTable
          caption="Orders"
          rows={orders}
          rowKey={(o) => o.number}
          columns={[
            { header: 'Order', cell: (o) => <span className="font-semibold">{o.number}</span> },
            { header: 'Customer', cell: (o) => o.customer },
            { header: 'Stage', cell: (o) => <Badge tone="emerald">{o.stage}</Badge> },
            { header: 'Due', cell: (o) => o.due },
          ]}
        />
        <EmptyState title="No quotes yet" action={<Button variant="outline">Refresh</Button>}>
          Quote requests with reference photos will appear here.
        </EmptyState>
      </Section>
    </main>
  )
}
