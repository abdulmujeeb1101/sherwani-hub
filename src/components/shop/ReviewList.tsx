import { Star } from 'lucide-react'
import { SampleBadge } from '@/components/shop/SampleBadge'

type Review = { id: string; authorName: string; rating: number; title: string; body: string; isSample: boolean }

export function Stars({ rating }: { rating: number }) {
  return (
    <span className="flex gap-0.5 text-gold" role="img" aria-label={`${rating} out of 5 stars`}>
      {[1, 2, 3, 4, 5].map((n) => (
        <Star key={n} className="h-4 w-4" fill={n <= rating ? 'currentColor' : 'none'} aria-hidden />
      ))}
    </span>
  )
}

export function ReviewList({ reviews }: { reviews: Review[] }) {
  if (reviews.length === 0) return <p className="text-sm text-ink/70">No reviews yet.</p>
  return (
    <ul className="grid gap-4 md:grid-cols-2">
      {reviews.map((r) => (
        <li key={r.id} className="rounded-xl border border-ink/10 bg-white p-5">
          <div className="flex items-center justify-between gap-2">
            <Stars rating={r.rating} />
            {r.isSample && <SampleBadge />}
          </div>
          <h3 className="mt-2 text-lg">{r.title}</h3>
          <p className="mt-1 text-sm text-ink/80">{r.body}</p>
          <p className="mt-3 text-xs font-semibold text-ink/65">— {r.authorName}</p>
        </li>
      ))}
    </ul>
  )
}
