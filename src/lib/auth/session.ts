// Sign-in sessions: a random token in an httpOnly cookie; the database keeps only its sha256.
import { createHash, randomBytes } from 'node:crypto'
import { cache } from 'react'
import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'
import type { SessionKind, StaffRole } from '@/generated/prisma/client'
import { db } from '@/lib/db'
import { needsTwoStepSetup } from '@/lib/auth/permissions'

export const SESSION_COOKIE: Record<SessionKind, string> = { CUSTOMER: 'sh_session', STAFF: 'sh_admin' }
const TTL_MS: Record<SessionKind, number> = { CUSTOMER: 30 * 24 * 60 * 60_000, STAFF: 12 * 60 * 60_000 }

export const hashToken = (token: string) => createHash('sha256').update(token).digest('hex')

/** Stores a new session and returns its raw token (only the cookie ever holds it). */
export async function createSessionRecord(kind: SessionKind, subjectId: string) {
  const token = randomBytes(32).toString('base64url')
  const expiresAt = new Date(Date.now() + TTL_MS[kind])
  await db.session.create({
    data: {
      tokenHash: hashToken(token),
      kind,
      expiresAt,
      customerId: kind === 'CUSTOMER' ? subjectId : null,
      staffId: kind === 'STAFF' ? subjectId : null,
    },
  })
  return { token, expiresAt }
}

/** The live session for a token, or null (wrong kind, expired, deleted customer, switched-off staff). */
export async function findSession(kind: SessionKind, token: string) {
  const session = await db.session.findUnique({
    where: { tokenHash: hashToken(token) },
    include: { customer: true, staff: true },
  })
  if (!session || session.kind !== kind) return null
  if (session.expiresAt.getTime() <= Date.now()) {
    await db.session.deleteMany({ where: { id: session.id } })
    return null
  }
  if (kind === 'CUSTOMER' && (!session.customer || session.customer.deletedAt)) return null
  if (kind === 'STAFF' && (!session.staff || !session.staff.active)) return null
  return session
}

/** Signs in: new session + cookie (Lax for customers, Strict for staff). */
export async function createSession(kind: SessionKind, subjectId: string): Promise<void> {
  const { token, expiresAt } = await createSessionRecord(kind, subjectId)
  const jar = await cookies()
  jar.set(SESSION_COOKIE[kind], token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: kind === 'STAFF' ? 'strict' : 'lax',
    path: '/',
    expires: expiresAt,
  })
}

/** Signs out: deletes the session and the cookie. */
export async function destroySession(kind: SessionKind): Promise<void> {
  const jar = await cookies()
  const token = jar.get(SESSION_COOKIE[kind])?.value
  if (token) await db.session.deleteMany({ where: { tokenHash: hashToken(token) } })
  jar.delete(SESSION_COOKIE[kind])
}

/** The signed-in customer, or null. Cached per request. */
export const getCustomer = cache(async () => {
  const token = (await cookies()).get(SESSION_COOKIE.CUSTOMER)?.value
  return token ? ((await findSession('CUSTOMER', token))?.customer ?? null) : null
})

export async function requireCustomer(nextPath = '/account') {
  const customer = await getCustomer()
  if (!customer) redirect(`/login?next=${encodeURIComponent(nextPath)}`)
  return customer
}

/** The signed-in staff member, or null. Cached per request. */
export const getStaff = cache(async () => {
  const token = (await cookies()).get(SESSION_COOKIE.STAFF)?.value
  return token ? ((await findSession('STAFF', token))?.staff ?? null) : null
})

/**
 * The signed-in staff member with one of `roles` (any role when none given); otherwise redirects.
 * An owner who still has to switch on 2-step sign-in (production) is sent to do that first.
 */
export async function requireStaff(...roles: StaffRole[]) {
  const staff = await getStaff()
  if (!staff) redirect('/admin/login')
  if (needsTwoStepSetup(staff)) redirect('/admin/two-step')
  if (roles.length && !roles.includes(staff.role)) {
    redirect(staff.role === 'TAILOR' ? '/admin/production' : '/admin')
  }
  return staff
}

/** Any signed-in staff member, even before 2-step sign-in is set up: only for setting it up. */
export async function requireStaffForTwoStepSetup() {
  const staff = await getStaff()
  if (!staff) redirect('/admin/login')
  return staff
}
