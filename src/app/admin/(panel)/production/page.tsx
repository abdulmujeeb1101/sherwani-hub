// The workshop board: every outfit being made, in a column per stage, soonest due first. Tailors
// see this too, so it shows only first names and order numbers.
import type { Metadata } from 'next'
import Link from 'next/link'
import { moveAlterationAction } from '@/actions/admin/orders'
import { ActionForm, SubmitButton } from '@/components/admin/ActionForm'
import { Badge } from '@/components/ui/Badge'
import { requireStaff } from '@/lib/auth/session'
import { ALTERATION_LABELS, nextAlterationSteps, openAlterations } from '@/lib/data/alterations'
import { activeTailors, productionBoard } from '@/lib/data/production'
import { STAGES } from '@/lib/domain/stages'
import { cn } from '@/lib/cn'
import { STAGE_NAMES } from '@/lib/stage-names'

export const metadata: Metadata = { title: 'Production' }

const dayFmt = new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', timeZone: 'UTC' })
const showDay = (d: string) => dayFmt.format(new Date(`${d}T00:00:00Z`))

export default async function ProductionPage({ searchParams }: PageProps<'/admin/production'>) {
  const staff = await requireStaff()
  const params = await searchParams
  const tailors = await activeTailors()
  // ?tailor=all | none | <staff id>. Tailors start with their own outfits; everyone else with all.
  const asked = typeof params.tailor === 'string' ? params.tailor : staff.role === 'TAILOR' ? staff.id : 'all'
  const filter = asked === 'none' ? 'NONE' : tailors.some((t) => t.id === asked) ? asked : undefined
  const [board, alterations] = await Promise.all([productionBoard({ tailorId: filter }), openAlterations()])
  // Tailors do the work steps; handing back and cancelling are for the front desk.
  const steps = (status: (typeof alterations)[number]['status']) =>
    nextAlterationSteps(status).filter((to) => staff.role !== 'TAILOR' || (to !== 'DONE' && to !== 'CANCELLED'))
  const columns = STAGES.filter((s) => s !== 'DELIVERED')
  const total = columns.reduce((n, s) => n + board[s].length, 0)
  const late = columns.reduce((n, s) => n + board[s].filter((i) => i.late).length, 0)

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
        <h1 className="text-4xl">Production</h1>
        <p className="text-sm text-ink/70">
          {total} {total === 1 ? 'outfit' : 'outfits'} {filter === undefined ? 'in the workshop' : filter === 'NONE' ? 'not given to a tailor' : `with ${tailors.find((t) => t.id === filter)?.name}`}
          {late > 0 && <span className="font-semibold text-maroon"> · {late} late</span>}
        </p>
      </div>

      <nav aria-label="Whose outfits" className="flex flex-wrap gap-1">
        {[
          { key: 'all', label: 'All', active: filter === undefined },
          ...tailors.map((t) => ({ key: t.id, label: t.id === staff.id ? `Mine (${t.name})` : t.name, active: filter === t.id })),
          { key: 'none', label: 'Not given to anyone', active: filter === 'NONE' },
        ].map((tab) => (
          <Link
            key={tab.key}
            href={`/admin/production?tailor=${tab.key}`}
            aria-current={tab.active ? 'page' : undefined}
            className={cn('rounded-full px-4 py-1.5 text-sm font-semibold', tab.active ? 'bg-emerald text-ivory' : 'border border-ink/10 bg-white text-emerald hover:bg-emerald/10')}
          >
            {tab.label}
          </Link>
        ))}
      </nav>

      <div className="-mx-4 overflow-x-auto px-4 pb-2 sm:-mx-8 sm:px-8">
        <ol className="flex min-w-max gap-4" aria-label="Stages">
          {columns.map((stage) => (
            <li key={stage} className="flex w-64 shrink-0 flex-col gap-3 rounded-xl bg-cream/60 p-3">
              <h2 className="flex items-center justify-between px-1 font-sans text-sm font-semibold uppercase tracking-wide text-ink/80">
                {STAGE_NAMES[stage]}
                <span className="rounded-full bg-white px-2 py-0.5 text-xs text-ink/70">{board[stage].length}</span>
              </h2>
              {board[stage].length === 0 ? (
                <p className="px-1 text-xs text-ink/55">Nothing here</p>
              ) : (
                <ul className="flex flex-col gap-2">
                  {board[stage].map((item) => (
                    <li key={item.id}>
                      <Link
                        href={`/admin/production/item/${item.id}`}
                        className={cn(
                          'block rounded-lg border bg-white p-3 text-sm shadow-sm transition-colors hover:border-gold',
                          item.late ? 'border-maroon/50' : 'border-ink/10',
                        )}
                      >
                        <p className="font-semibold">{item.title}</p>
                        <p className="text-ink/70">
                          {item.orderNumber}
                          {(item.personName ?? item.customerFirstName) && ` · ${item.personName ?? item.customerFirstName}`}
                        </p>
                        {item.tailorName && <p className="text-xs text-ink/60">With {item.tailorName}</p>}
                        <div className="mt-2 flex flex-wrap gap-1">
                          {item.dueDate && <Badge tone={item.late ? 'maroon' : 'neutral'}>{item.late ? 'Late' : 'Due'} {showDay(item.dueDate)}</Badge>}
                          {item.trialDate && <Badge tone="gold">Trial {showDay(item.trialDate)}</Badge>}
                          {item.rush && <Badge tone="maroon">Rush</Badge>}
                          {item.measurementStatus !== 'CONFIRMED' && item.measurementStatus !== 'NOT_NEEDED' && (stage === 'NEW' || stage === 'FABRIC_READY') && (
                            <Badge tone="gold">Measurements to confirm</Badge>
                          )}
                        </div>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </li>
          ))}
        </ol>
      </div>

      <section aria-labelledby="alterations" className="flex flex-col gap-3">
        <h2 id="alterations" className="text-2xl">
          Alterations <span className="text-base font-normal text-ink/65">({alterations.length} open)</span>
        </h2>
        {alterations.length === 0 ? (
          <p className="text-sm text-ink/65">No alterations waiting.</p>
        ) : (
          <div className="-mx-4 overflow-x-auto px-4 pb-2 sm:-mx-8 sm:px-8">
            <ol className="flex min-w-max gap-4">
              {(['REQUESTED', 'IN_PROGRESS', 'READY'] as const).map((status) => (
                <li key={status} className="flex w-72 shrink-0 flex-col gap-3 rounded-xl bg-gold-light/20 p-3">
                  <h3 className="px-1 font-sans text-sm font-semibold uppercase tracking-wide text-ink/80">{ALTERATION_LABELS[status]}</h3>
                  <ul className="flex flex-col gap-2">
                    {alterations
                      .filter((a) => a.status === status)
                      .map((a) => (
                        <li key={a.id} className="rounded-lg border border-ink/10 bg-white p-3 text-sm shadow-sm">
                          <Link href={`/admin/production/item/${a.itemId}`} className="font-semibold hover:underline">
                            {a.itemTitle}
                          </Link>
                          <p className="text-ink/70">
                            {a.orderNumber}
                            {a.customerFirstName && ` · ${a.customerFirstName}`}
                          </p>
                          <p className="mt-1">{a.description}</p>
                          {staff.role !== 'TAILOR' && (
                            <div className="mt-2 flex flex-wrap gap-1">
                              <Badge tone={a.free || a.paid ? 'emerald' : 'gold'}>{a.free ? 'Free' : a.paid ? 'Paid' : 'To be paid'}</Badge>
                            </div>
                          )}
                          <div className="mt-2 flex flex-wrap gap-2">
                            {steps(a.status)
                              .filter((to) => to !== 'CANCELLED')
                              .map((to) => (
                                <ActionForm key={to} action={moveAlterationAction.bind(null, a.id, to)}>
                                  <SubmitButton pendingLabel="Moving…">{`Move to ${ALTERATION_LABELS[to].toLowerCase()}`}</SubmitButton>
                                </ActionForm>
                              ))}
                          </div>
                        </li>
                      ))}
                  </ul>
                </li>
              ))}
            </ol>
          </div>
        )}
      </section>
    </div>
  )
}
