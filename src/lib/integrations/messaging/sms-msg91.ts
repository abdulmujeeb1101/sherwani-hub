// SMS through MSG91's Flow API. India requires every SMS template to be registered (DLT); the
// registered template's variables are filled from the WhatsApp params (OTP: the code), or the body.
import type { MessageSender } from '@/lib/integrations/messaging/types'

export function createMsg91Sender(cfg: {
  authKey: string
  templateId: string
  fetchImpl?: typeof fetch
}): MessageSender {
  const doFetch = cfg.fetchImpl ?? fetch
  return {
    name: 'msg91',
    async send(m) {
      const values = m.whatsapp.params.length ? m.whatsapp.params : [m.body]
      const recipient: Record<string, string> = { mobiles: m.to.replace(/\D/g, '') }
      values.forEach((v, i) => (recipient[`var${i + 1}`] = v))
      const res = await doFetch('https://control.msg91.com/api/v5/flow', {
        method: 'POST',
        headers: { authkey: cfg.authKey, 'Content-Type': 'application/json', accept: 'application/json' },
        body: JSON.stringify({ template_id: cfg.templateId, short_url: '0', recipients: [recipient] }),
      })
      const text = await res.text()
      if (!res.ok) throw new Error(`SMS send failed (${res.status}): ${text.slice(0, 300)}`)
      const reply = JSON.parse(text) as { type?: string; message?: string }
      if (reply.type === 'error') throw new Error(`SMS send failed: ${reply.message ?? text}`)
      return { providerMessageId: reply.message ?? 'msg91' }
    },
  }
}
