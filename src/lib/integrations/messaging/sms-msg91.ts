// SMS through MSG91's Flow API. India requires every SMS template to be registered (DLT), and each
// kind of message needs its own: MSG91_TEMPLATE_ID is the sign-in code template, MSG91_TEMPLATES
// lists the others as NAME=ID (e.g. TRIAL_READY=65f0…,APPOINTMENT_REMINDER=65f1…). Register each
// with the same variables, in the same order, as its WhatsApp template (see templates.ts). A message
// with no registered template is never sent on another one: it is skipped, with the reason.
import { TEMPLATE_NAMES, type TemplateName } from '@/lib/integrations/messaging/templates'
import { UnsendableMessageError, type MessageSender } from '@/lib/integrations/messaging/types'

/** India's DLT rules: a template variable holds at most 30 characters (confirm with MSG91 when registering). */
export const DLT_VARIABLE_MAX = 30

/** Reads MSG91_TEMPLATES ("NAME=ID,NAME=ID"). Throws on a malformed entry or an unknown message name. */
export function parseSmsTemplateIds(raw: string | undefined): Partial<Record<TemplateName, string>> {
  const ids: Partial<Record<TemplateName, string>> = {}
  for (const entry of (raw ?? '').split(',').map((s) => s.trim()).filter(Boolean)) {
    const match = /^([A-Z_]+)\s*=\s*([\w-]+)$/.exec(entry)
    if (!match) throw new Error(`"${entry}" is not NAME=ID`)
    const name = match[1] as TemplateName
    if (!TEMPLATE_NAMES.includes(name)) throw new Error(`"${match[1]}" is not a message the shop sends`)
    ids[name] = match[2]!
  }
  return ids
}

export function createMsg91Sender(cfg: {
  authKey: string
  /** The sign-in code (OTP) template. */
  templateId: string
  /** Templates registered for the other messages. */
  templates: Partial<Record<TemplateName, string>>
  fetchImpl?: typeof fetch
}): MessageSender {
  const doFetch = cfg.fetchImpl ?? fetch
  return {
    name: 'msg91',
    async send(m) {
      const templateId = m.template === 'OTP' ? cfg.templateId : cfg.templates[m.template]
      if (!templateId) throw new UnsendableMessageError(`No SMS template is registered for ${m.template} (add it to MSG91_TEMPLATES)`)
      const values = m.sms.params
      // Operators drop an SMS whose variable is longer than DLT allows, and MSG91 still reports it
      // accepted, so it would look sent. Skip it visibly instead.
      const tooLong = values.find((v) => [...v].length > DLT_VARIABLE_MAX)
      if (tooLong !== undefined) {
        throw new UnsendableMessageError(`"${tooLong.slice(0, 40)}" is longer than an SMS template variable allows (${DLT_VARIABLE_MAX} characters)`)
      }
      const recipient: Record<string, string> = { mobiles: m.to.replace(/\D/g, '') }
      values.forEach((v, i) => (recipient[`var${i + 1}`] = v))
      const res = await doFetch('https://control.msg91.com/api/v5/flow', {
        method: 'POST',
        headers: { authkey: cfg.authKey, 'Content-Type': 'application/json', accept: 'application/json' },
        body: JSON.stringify({ template_id: templateId, short_url: '0', recipients: [recipient] }),
      })
      const text = await res.text()
      if (!res.ok) throw new Error(`SMS send failed (${res.status}): ${text.slice(0, 300)}`)
      const reply = JSON.parse(text) as { type?: string; message?: string }
      if (reply.type === 'error') throw new Error(`SMS send failed: ${reply.message ?? text}`)
      return { providerMessageId: reply.message ?? 'msg91' }
    },
  }
}
