// Staff accounts (owner only) and each person's own sign-in: password and 2-step codes (TOTP).
// There is always at least one active owner, and nobody can lock themselves out by mistake.
import { randomInt } from 'node:crypto'
import bcrypt from 'bcryptjs'
import { Secret, TOTP } from 'otpauth'
import QRCode from 'qrcode'
import { z } from 'zod'
import type { Prisma, StaffRole, StaffUser } from '@/generated/prisma/client'
import { db } from '@/lib/db'
import { needsTwoStepSetup } from '@/lib/auth/permissions'
import { hashToken } from '@/lib/auth/session'
import { hashPassword } from '@/lib/auth/staff'

export type StaffErrorCode =
  | 'FORBIDDEN'
  | 'BAD_INPUT'
  | 'EMAIL_TAKEN'
  | 'NOT_FOUND'
  | 'SELF'
  | 'LAST_OWNER'
  | 'WRONG_CODE'
  | 'WRONG_PASSWORD'
  | 'TWO_STEP_REQUIRED'
type Failure = { ok: false; code: StaffErrorCode }

const NewStaff = z.object({
  name: z.string().trim().min(1).max(80),
  email: z.email().max(200),
  role: z.enum(['OWNER', 'SALES', 'TAILOR']),
})

const PASSWORD_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789'
/** A one-time password the owner passes on; the person changes it after signing in. */
const tempPassword = () => Array.from({ length: 14 }, () => PASSWORD_ALPHABET[randomInt(0, PASSWORD_ALPHABET.length)]).join('')

async function audit(tx: Prisma.TransactionClient, staff: StaffUser, action: string, entityId: string, after: Prisma.InputJsonValue) {
  await tx.auditLog.create({ data: { staffId: staff.id, action, entity: 'StaffUser', entityId, after } })
}

export async function createStaff(owner: StaffUser, input: z.input<typeof NewStaff>): Promise<{ ok: true; id: string; password: string } | Failure> {
  if (owner.role !== 'OWNER') return { ok: false, code: 'FORBIDDEN' }
  const parsed = NewStaff.safeParse({ ...input, email: String(input.email ?? '').trim().toLowerCase() })
  if (!parsed.success) return { ok: false, code: 'BAD_INPUT' }
  const password = tempPassword()
  const passwordHash = await hashPassword(password)
  try {
    return await db.$transaction(async (tx) => {
      const created = await tx.staffUser.create({ data: { ...parsed.data, passwordHash } })
      await audit(tx, owner, 'staff.create', created.id, { name: created.name, email: created.email, role: created.role })
      return { ok: true as const, id: created.id, password }
    })
  } catch (e) {
    if ((e as { code?: string }).code === 'P2002') return { ok: false, code: 'EMAIL_TAKEN' }
    throw e
  }
}

/** Fails if the change would leave no active owner. Call inside the transaction. */
async function keepsAnOwner(tx: Prisma.TransactionClient, target: StaffUser, change: { role?: StaffRole; active?: boolean }) {
  const stillOwner = (change.role ?? target.role) === 'OWNER' && (change.active ?? target.active)
  if (target.role !== 'OWNER' || !target.active || stillOwner) return true
  await tx.$queryRaw`SELECT 1 AS locked FROM (SELECT pg_advisory_xact_lock(hashtext('staff-owners'))) AS l`
  return (await tx.staffUser.count({ where: { role: 'OWNER', active: true, id: { not: target.id } } })) > 0
}

export async function setStaffRole(owner: StaffUser, id: string, role: StaffRole): Promise<{ ok: true } | Failure> {
  if (owner.role !== 'OWNER') return { ok: false, code: 'FORBIDDEN' }
  if (!['OWNER', 'SALES', 'TAILOR'].includes(role)) return { ok: false, code: 'BAD_INPUT' }
  return db.$transaction(async (tx) => {
    const target = await tx.staffUser.findUnique({ where: { id } })
    if (!target) return { ok: false, code: 'NOT_FOUND' } as const
    if (!(await keepsAnOwner(tx, target, { role }))) return { ok: false, code: 'LAST_OWNER' } as const
    await tx.staffUser.update({ where: { id }, data: { role } })
    // A new role means new permissions: sign them in again.
    if (role !== target.role) await tx.session.deleteMany({ where: { staffId: id } })
    await audit(tx, owner, 'staff.role', id, { from: target.role, to: role })
    return { ok: true } as const
  })
}

export async function setStaffActive(owner: StaffUser, id: string, active: boolean): Promise<{ ok: true } | Failure> {
  if (owner.role !== 'OWNER') return { ok: false, code: 'FORBIDDEN' }
  if (id === owner.id && !active) return { ok: false, code: 'SELF' }
  return db.$transaction(async (tx) => {
    const target = await tx.staffUser.findUnique({ where: { id } })
    if (!target) return { ok: false, code: 'NOT_FOUND' } as const
    if (!(await keepsAnOwner(tx, target, { active }))) return { ok: false, code: 'LAST_OWNER' } as const
    await tx.staffUser.update({ where: { id }, data: { active } })
    if (!active) await tx.session.deleteMany({ where: { staffId: id } })
    await audit(tx, owner, active ? 'staff.activate' : 'staff.deactivate', id, { active })
    return { ok: true } as const
  })
}

/** A new one-time password for someone who forgot theirs (and their 2-step codes are kept). */
export async function resetStaffPassword(owner: StaffUser, id: string): Promise<{ ok: true; password: string } | Failure> {
  if (owner.role !== 'OWNER') return { ok: false, code: 'FORBIDDEN' }
  const password = tempPassword()
  const passwordHash = await hashPassword(password)
  return db.$transaction(async (tx) => {
    const changed = await tx.staffUser.updateMany({ where: { id }, data: { passwordHash } })
    if (changed.count === 0) return { ok: false, code: 'NOT_FOUND' } as const
    await tx.session.deleteMany({ where: { staffId: id } })
    await audit(tx, owner, 'staff.password_reset', id, {})
    return { ok: true, password } as const
  })
}

/** Turns off someone's 2-step codes (a lost phone). They can set them up again after signing in. */
export async function resetStaffTotp(owner: StaffUser, id: string): Promise<{ ok: true } | Failure> {
  if (owner.role !== 'OWNER') return { ok: false, code: 'FORBIDDEN' }
  return db.$transaction(async (tx) => {
    const changed = await tx.staffUser.updateMany({ where: { id }, data: { totpSecret: null } })
    if (changed.count === 0) return { ok: false, code: 'NOT_FOUND' } as const
    await audit(tx, owner, 'staff.totp_reset', id, {})
    return { ok: true } as const
  })
}

/**
 * The way back in when the only owner has lost the phone with their 2-step codes: whoever runs the
 * server (shell and database access) runs `npm run staff:reset-2step -- <email>`. It clears that
 * person's 2-step codes and signs them out everywhere; they set the codes up again at next sign-in.
 */
export async function resetTwoStepFromServer(email: string): Promise<{ ok: true; name: string } | { ok: false; code: 'NOT_FOUND' }> {
  const person = await db.staffUser.findUnique({ where: { email: email.trim().toLowerCase() } })
  if (!person) return { ok: false, code: 'NOT_FOUND' }
  await db.$transaction(async (tx) => {
    await tx.staffUser.update({ where: { id: person.id }, data: { totpSecret: null } })
    await tx.session.deleteMany({ where: { staffId: person.id } })
    await tx.auditLog.create({ data: { action: 'staff.totp_reset_server', entity: 'StaffUser', entityId: person.id, after: { by: 'server command' } } })
  })
  return { ok: true, name: person.name }
}

/**
 * Changes one's own password and signs out every other session of that person (a password may be
 * changed because it leaked), keeping only the one making the change (`keepToken`, its cookie).
 */
export async function changeOwnPassword(
  staff: StaffUser,
  current: string,
  next: string,
  opts: { keepToken?: string } = {},
): Promise<{ ok: true } | Failure> {
  if (next.length < 10 || next.length > 200) return { ok: false, code: 'BAD_INPUT' }
  const me = await db.staffUser.findUnique({ where: { id: staff.id } })
  if (!me || !(await bcrypt.compare(current, me.passwordHash))) return { ok: false, code: 'WRONG_PASSWORD' }
  const passwordHash = await hashPassword(next)
  const keep = opts.keepToken ? hashToken(opts.keepToken) : null
  await db.$transaction(async (tx) => {
    await tx.staffUser.update({ where: { id: staff.id }, data: { passwordHash } })
    await tx.session.deleteMany({ where: { staffId: staff.id, ...(keep ? { NOT: { tokenHash: keep } } : {}) } })
    await audit(tx, staff, 'staff.password_change', staff.id, {})
  })
  return { ok: true }
}

const ISSUER = 'Sherwani Hub'

/** A new secret for an authenticator app, as a link and a QR code. Nothing is saved yet. */
export async function startTotpSetup(staff: StaffUser): Promise<{ secret: string; uri: string; qrSvg: string }> {
  const totp = new TOTP({ issuer: ISSUER, label: staff.email, secret: new Secret({ size: 20 }) })
  const uri = totp.toString()
  const qrSvg = await QRCode.toString(uri, { type: 'svg', margin: 1, width: 220 })
  return { secret: totp.secret.base32, uri, qrSvg }
}

/** Saves the secret once the person proves their app shows the right code. */
export async function confirmTotp(staff: StaffUser, secret: string, code: string): Promise<{ ok: true } | Failure> {
  if (!/^[A-Z2-7]{16,64}$/.test(secret) || !/^\d{6}$/.test(code.trim())) return { ok: false, code: 'WRONG_CODE' }
  if (new TOTP({ secret }).validate({ token: code.trim(), window: 1 }) === null) return { ok: false, code: 'WRONG_CODE' }
  await db.$transaction(async (tx) => {
    await tx.staffUser.update({ where: { id: staff.id }, data: { totpSecret: secret } })
    await audit(tx, staff, 'staff.totp_on', staff.id, {})
  })
  return { ok: true }
}

/** Turns off one's own 2-step codes, with a current code. */
export async function disableOwnTotp(staff: StaffUser, code: string): Promise<{ ok: true } | Failure> {
  const me = await db.staffUser.findUnique({ where: { id: staff.id } })
  if (!me?.totpSecret) return { ok: true }
  if (needsTwoStepSetup({ role: me.role, totpSecret: null })) return { ok: false, code: 'TWO_STEP_REQUIRED' }
  if (new TOTP({ secret: me.totpSecret }).validate({ token: code.trim(), window: 1 }) === null) return { ok: false, code: 'WRONG_CODE' }
  await db.$transaction(async (tx) => {
    await tx.staffUser.update({ where: { id: staff.id }, data: { totpSecret: null } })
    await audit(tx, staff, 'staff.totp_off', staff.id, {})
  })
  return { ok: true }
}
