// Customers (owner and sales): search by name, phone or email.
import type { Metadata } from 'next'
import Link from 'next/link'
import { Search } from 'lucide-react'
import { DataTable } from '@/components/admin/DataTable'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { requireStaff } from '@/lib/auth/session'
import { customerList } from '@/lib/data/admin-customers'

export const metadata: Metadata = { title: 'Customers' }

const day = (d: Date) => d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Kolkata' })

export default async function CustomersPage({ searchParams }: PageProps<'/admin/customers'>) {
  await requireStaff('OWNER', 'SALES')
  const { q } = await searchParams
  const search = typeof q === 'string' ? q.slice(0, 80) : ''
  const customers = await customerList(search)
  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-4xl">Customers</h1>
      <form action="/admin/customers" className="flex max-w-xl items-end gap-2" role="search">
        <Input label="Search by name, phone or email" name="q" defaultValue={search} className="flex-1" />
        <Button type="submit" variant="outline">
          <Search className="h-4 w-4" aria-hidden /> Search
        </Button>
      </form>
      <DataTable
        caption="Customers"
        rows={customers.filter((c) => !c.phone.startsWith('deleted'))}
        rowKey={(c) => c.id}
        empty={search ? 'Nobody matches that search.' : 'No customers yet.'}
        columns={[
          {
            header: 'Name',
            cell: (c) => (
              <Link href={`/admin/customers/${c.id}`} className="font-semibold text-emerald underline">
                {c.name ?? 'No name yet'}
              </Link>
            ),
          },
          { header: 'Phone', cell: (c) => c.phone },
          { header: 'Email', cell: (c) => c.email ?? '—' },
          { header: 'Orders', cell: (c) => c._count.orders, className: 'text-right' },
          { header: 'Since', cell: (c) => day(c.createdAt) },
        ]}
      />
    </div>
  )
}
