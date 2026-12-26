import { randomBytes } from 'node:crypto'
import { afterAll, beforeEach, describe, expect, it } from 'vitest'
import { db } from '@/lib/db'
import { renderTemplate, TEMPLATE_NAMES } from '@/lib/integrations/messaging/templates'
import { enqueueMessage, processOutbox } from '@/lib/integrations/messaging/outbox'
import { createMetaSender } from '@/lib/integrations/messaging/whatsapp-meta'
import { createMsg91Sender, parseSmsTemplateIds } from '@/lib/integrations/messaging/sms-msg91'
import { UnsendableMessageError, type MessageSender, type Senders } from '@/lib/integrations/messaging/types'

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
      body: 'ignored', whatsapp: { template: 'sh_trial_ready', params: ['SH-2026-00003', 'https://x/book'] }, sms: { params: ['SH-2026-00003'] },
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
      sender.send({ id: 'n', channel: 'WHATSAPP', to: '+911', template: 'OTP', body: '', whatsapp: { template: 't', params: [] }, sms: { params: [] } }),
    ).rejects.toThrow(/401/)
  })
})

describe('MSG91 SMS sender', () => {
  /** A fake MSG91 that records each request. */
  function fakeMsg91() {
    const calls: { template_id: string; recipients: Record<string, string>[] }[] = []
    const fetchImpl = (async (_url: string, init: RequestInit) => {
      calls.push(JSON.parse(String(init.body)))
      return new Response(JSON.stringify({ type: 'success', message: 'req-1' }), { status: 200 })
    }) as unknown as typeof fetch
    return { calls, fetchImpl }
  }
  /** As the outbox hands a message over: the template's WhatsApp and SMS variables. */
  const message = (template: 'OTP' | 'TRIAL_READY' | 'ORDER_READY', vars: Record<string, string>) => {
    const r = renderTemplate(template, vars)
    return { id: 'n1', channel: 'SMS' as const, to: '+919876543210', template, body: r.text, whatsapp: r.whatsapp, sms: r.sms }
  }

  it('sends each message on its own registered (DLT) template, short variables in order', async () => {
    const { calls, fetchImpl } = fakeMsg91()
    const sender = createMsg91Sender({ authKey: 'k', templateId: 'otp-tpl', templates: { TRIAL_READY: 'trial-tpl' }, fetchImpl })
    await sender.send(message('OTP', { code: '123456', shop: 'Sherwani Hub' }))
    await sender.send(message('TRIAL_READY', { number: 'SH-2026-00003', link: 'https://sherwanihub.example/book?type=TRIAL' }))
    expect(calls.map((c) => c.template_id)).toEqual(['otp-tpl', 'trial-tpl'])
    expect(calls[0]!.recipients[0]).toEqual({ mobiles: '919876543210', var1: '123456' })
    // The link is written into the registered text, so only the order number travels.
    expect(calls[1]!.recipients[0]).toEqual({ mobiles: '919876543210', var1: 'SH-2026-00003' })
  })

  it('never sends another message on the sign-in code template', async () => {
    const { calls, fetchImpl } = fakeMsg91()
    const sender = createMsg91Sender({ authKey: 'k', templateId: 'otp-tpl', templates: {}, fetchImpl })
    await expect(sender.send(message('ORDER_READY', { number: 'SH-1', balance: '₹5,000', link: 'https://x/pay' }))).rejects.toBeInstanceOf(UnsendableMessageError)
    expect(calls).toHaveLength(0)
  })

  it('skips (rather than sends) a value too long for a DLT variable, which operators drop silently', async () => {
    const { calls, fetchImpl } = fakeMsg91()
    const sender = createMsg91Sender({ authKey: 'k', templateId: 'otp-tpl', templates: { ORDER_READY: 'ready-tpl' }, fetchImpl })
    const long = { ...message('ORDER_READY', { number: 'SH-2026-00003', balance: '₹5,000', link: 'https://x/pay' }), sms: { params: ['SH-2026-00003', 'x'.repeat(31)] } }
    await expect(sender.send(long)).rejects.toThrow(/30 characters/)
    expect(calls).toHaveLength(0)
  })

  it('keeps every SMS variable short: links and long details are never SMS variables', () => {
    const r = renderTemplate('APPOINTMENT_REMINDER', { type: 'video consultation', when: 'Thu, 31 Dec, 3:00 pm', shop: 'Sherwani Hub', details: 'Join the video call here: https://meet.jit.si/SherwaniHub-abcdefabcdef' })
    expect(r.sms.params).toEqual(['video consultation', 'Thu, 31 Dec, 3:00 pm'])
    for (const name of TEMPLATE_NAMES) {
      const vars = new Proxy({}, { get: (_t, key) => `v-${String(key)}` }) as Record<string, string>
      for (const value of renderTemplate(name, vars).sms.params) expect(value, name).not.toMatch(/link|details|body/)
    }
  })

  it('reads the list of registered templates, refusing names it does not know', () => {
    expect(parseSmsTemplateIds(' TRIAL_READY=abc12, ORDER_READY = def-34 ')).toEqual({ TRIAL_READY: 'abc12', ORDER_READY: 'def-34' })
    expect(parseSmsTemplateIds(undefined)).toEqual({})
    expect(() => parseSmsTemplateIds('ORDER_SHIPPED=x')).toThrow(/ORDER_SHIPPED/)
    expect(() => parseSmsTemplateIds('TRIAL_READY')).toThrow(/NAME=ID/)
  })
})

describe('an SMS with no registered template', () => {
  it('is skipped at once with the reason, not retried', async () => {
    const unsendable: MessageSender = {
      name: 'msg91',
      send: async () => {
        throw new UnsendableMessageError('No SMS template is registered for TRIAL_READY')
      },
    }
    const row = await enqueueMessage({ channel: 'SMS', to: phone(), template: 'TRIAL_READY', vars: { number: 'SH-2026-00004', link: 'https://x/book' } })
    await processOutbox(50, senders({ SMS: unsendable }))
    expect(await db.notification.findUniqueOrThrow({ where: { id: row.id } })).toMatchObject({
      status: 'SKIPPED',
      error: 'No SMS template is registered for TRIAL_READY',
    })
  })
})

describe('a message that can no longer be filled in', () => {
  it('is skipped at once with the reason, gets no SMS fallback, and the rest of the batch still goes', async () => {
    const broken = await db.notification.create({
      data: { channel: 'WHATSAPP', to: phone(), template: 'STAGE_UPDATE', vars: {}, body: 'old text' },
    })
    const fine = await enqueueMessage({ channel: 'WHATSAPP', to: phone(), template: 'TRIAL_READY', vars: { number: 'SH-2026-00009', link: 'https://x/book' } })
    await processOutbox(50, senders())
    const after = await db.notification.findUniqueOrThrow({ where: { id: broken.id } })
    expect(after.status).toBe('SKIPPED')
    expect(after.error).toMatch(/needs the variable/)
    expect(await db.notification.count({ where: { to: broken.to, channel: 'SMS' } })).toBe(0)
    expect((await db.notification.findUniqueOrThrow({ where: { id: fine.id } })).status).toBe('SENT')
  })
})
