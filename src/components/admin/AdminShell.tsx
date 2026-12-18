// The staff area frame: emerald sidebar (top bar on phones), plain ivory pages.
import type { ReactNode } from 'react'
import { Buta } from '@/components/ui/motifs'
import { Sidebar } from '@/components/admin/Sidebar'

export function AdminShell({
  staff,
  actions,
  children,
}: {
  staff: { name: string; role: 'OWNER' | 'SALES' | 'TAILOR' }
  /** Top-right controls, e.g. the log-out button. */
  actions?: ReactNode
  children: ReactNode
}) {
  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[15rem_1fr] print:block">
      <aside className="surface-emerald print:hidden lg:sticky lg:top-0 lg:h-dvh lg:overflow-y-auto">
        <div className="flex items-center gap-2 px-6 pt-5 pb-2">
          <Buta className="h-6 w-6 text-gold-light" />
          <span className="font-label-caps text-sm text-gold-light">Shop admin</span>
        </div>
        <Sidebar role={staff.role} />
      </aside>
      <div className="flex min-w-0 flex-col">
        <header className="flex items-center justify-between gap-4 border-b print:hidden border-ink/10 bg-white px-4 py-3 sm:px-8">
          <p className="text-sm text-ink/75">
            Signed in as <span className="font-semibold text-ink">{staff.name}</span>{' '}
            <span className="text-ink/60">({staff.role.toLowerCase()})</span>
          </p>
          {actions}
        </header>
        <main id="main" className="flex-1 px-4 py-6 sm:px-8 sm:py-8 print:p-0">
          {children}
        </main>
      </div>
    </div>
  )
}
