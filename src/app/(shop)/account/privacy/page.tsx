import Link from 'next/link'
import { Download } from 'lucide-react'
import { ConsentSwitches, DeleteAccountForm } from '@/components/account/PrivacyControls'
import { requireCustomer } from '@/lib/auth/session'

export default async function PrivacyPage() {
  const customer = await requireCustomer('/account/privacy')
  return (
    <div className="flex flex-col gap-8">
      <section className="rounded-xl border border-ink/10 bg-white p-5 sm:p-6">
        <h2 className="text-3xl">Messages</h2>
        <div className="mt-4">
          <ConsentSwitches whatsapp={customer.marketingWhatsapp} email={customer.marketingEmail} />
        </div>
      </section>

      <section className="rounded-xl border border-ink/10 bg-white p-5 sm:p-6">
        <h2 className="text-3xl">Your data</h2>
        <p className="mt-2 text-sm text-ink/75">
          A file with everything we hold about you: your details, measurements, designs, orders, payments and messages
          you agreed to. Read more in our{' '}
          <Link href="/policies/privacy" className="font-semibold text-emerald underline">
            privacy policy
          </Link>
          .
        </p>
        <a
          href="/api/account/export"
          download
          className="mt-4 inline-flex h-11 items-center gap-2 rounded-md border border-emerald px-5 text-sm font-semibold text-emerald hover:bg-emerald/5"
        >
          <Download className="h-4 w-4" aria-hidden /> Download my data
        </a>
      </section>

      <section className="rounded-xl border border-ink/10 bg-white p-5 sm:p-6">
        <h2 className="text-3xl">Delete your account</h2>
        <p className="mt-2 text-sm text-ink/75">You can do this once no order is being made or delivered.</p>
        <div className="mt-4">
          <DeleteAccountForm />
        </div>
      </section>
    </div>
  )
}
