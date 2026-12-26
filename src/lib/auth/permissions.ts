// What each staff role may do (design §5.12). Server actions check `can()` before touching data.
import type { StaffRole } from '@/generated/prisma/client'

export const PERMISSIONS = [
  'orders.read',
  'orders.write',
  'orders.price',
  'orders.refund',
  'orders.override',
  'production.read',
  'production.write',
  'customers.read',
  'catalog.write',
  'content.write',
  'settings.write',
  'staff.write',
  'reports.read',
  'messages.write',
] as const
export type Permission = (typeof PERMISSIONS)[number]

const BY_ROLE: Record<StaffRole, ReadonlySet<Permission>> = {
  OWNER: new Set(PERMISSIONS),
  SALES: new Set<Permission>([
    'orders.read',
    'orders.write',
    'orders.price',
    'production.read',
    'production.write',
    'customers.read',
    'catalog.write',
    'content.write',
    'messages.write',
  ]),
  // Tailors see the work, never customer contact details or money.
  TAILOR: new Set<Permission>(['production.read', 'production.write']),
}

export function can(role: StaffRole, permission: Permission): boolean {
  return BY_ROLE[role].has(permission)
}

/**
 * Owners must use 2-step sign-in in production (design §9). True while an owner still has to set
 * it up: until then every staff page sends them to /admin/two-step.
 */
export function needsTwoStepSetup(
  staff: { role: StaffRole; totpSecret: string | null },
  nodeEnv: string | undefined = process.env.NODE_ENV,
): boolean {
  return nodeEnv === 'production' && staff.role === 'OWNER' && !staff.totpSecret
}
