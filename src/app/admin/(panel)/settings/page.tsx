// Shop settings (owner only), one section per form, each checked before it's saved and recorded
// in the audit log. Outside services are switched on in .env, so they're shown here read-only.
import type { Metadata } from 'next'
import { SettingsSection } from '@/components/admin/SettingsSection'
import { Badge } from '@/components/ui/Badge'
import { Card, CardBody } from '@/components/ui/Card'
import { requireStaff } from '@/lib/auth/session'
import { integrationStatus } from '@/lib/data/admin-settings'
import { getSettings } from '@/lib/settings'
import type { SettingsKey } from '@/lib/settings-schema'

export const metadata: Metadata = { title: 'Settings' }

const SECTIONS: { key: SettingsKey; title: string; note?: string }[] = [
  { key: 'shop', title: 'Shop details', note: 'Shown on the site, invoices and messages. Replace the placeholders before going live.' },
  { key: 'hours', title: 'Opening hours and appointments' },
  { key: 'payments', title: 'Payments', note: 'The advance customers pay when ordering.' },
  { key: 'policies', title: 'Policies' },
  { key: 'deadline', title: 'Making times', note: 'Used for the ready-by date and the event-date check.' },
  { key: 'fabric', title: 'Fabric use' },
  { key: 'shipping', title: 'Delivery charges', note: 'Including GST.' },
  { key: 'quotes', title: 'Quotes' },
  { key: 'gst', title: 'GST', note: 'Ask your CA. Rates are in hundredths of a percent: 500 = 5%. Thresholds are in paise.' },
  { key: 'currency', title: 'Currency rates' },
  { key: 'loyalty', title: 'Points and referrals', note: 'Used from round 2.' },
  { key: 'groupTiers', title: 'Wedding group discounts', note: 'Used from round 2.' },
  { key: 'swatch', title: 'Swatch kits', note: 'Used from round 2.' },
  { key: 'chat', title: 'Chat', note: 'Used from round 2.' },
]

export default async function SettingsPage() {
  await requireStaff('OWNER')
  const settings = await getSettings()
  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-4xl">Settings</h1>
      <Card>
        <CardBody className="flex flex-col gap-3">
          <h2 className="text-2xl">Connected services</h2>
          <p className="text-sm text-ink/75">These are switched on by your developer in the .env file. Keys and passwords are never shown here.</p>
          <dl className="grid gap-2 sm:grid-cols-[auto_1fr_auto]">
            {integrationStatus().map((i) => (
              <div key={i.name} className="contents">
                <dt className="font-semibold">{i.name}</dt>
                <dd>{i.value}</dd>
                <dd>
                  <Badge tone={i.live ? 'emerald' : 'gold'}>{i.live ? 'Live' : 'Not live'}</Badge>
                </dd>
              </div>
            ))}
          </dl>
        </CardBody>
      </Card>
      {SECTIONS.map((s) => (
        <SettingsSection key={s.key} id={`settings-${s.key}`} title={s.title} note={s.note} settingsKey={s.key} value={settings[s.key]} />
      ))}
    </div>
  )
}
