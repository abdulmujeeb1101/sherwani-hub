'use client'
// Accept (into the cart) or decline an answered quote.
import { useActionState } from 'react'
import { acceptQuoteAction, declineQuoteAction, type QuoteState } from '@/actions/quotes'
import { Button } from '@/components/ui/Button'

export function QuoteButtons({ id, accepted }: { id: string; accepted: boolean }) {
  const [accept, acceptAction, accepting] = useActionState<QuoteState>(acceptQuoteAction.bind(null, id), {})
  const [decline, declineAction, declining] = useActionState<QuoteState>(declineQuoteAction.bind(null, id), {})
  const error = accept.error ?? decline.error
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap gap-3">
        <form action={acceptAction}>
          <Button type="submit" size="lg" disabled={accepting || declining}>
            {accepting ? 'Adding…' : accepted ? 'Add to cart again' : 'Accept and add to cart'}
          </Button>
        </form>
        {!accepted && (
          <form action={declineAction}>
            <Button type="submit" size="lg" variant="outline" disabled={accepting || declining}>
              {declining ? 'Saving…' : 'No thanks'}
            </Button>
          </form>
        )}
      </div>
      {error && (
        <p className="text-sm font-medium text-maroon" role="alert">
          {error}
        </p>
      )}
    </div>
  )
}
