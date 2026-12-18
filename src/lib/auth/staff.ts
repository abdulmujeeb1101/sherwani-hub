// Staff sign-in: email + password (bcrypt), plus a 2-step code (TOTP) when the account has one.
import bcrypt from 'bcryptjs'
import { TOTP } from 'otpauth'
import type { StaffUser } from '@/generated/prisma/client'
import { db } from '@/lib/db'
import { hit } from '@/lib/auth/rate-limit'

const BCRYPT_COST = 12
let dummyHash: string | undefined

export function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, BCRYPT_COST)
}

export async function verifyStaffLogin(
  email: string,
  password: string,
  totp: string | undefined,
): Promise<{ ok: true; staff: StaffUser } | { ok: false; reason: 'INVALID' | 'TOTP_REQUIRED' | 'RATE_LIMITED' }> {
  const normalized = email.trim().toLowerCase()
  if (!(await hit(`staff-login:${normalized}`, 5, 15 * 60))) return { ok: false, reason: 'RATE_LIMITED' }

  const staff = await db.staffUser.findUnique({ where: { email: normalized } })
  // Compare even when there is no such account, so the reply takes the same time.
  dummyHash ??= await bcrypt.hash('no-such-account', BCRYPT_COST)
  const passwordOk = await bcrypt.compare(password, staff?.passwordHash ?? dummyHash)
  if (!staff || !passwordOk || !staff.active) return { ok: false, reason: 'INVALID' }

  if (staff.totpSecret) {
    if (!totp?.trim()) return { ok: false, reason: 'TOTP_REQUIRED' }
    const delta = new TOTP({ secret: staff.totpSecret }).validate({ token: totp.trim(), window: 1 })
    if (delta === null) return { ok: false, reason: 'INVALID' }
  }
  return { ok: true, staff }
}
