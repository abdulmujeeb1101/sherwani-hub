import { randomBytes } from 'node:crypto'
import { afterAll, beforeEach, describe, expect, it } from 'vitest'
import { db } from '@/lib/db'
import { renderTemplate } from '@/lib/integrations/messaging/templates'
import { enqueueMessage, processOutbox } from '@/lib/integrations/messaging/outbox'
import { createMetaSender } from '@/lib/integrations/messaging/whatsapp-meta'
import type { MessageSender, Senders } from '@/lib/integrations/messaging/types'

const ok = (name = 'fake'): MessageSender => ({ name, send: async () => ({ providerMessageId: `${name}-1` }) })
const failing: MessageSender = {
  name: 'broken',
  send: async () => {
    throw new Error('provider down')
  },
}
const senders = (over: Partial<Senders> = {}): Senders => ({
  WHATSAPP: ok('wa'),
  SMS: ok('sms'),
  EMAIL: ok('mail'),
  ...over,
})
const phone = () => `+919${randomBytes(4).readUInt32BE(0).toString().padStart(9, '0').slice(0, 9)}`

beforeEach(async () => {
  await db.notification.deleteMany()
})

afterAll(async () => {
  await db.$disconnect()
})

describe('templates', () => {
  it('fills in the variables', () => {
    expect(renderTemplate('STAGE_UPDATE', { number: 'SH-2026-00001', stage: 'Cutting has started', link: 'https://x/t' }).text).toBe(
      'Order SH-2026-00001: Cutting has started. Follow it here: https://x/t',
    )
  })

  it('refuses to send a message with a missing variable', () => {
    expect(() => renderTemplate('STAGE_UPDATE', { number: 'SH-2026-00001' })).toThrow(/stage/)
  })
})

describe('outbox', () => {
  it('skips a marketing message to someone who has not opted in', async () => {
    const customer = await db.customer.create({
      data: { phone: phone(), referralCode: `R${randomBytes(5).toString('hex')}`, marketingWhatsapp: false },
    })
    const row = await enqueueMessage({
      channel: 'WHATSAPP', to: customer.phone, template: 'ABANDONED_CART', marketing: true,
      customerId: customer.id, vars: { shop: 'Sherwani Hub', link: 'https://x/cart' },
    })
    expect(row.status).toBe('SKIPPED')
  })

  it('sends a queued message and keeps the exact text', async () => {
    const queued = await enqueueMessage({
      channel: 'WHATSAPP', to: '+919876543210', template: 'STAGE_UPDATE',
      vars: { number: 'SH-2026-00001', stage: 'Cutting has started', link: 'https://x/t' },
    })
    expect(queued.status).toBe('PENDING')

    expect(await processOutbox(50, senders())).toBe(1)

    const sent = await db.notification.findUniqueOrThrow({ where: { id: queued.id } })
    expect(sent.status).toBe('SENT')
    expect(sent.provider).toBe('wa')
    expect(sent.body).toBe('Order SH-2026-00001: Cutting has started. Follow it here: https://x/t')
  })

  it('sends right away when asked (OTP)', async () => {
    const row = await enqueueMessage(
      { channel: 'SMS', to: '+919876543210', template: 'OTP', vars: { code: '123456', shop: 'Sherwani Hub' }, immediate: true },
      { senders: senders() },
    )
    expect(row.status).toBe('SENT')
  })

  it('retries a failed send after 1 minute, then gives up after 4 tries', async () => {
    const row = await enqueueMessage({
      channel: 'EMAIL', to: 'a@b.test', template: 'BALANCE_LINK',
      vars: { number: 'SH-2026-00002', balance: '₹14,287', link: 'https://x/pay' },
    })

    const before = Date.now()
    await processOutbox(50, senders({ EMAIL: failing }))
    const first = await db.notification.findUniqueOrThrow({ where: { id: row.id } })
    expect(first.attempts).toBe(1)
    expect(first.status).toBe('PENDING')
    expect(first.sendAfter.getTime() - before).toBeGreaterThan(50_000)
    expect(first.sendAfter.getTime() - before).toBeLessThan(75_000)

    for (let i = 0; i < 3; i++) {
      await db.notification.update({ where: { id: row.id }, data: { sendAfter: new Date(0) } })
      await processOutbox(50, senders({ EMAIL: failing }))
    }
    const last = await db.notification.findUniqueOrThrow({ where: { id: row.id } })
    expect(last.attempts).toBe(4)
    expect(last.status).toBe('FAILED')
    expect(last.error).toContain('provider down')
  })

  it('falls back to SMS once when a WhatsApp update finally fails', async () => {
    const row = await enqueueMessage({
      channel: 'WHATSAPP', to: '+919876543210', template: 'TRIAL_READY',
      vars: { number: 'SH-2026-00003', link: 'https://x/book' },
    })
    for (let i = 0; i < 4; i++) {
      await db.notification.update({ where: { id: row.id }, data: { sendAfter: new Date(0) } })
      await processOutbox(50, senders({ WHATSAPP: failing }))
    }
    const sms = await db.notification.findMany({ where: { channel: 'SMS', to: '+919876543210' } })
    expect(sms).toHaveLength(1)
    expect(sms[0]!.body).toBe(row.body)
    expect(sms[0]!.status).toBe('PENDING')
  })

  it('never sends the same message twice when two workers run at once', async () => {
    for (let i = 0; i < 20; i++) {
      await enqueueMessage({
        channel: 'SMS', to: '+919876543210', template: 'OTP', vars: { code: String(100000 + i), shop: 'Sherwani Hub' },
      })
    }
    const sentIds: string[] = []
    const counting: MessageSender = {
      name: 'count',
      send: async (m) => {
        sentIds.push(m.id)
        return { providerMessageId: m.id }
      },
    }
    const [a, b] = await Promise.all([
      processOutbox(50, senders({ SMS: counting })),
      processOutbox(50, senders({ SMS: counting })),
    ])
    expect(a + b).toBe(20)
    expect(new Set(sentIds).size).toBe(20)
    expect(sentIds).toHaveLength(20)
  })
})

describe('WhatsApp Cloud API sender', () => {
  it('sends an approved template with the variables in order', async () => {
    let request: { url: string; init: RequestInit } | undefined
    const fakeFetch = (async (url: string, init: RequestInit) => {
      request = { url, init }
      return new Response(JSON.stringify({ messages: [{ id: 'wamid.123' }] }), { status: 200 })
    }) as unknown as typeof fetch
    const sender = createMetaSender({ token: 'tok', phoneNumberId: '555', version: 'v21.0', fetchImpl: fakeFetch })

    const result = await sender.send({
      id: 'n1', channel: 'WHATSAPP', to: '+919876543210', template: 'TRIAL_READY',
      body: 'ignored', whatsapp: { template: 'sh_trial_ready', params: ['SH-2026-00003', 'https://x/book'] },
    })

    expect(result.providerMessageId).toBe('wamid.123')
    expect(request!.url).toBe('https://graph.facebook.com/v21.0/555/messages')
    expect((request!.init.headers as Record<string, string>).Authorization).toBe('Bearer tok')
    expect(JSON.parse(String(request!.init.body))).toEqual({
      messaging_product: 'whatsapp',
      to: '919876543210',
      type: 'template',
      template: {
        name: 'sh_trial_ready',
        language: { code: 'en' },
        components: [
          { type: 'body', parameters: [{ type: 'text', text: 'SH-2026-00003' }, { type: 'text', text: 'https://x/book' }] },
        ],
      },
    })
  })

  it('reports a refused send as an error', async () => {
    const fakeFetch = (async () => new Response('{"error":{"message":"bad token"}}', { status: 401 })) as unknown as typeof fetch
    const sender = createMetaSender({ token: 'x', phoneNumberId: '1', version: 'v21.0', fetchImpl: fakeFetch })
    await expect(
      sender.send({ id: 'n', channel: 'WHATSAPP', to: '+911', template: 'OTP', body: '', whatsapp: { template: 't', params: [] } }),
    ).rejects.toThrow(/401/)
  })
})
