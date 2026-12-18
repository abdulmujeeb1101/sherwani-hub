import { randomBytes } from 'node:crypto'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { db } from '@/lib/db'
import { getSettings, updateSettings } from '@/lib/settings'

let staffId: string

beforeAll(async () => {
  const staff = await db.staffUser.create({
    data: {
      name: 'Settings Test Owner',
      email: `owner-${randomBytes(4).toString('hex')}@test.local`,
      passwordHash: 'not-a-real-hash',
      role: 'OWNER',
    },
  })
  staffId = staff.id
})

afterAll(async () => {
  await db.setting.deleteMany({ where: { key: 'payments' } })
  await db.$disconnect()
})

describe('stored settings', () => {
  it('a saved value wins over the default and is audited', async () => {
    await updateSettings('payments', { advancePercent: 40, minAdvance: 100000 }, staffId)

    const settings = await getSettings()
    expect(settings.payments.advancePercent).toBe(40)
    expect(settings.deadline.baseDays.SHERWANI).toBe(18)

    const audit = await db.auditLog.findFirst({
      where: { entity: 'Setting', entityId: 'payments', staffId },
    })
    expect(audit?.action).toBe('settings.update')
    expect(audit?.after).toEqual({ advancePercent: 40, minAdvance: 100000 })
  })

  it('an invalid value is refused and nothing is stored', async () => {
    await expect(
      updateSettings('payments', { advancePercent: 150, minAdvance: 100000 }, staffId),
    ).rejects.toMatchObject({ name: 'ZodError' })

    const settings = await getSettings()
    expect(settings.payments.advancePercent).toBe(40)
  })
})
