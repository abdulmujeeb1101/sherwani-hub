// Messages from the contact form, newest first; mark each done once answered.
import type { Metadata } from 'next'
import Link from 'next/link'
import { setEnquiryStatusAction } from '@/actions/admin/content'
import { ActionForm, SubmitButton } from '@/components/admin/ActionForm'
import { Badge } from '@/components/ui/Badge'
import { Card, CardBody } from '@/components/ui/Card'
import { EmptyState } from '@/components/ui/EmptyState'
import { requireStaff } from '@/lib/auth/session'
import { db } from '@/lib/db'
import { cn } from '@/lib/cn'

export const metadata: Metadata = { title: 'Enquiries' }

const when = (d: Date) => d.toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Kolkata' })

export default async function EnquiriesPage({ searchParams }: PageProps<'/admin/enquiries'>) {
  await requireStaff('OWNER', 'SALES')
  const { show } = await searchParams
  const status = show === 'done' ? 'DONE' : 'NEW'
  const enquiries = await db.enquiry.findMany({ where: { status }, orderBy: { createdAt: 'desc' }, take: 200 })
  const tab = (active: boolean) => cn('rounded-full border px-4 py-1.5 text-sm font-semibold', active ? 'border-emerald bg-emerald text-ivory' : 'border-ink/15 bg-white text-emerald')
  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-4xl">Enquiries</h1>
      <nav aria-label="Filter" className="flex gap-2">
        <Link href="/admin/enquiries" className={tab(status === 'NEW')} aria-current={status === 'NEW' ? 'page' : undefined}>
          To answer
        </Link>
        <Link href="/admin/enquiries?show=done" className={tab(status === 'DONE')} aria-current={status === 'DONE' ? 'page' : undefined}>
          Done
        </Link>
      </nav>
      {enquiries.length === 0 ? (
        <EmptyState title={status === 'NEW' ? 'Nothing to answer' : 'Nothing here yet'}>Messages from the contact page appear here.</EmptyState>
      ) : (
        enquiries.map((e) => (
          <Card key={e.id}>
            <CardBody className="flex flex-col gap-2">
              <div className="flex flex-wrap items-center gap-3">
                <span className="font-semibold">{e.name}</span>
                <a href={`tel:${e.phone}`} className="text-sm text-emerald underline">
                  {e.phone}
                </a>
                {e.email && (
                  <a href={`mailto:${e.email}`} className="text-sm text-emerald underline">
                    {e.email}
                  </a>
                )}
                <span className="text-sm text-ink/60">{when(e.createdAt)}</span>
                {e.status === 'DONE' && <Badge>Done</Badge>}
              </div>
              <p className="whitespace-pre-line">{e.message}</p>
              <ActionForm action={setEnquiryStatusAction.bind(null, e.id, e.status === 'NEW' ? 'DONE' : 'NEW')}>
                <SubmitButton variant="outline" pendingLabel="Saving…">
                  {e.status === 'NEW' ? 'Mark done' : 'Reopen'}
                </SubmitButton>
              </ActionForm>
            </CardBody>
          </Card>
        ))
      )}
    </div>
  )
}
