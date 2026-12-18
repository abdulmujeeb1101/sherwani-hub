import { afterAll, beforeEach, describe, expect, it } from 'vitest'
import { db } from '@/lib/db'
import { enqueueMessage } from '@/lib/integrations/messaging/outbox'
import { POST } from '@/app/api/cron/route'

const call = (auth?: string) =>
  POST(new Request('http://localhost/api/cron', { method: 'POST', headers: auth ? { authorization: auth } : {} }))

beforeEach(async () => {
  await db.notification.deleteMany()
})

afterAll(async () => {
  await db.$disconnect()
})

describe('POST /api/cron', () => {
  it('refuses a call without the secret', async () => {
    expect((await call()).status).toBe(401)
    expect((await call('Bearer wrong-secret')).status).toBe(401)
  })

  it('runs one worker tick with the secret and sends due messages', async () => {
    await enqueueMessage({ channel: 'SMS', to: '+919876543210', template: 'OTP', vars: { code: '654321', shop: 'Sherwani Hub' } })

    const res = await call(`Bearer ${process.env.CRON_SECRET}`)

    expect(res.status).toBe(200)
    expect(await res.json()).toMatchObject({ ok: true, sent: 1, errors: [] })
    expect(await db.notification.count({ where: { status: 'SENT' } })).toBe(1)
  })
})
