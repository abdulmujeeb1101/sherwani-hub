import Link from 'next/link'
import { ChevronRight } from 'lucide-react'
import { Badge } from '@/components/ui/Badge'
import { LinkButton } from '@/components/ui/Button'
import { EmptyState } from '@/components/ui/EmptyState'
import { requireCustomer } from '@/lib/auth/session'
import { creditBalance, listMyOrders } from '@/lib/data/account'
import { ORDER_STATUS_LABELS } from '@/lib/domain/stages'
import { formatINR } from '@/lib/money'

const dateFmt = new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Kolkata' })

export default async function AccountOrdersPage() {
  const customer = await requireCustomer('/account')
  const [orders, credit] = await Promise.all([listMyOrders(customer.id), creditBalance(customer.id)])

  return (
    <div className="flex flex-col gap-6">
      {credit > 0 && (
        <p className="rounded-lg border border-gold/40 bg-gold-light/20 px-4 py-3 text-sm">
          You have <span className="font-semibold">{formatINR(credit)}</span> of store credit. It is used at checkout.
        </p>
      )}
      <h2 className="text-3xl">Your orders</h2>
      {orders.length === 0 ? (
        <EmptyState
          title="No orders yet"
          action={
            <LinkButton href="/design" className="mt-2">
              Design your outfit
            </LinkButton>
          }
        >
          When you order, you can follow every step here, from cutting to your trial.
        </EmptyState>
      ) : (
        <ul className="flex flex-col gap-3">
          {orders.map((o) => (
            <li key={o.number}>
              <Link
                href={`/account/orders/${o.number}`}
                className="flex items-center gap-4 rounded-xl border border-ink/10 bg-white p-4 transition-colors hover:border-gold/60"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold">{o.number}</span>
                    <Badge tone={o.status === 'CANCELLED' ? 'maroon' : o.status === 'PENDING_PAYMENT' ? 'gold' : 'emerald'}>
                      {ORDER_STATUS_LABELS[o.status]}
                    </Badge>
                  </div>
                  <p className="mt-1 truncate text-sm text-ink/70">
                    {o.items.map((i) => i.title).join(', ')} · {dateFmt.format(o.createdAt)}
                  </p>
                </div>
                <div className="text-right text-sm">
                  <p className="font-semibold">{formatINR(o.total)}</p>
                  {o.amountPaid < o.total && o.status !== 'CANCELLED' && (
                    <p className="text-ink/65">{formatINR(o.total - o.amountPaid)} to pay</p>
                  )}
                </div>
                <ChevronRight className="h-5 w-5 shrink-0 text-ink/40" aria-hidden />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
