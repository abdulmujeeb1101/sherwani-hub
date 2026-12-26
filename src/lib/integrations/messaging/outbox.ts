// The outbox: every message is stored first, then sent by the worker (or straight away for OTPs).
// Rows are claimed with FOR UPDATE SKIP LOCKED, so two workers never send the same one.
import type { Notification, Prisma } from '@/generated/prisma/client'
import { db } from '@/lib/db'
import { defaultSenders } from '@/lib/integrations/messaging'
import { renderTemplate, type TemplateName } from '@/lib/integrations/messaging/templates'
import { UnsendableMessageError, type Channel, type Senders } from '@/lib/integrations/messaging/types'

const MAX_ATTEMPTS = 4
/** Wait before retry n (after the 1st, 2nd and 3rd failure). */
const BACKOFF_MS = [60_000, 5 * 60_000, 30 * 60_000]
/** How long a claimed row is hidden from other workers while it is being sent. */
const LEASE = '10 minutes'

export type EnqueueInput = {
  channel: Channel
  to: string
  template: TemplateName
  vars: Record<string, string>
  customerId?: string
  orderId?: string
  sendAfter?: Date
  /** Offers and reminders: only sent to customers who opted in. */
  marketing?: boolean
  /** Send now instead of waiting for the worker (OTP codes). */
  immediate?: boolean
}

export async function enqueueMessage(
  m: EnqueueInput,
  /** `tx`: store the message inside the caller's transaction, so it is sent only if that commits. */
  opts: { senders?: Senders; tx?: Prisma.TransactionClient } = {},
): Promise<Notification> {
  const client = opts.tx ?? db
  const rendered = renderTemplate(m.template, m.vars)
  const allowed = !m.marketing || (await optedIn(m, client))
  const row = await client.notification.create({
    data: {
      channel: m.channel,
      to: m.to,
      template: m.template,
      vars: m.vars as Prisma.InputJsonValue,
      body: rendered.text,
      status: allowed ? 'PENDING' : 'SKIPPED',
      error: allowed ? null : 'Not opted in to marketing messages',
      sendAfter: m.sendAfter ?? new Date(),
      customerId: m.customerId,
      orderId: m.orderId,
      marketing: Boolean(m.marketing),
    },
  })
  // Inside a transaction the row isn't visible to others yet, so the worker sends it after the commit.
  if (!allowed || !m.immediate || opts.tx) return row

  const [claimed] = await db.$queryRaw<Notification[]>`
    UPDATE "Notification" SET "attempts" = "attempts" + 1, "sendAfter" = now() + ${LEASE}::interval
    WHERE "id" = ${row.id} AND "status" = 'PENDING'
    RETURNING *`
  return claimed ? attemptSend(claimed, opts.senders ?? defaultSenders()) : row
}

/** Sends due messages. Returns how many it claimed. */
export async function processOutbox(limit = 50, senders: Senders = defaultSenders()): Promise<number> {
  const claimed = await db.$queryRaw<Notification[]>`
    UPDATE "Notification" SET "attempts" = "attempts" + 1, "sendAfter" = now() + ${LEASE}::interval
    WHERE "id" IN (
      SELECT "id" FROM "Notification"
      WHERE "status" = 'PENDING' AND "sendAfter" <= now()
      ORDER BY "sendAfter"
      LIMIT ${limit}
      FOR UPDATE SKIP LOCKED)
    RETURNING *`
  for (const row of claimed) await attemptSend(row, senders)
  return claimed.length
}

async function attemptSend(row: Notification, senders: Senders): Promise<Notification> {
  const template = row.template as TemplateName
  const sender = senders[row.channel]
  let rendered: ReturnType<typeof renderTemplate>
  try {
    rendered = renderTemplate(template, row.vars as Record<string, string>)
  } catch (e) {
    // It can never be filled in (its details were cleared, or it predates a template change):
    // retrying or an SMS fallback can't help, so keep the reason and stop.
    const error = `Can't be sent: ${e instanceof Error ? e.message : String(e)}`
    return db.notification.update({ where: { id: row.id }, data: { status: 'SKIPPED', provider: sender.name, error } })
  }
  try {
    const { providerMessageId } = await sender.send({
      id: row.id,
      channel: row.channel,
      to: row.to,
      template,
      body: row.body,
      subject: rendered.subject,
      whatsapp: rendered.whatsapp,
      sms: rendered.sms,
    })
    return db.notification.update({
      where: { id: row.id },
      data: { status: 'SENT', sentAt: new Date(), provider: sender.name, providerMessageId, error: null },
    })
  } catch (e) {
    const error = e instanceof Error ? e.message : String(e)
    // Retrying can't help (e.g. no SMS template registered for it): keep the reason and stop.
    if (e instanceof UnsendableMessageError) {
      return db.notification.update({ where: { id: row.id }, data: { status: 'SKIPPED', provider: sender.name, error } })
    }
    if (row.attempts < MAX_ATTEMPTS) {
      return db.notification.update({
        where: { id: row.id },
        data: { sendAfter: new Date(Date.now() + BACKOFF_MS[row.attempts - 1]!), provider: sender.name, error },
      })
    }
    const failed = await db.notification.update({
      where: { id: row.id },
      data: { status: 'FAILED', provider: sender.name, error },
    })
    // An order update that never reached WhatsApp goes out once by SMS instead. A problem queueing
    // it must not stop the worker's other messages, so it is only logged.
    if (row.channel === 'WHATSAPP' && !row.marketing) {
      try {
        await enqueueMessage({
          channel: 'SMS',
          to: row.to,
          template,
          vars: row.vars as Record<string, string>,
          customerId: row.customerId ?? undefined,
          orderId: row.orderId ?? undefined,
        })
      } catch (fallbackError) {
        console.error(`Could not queue the SMS fallback for message ${row.id}.`, fallbackError)
      }
    }
    return failed
  }
}

async function optedIn(m: EnqueueInput, client: Prisma.TransactionClient = db): Promise<boolean> {
  const customer = m.customerId
    ? await client.customer.findUnique({ where: { id: m.customerId } })
    : m.channel !== 'EMAIL'
      ? await client.customer.findUnique({ where: { phone: m.to } })
      : null
  if (!customer || customer.deletedAt) return false
  return m.channel === 'EMAIL' ? customer.marketingEmail : customer.marketingWhatsapp
}
