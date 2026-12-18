import type { Metadata } from 'next'
import { LogOut } from 'lucide-react'
import { staffLogout } from '@/actions/auth'
import { AdminShell } from '@/components/admin/AdminShell'
import { Button } from '@/components/ui/Button'
import { requireStaff } from '@/lib/auth/session'

export const metadata: Metadata = { title: { default: 'Shop admin', template: '%s · Shop admin' }, robots: { index: false, follow: false } }

export default async function AdminPanelLayout({ children }: LayoutProps<'/admin'>) {
  const staff = await requireStaff()
  return (
    <AdminShell
      staff={{ name: staff.name, role: staff.role }}
      actions={
        <form action={staffLogout}>
          <Button type="submit" variant="ghost" size="sm">
            <LogOut className="h-4 w-4" aria-hidden /> Sign out
          </Button>
        </form>
      }
    >
      {children}
    </AdminShell>
  )
}
