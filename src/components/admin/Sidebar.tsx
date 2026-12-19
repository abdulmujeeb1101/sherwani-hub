'use client'
// Staff navigation. Each role sees only the screens it may use (design §5.12).
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import {
  Calendar,
  Inbox,
  LayoutDashboard,
  MessageCircle,
  Package,
  Palette,
  Scissors,
  Settings,
  Shirt,
  Ticket,
  UserCog,
  Users,
  History,
  KeyRound,
  Mail,
  SlidersHorizontal,
  type LucideIcon,
} from 'lucide-react'
import { cn } from '@/lib/cn'

type Role = 'OWNER' | 'SALES' | 'TAILOR'
type Item = { href: string; label: string; icon: LucideIcon; roles: Role[] }

const ALL: Role[] = ['OWNER', 'SALES']
export const ADMIN_NAV: Item[] = [
  { href: '/admin', label: 'Dashboard', icon: LayoutDashboard, roles: ALL },
  { href: '/admin/orders', label: 'Orders', icon: Package, roles: ALL },
  { href: '/admin/production', label: 'Production', icon: Scissors, roles: ['OWNER', 'SALES', 'TAILOR'] },
  { href: '/admin/appointments', label: 'Appointments', icon: Calendar, roles: ALL },
  { href: '/admin/quotes', label: 'Quotes', icon: Inbox, roles: ALL },
  { href: '/admin/customers', label: 'Customers', icon: Users, roles: ALL },
  { href: '/admin/styles', label: 'Styles', icon: Shirt, roles: ALL },
  { href: '/admin/fabrics', label: 'Fabrics', icon: Palette, roles: ALL },
  { href: '/admin/options', label: 'Options', icon: SlidersHorizontal, roles: ALL },
  { href: '/admin/coupons', label: 'Coupons', icon: Ticket, roles: ALL },
  { href: '/admin/enquiries', label: 'Enquiries', icon: Mail, roles: ALL },
  { href: '/admin/messages', label: 'Messages', icon: MessageCircle, roles: ALL },
  { href: '/admin/staff', label: 'Staff', icon: UserCog, roles: ['OWNER'] },
  { href: '/admin/settings', label: 'Settings', icon: Settings, roles: ['OWNER'] },
  { href: '/admin/audit', label: 'Audit log', icon: History, roles: ['OWNER'] },
  { href: '/admin/account', label: 'My account', icon: KeyRound, roles: ['OWNER', 'SALES', 'TAILOR'] },
]

export function Sidebar({ role }: { role: Role }) {
  const pathname = usePathname()
  const items = ADMIN_NAV.filter((i) => i.roles.includes(role))
  return (
    <nav aria-label="Admin">
      <ul className="flex gap-1 overflow-x-auto px-3 py-2 lg:flex-col lg:overflow-visible lg:px-3 lg:py-4">
        {items.map(({ href, label, icon: Icon }) => {
          const active = href === '/admin' ? pathname === href : pathname.startsWith(href)
          return (
            <li key={href} className="shrink-0">
              <Link
                href={href}
                aria-current={active ? 'page' : undefined}
                className={cn(
                  'flex items-center gap-3 rounded-md px-3 py-2.5 text-sm font-semibold transition-colors',
                  active ? 'bg-ivory/15 text-gold-light' : 'text-ivory/85 hover:bg-ivory/10 hover:text-ivory',
                )}
              >
                <Icon className="h-4 w-4" aria-hidden />
                {label}
              </Link>
            </li>
          )
        })}
      </ul>
    </nav>
  )
}
