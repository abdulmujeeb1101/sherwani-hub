// Frequently asked questions, grouped by topic, with FAQPage structured data for search engines.
import type { Metadata } from 'next'
import Link from 'next/link'
import { JsonLd } from '@/components/shop/JsonLd'
import { SampleBadge } from '@/components/shop/SampleBadge'
import { db } from '@/lib/db'

export const metadata: Metadata = {
  title: 'Questions and answers',
  description: 'How long stitching takes, trials, measurements, payments, changes, delivery and care.',
}

export default async function FaqPage() {
  const items = await db.faqItem.findMany({ orderBy: [{ sort: 'asc' }] })
  const groups = new Map<string, typeof items>()
  for (const item of items) groups.set(item.category, [...(groups.get(item.category) ?? []), item])
  return (
    <div className="mx-auto max-w-3xl px-4 py-12 sm:px-6">
      {items.length > 0 && (
        <JsonLd
          data={{
            '@context': 'https://schema.org',
            '@type': 'FAQPage',
            mainEntity: items.map((i) => ({ '@type': 'Question', name: i.question, acceptedAnswer: { '@type': 'Answer', text: i.answer } })),
          }}
        />
      )}
      <p className="font-label-caps text-xs text-emerald">Help</p>
      <h1 className="mt-1 text-4xl sm:text-5xl">Questions and answers</h1>
      {items.some((i) => i.isSample) && <SampleBadge className="mt-3" />}
      {items.length === 0 && <p className="mt-6 text-ink/80">Questions will appear here soon.</p>}
      {[...groups.entries()].map(([category, list]) => (
        <section key={category} aria-labelledby={`faq-${category}`} className="mt-10">
          <h2 id={`faq-${category}`} className="text-2xl">
            {category}
          </h2>
          <div className="mt-3 flex flex-col divide-y divide-ink/10 rounded-xl border border-ink/10 bg-white">
            {list.map((i) => (
              <details key={i.id} className="group px-4 py-3">
                <summary className="cursor-pointer list-none font-semibold marker:hidden">
                  <span className="mr-2 inline-block text-emerald transition group-open:rotate-90" aria-hidden>
                    ›
                  </span>
                  {i.question}
                </summary>
                <p className="mt-2 text-ink/80">{i.answer}</p>
              </details>
            ))}
          </div>
        </section>
      ))}
      <p className="mt-10 text-ink/80">
        Still wondering?{' '}
        <Link href="/contact" className="font-semibold text-emerald underline">
          Ask us
        </Link>
        .
      </p>
    </div>
  )
}
