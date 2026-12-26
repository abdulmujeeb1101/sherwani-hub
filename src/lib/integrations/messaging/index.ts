// Picks the real provider or the stand-in for each channel from the environment.
import { createSmtpSender } from '@/lib/integrations/messaging/email-smtp'
import { createMsg91Sender, parseSmsTemplateIds } from '@/lib/integrations/messaging/sms-msg91'
import type { MessageSender, Senders } from '@/lib/integrations/messaging/types'
import { createMetaSender } from '@/lib/integrations/messaging/whatsapp-meta'

/** The stand-in: nothing leaves the laptop; the message is marked sent and shown in the outbox. */
export const testSender: MessageSender = {
  name: 'test',
  send: async (m) => ({ providerMessageId: `test-${m.id}` }),
}

function required(env: NodeJS.ProcessEnv, key: string): string {
  const value = env[key]
  if (!value) throw new Error(`${key} must be set in .env`)
  return value
}

export function defaultSenders(env: NodeJS.ProcessEnv = process.env): Senders {
  return {
    WHATSAPP:
      env.WHATSAPP_PROVIDER === 'meta'
        ? createMetaSender({
            token: required(env, 'WHATSAPP_TOKEN'),
            phoneNumberId: required(env, 'WHATSAPP_PHONE_NUMBER_ID'),
            version: env.WHATSAPP_API_VERSION || 'v21.0',
          })
        : testSender,
    SMS:
      env.SMS_PROVIDER === 'msg91'
        ? createMsg91Sender({
            authKey: required(env, 'MSG91_AUTH_KEY'),
            templateId: required(env, 'MSG91_TEMPLATE_ID'),
            templates: parseSmsTemplateIds(env.MSG91_TEMPLATES),
          })
        : testSender,
    EMAIL:
      env.EMAIL_PROVIDER === 'smtp'
        ? createSmtpSender({
            url: required(env, 'SMTP_URL'),
            from: env.EMAIL_FROM || 'Sherwani Hub <no-reply@sherwanihub.example>',
          })
        : testSender,
  }
}
