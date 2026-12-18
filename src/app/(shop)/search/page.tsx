import type { Metadata } from 'next'
import Link from 'next/link'
import { Search } from 'lucide-react'
import { FabricSwatch } from '@/components/shop/FabricSwatch'
import { StyleGrid } from '@/components/shop/StyleCard'
import { EmptyState } from '@/components/ui/EmptyState'
import { searchCatalog } from '@/lib/data/catalog'

export const metadata: Metadata = { title: 'Search', robots: { index: false } }

export default async function SearchPage({ searchParams }: PageProps<'/search'>) {
  const raw = (await searchParams).q
  const q = (typeof raw === 'string' ? raw : '').slice(0, 100)
  const results = await searchCatalog(q)
  const total = results.styles.length + results.fabrics.length + results.posts.length

  return (
    <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6">
      <h1 className="text-5xl">Search</h1>
      <form method="get" role="search" className="mt-6 flex max-w-xl gap-2">
        <label htmlFor="q" className="sr-only">
          Search styles, fabrics and articles
        </label>
        <input
          id="q"
          name="q"
          type="search"
          defaultValue={q}
          placeholder="e.g. velvet sherwani, haldi kurta"
          className="w-full rounded-md border border-ink/20 bg-white px-3 py-2.5 focus:border-emerald focus:outline-none"
        />
        <button type="submit" className="flex items-center gap-2 rounded-md bg-emerald px-4 font-semibold text-ivory hover:bg-emerald-deep">
          <Search className="h-4 w-4" aria-hidden /> Search
        </button>
      </form>

      {q && (
        <p className="mt-6 text-sm text-ink/70" aria-live="polite">
          {total} result{total === 1 ? '' : 's'} for “{q}”
        </p>
      )}

      {q && total === 0 && (
        <EmptyState title="Nothing found" className="mt-6">
          Try a simpler word, such as sherwani, kurta, velvet or wedding.
        </EmptyState>
      )}

      {results.styles.length > 0 && (
        <section className="mt-8">
          <h2 className="text-3xl">Styles</h2>
          <div className="mt-4">
            <StyleGrid styles={results.styles} />
          </div>
        </section>
      )}

      {results.fabrics.length > 0 && (
        <section className="mt-10">
          <h2 className="text-3xl">Fabrics</h2>
          <ul className="mt-4 flex flex-wrap gap-3">
            {results.fabrics.map((f) => (
              <li key={f.id}>
                <Link href="/fabrics" className="flex items-center gap-2 rounded-full border border-ink/10 bg-white py-1 pl-1 pr-3 text-sm hover:border-gold/60">
                  <FabricSwatch hex={f.colourHex} texture={f.texture} label="" className="h-7 w-7 rounded-full" />
                  {f.name}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      {results.posts.length > 0 && (
        <section className="mt-10">
          <h2 className="text-3xl">Articles</h2>
          <ul className="mt-4 flex flex-col gap-3">
            {results.posts.map((p) => (
              <li key={p.slug}>
                <Link href={`/blog/${p.slug}`} className="font-semibold text-emerald hover:underline">
                  {p.title}
                </Link>
                <p className="text-sm text-ink/75">{p.excerpt}</p>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  )
}
