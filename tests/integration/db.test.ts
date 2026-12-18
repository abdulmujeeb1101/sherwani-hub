import { afterAll, describe, expect, it } from 'vitest'
import { db } from '@/lib/db'

afterAll(async () => {
  await db.$disconnect()
})

describe('database', () => {
  it('Setting round-trips', async () => {
    await db.setting.upsert({
      where: { key: 'probe' },
      create: { key: 'probe', value: { a: 1 } },
      update: { value: { a: 1 } },
    })

    const row = await db.setting.findUnique({ where: { key: 'probe' } })

    expect(row?.value).toEqual({ a: 1 })
  })
})
