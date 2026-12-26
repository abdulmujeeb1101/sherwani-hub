import type { TemplateName } from '@/lib/integrations/messaging/templates'

export type Channel = 'WHATSAPP' | 'SMS' | 'EMAIL'

/** One message ready to hand to a provider. */
export type OutgoingMessage = {
  /** The outbox row id. */
  id: string
  channel: Channel
  /** E.164 phone number, or an email address for EMAIL. */
  to: string
  template: TemplateName
  /** The exact text (SMS, email, and the outbox). */
  body: string
  subject?: string
  /** For WhatsApp: the pre-approved template name and its variables, in order. */
  whatsapp: { template: string; params: string[] }
  /** For SMS: the short variables of the registered (DLT) template, in order. */
  sms: { params: string[] }
}

export type MessageSender = {
  /** Stored on the outbox row, e.g. "test", "meta", "msg91", "smtp". */
  name: string
  send(m: OutgoingMessage): Promise<{ providerMessageId: string }>
}

export type Senders = Record<Channel, MessageSender>

/**
 * A message this provider can never send as it is set up (e.g. no registered SMS template for it).
 * The outbox marks it SKIPPED with the reason at once instead of retrying.
 */
export class UnsendableMessageError extends Error {
  override name = 'UnsendableMessageError'
}
