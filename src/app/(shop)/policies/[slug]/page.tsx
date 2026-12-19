// The shop's policies, filled from Settings (src/lib/policies.ts).
import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { policyPage } from '@/lib/policies'
import { getSettings } from '@/lib/settings'

export async function generateMetadata({ params }: PageProps<'/policies/[slug]'>): Promise<Metadata> {
  const { slug } = await params
  const page = policyPage(slug, await getSettings())
  return page ? { title: page.title, description: page.intro } : {}
}

export default async function PolicyPage({ params }: PageProps<'/policies/[slug]'>) {
  const { slug } = await params
  const page = policyPage(slug, await getSettings())
  if (!page) notFound()
  return (
    <article className="mx-auto max-w-3xl px-4 py-12 sm:px-6">
      <p className="font-label-caps text-xs text-emerald">Policies</p>
      <h1 className="mt-1 text-4xl sm:text-5xl">{page.title}</h1>
      <p className="mt-4 text-lg text-ink/80">{page.intro}</p>
      {page.sections.map((s) => (
        <section key={s.heading} className="mt-8">
          <h2 className="text-2xl">{s.heading}</h2>
          {s.paragraphs.map((p) => (
            <p key={p} className="mt-2 text-ink/85">
              {p}
            </p>
          ))}
        </section>
      ))}
    </article>
  )
}
