// WhatsApp Business Cloud API: sends a pre-approved template message.
import type { MessageSender } from '@/lib/integrations/messaging/types'

export function createMetaSender(cfg: {
  token: string
  phoneNumberId: string
  version: string
  fetchImpl?: typeof fetch
}): MessageSender {
  const doFetch = cfg.fetchImpl ?? fetch
  return {
    name: 'meta',
    async send(m) {
      const res = await doFetch(`https://graph.facebook.com/${cfg.version}/${cfg.phoneNumberId}/messages`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${cfg.token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          messaging_product: 'whatsapp',
          to: m.to.replace(/\D/g, ''),
          type: 'template',
          template: {
            name: m.whatsapp.template,
            language: { code: 'en' },
            components: [{ type: 'body', parameters: m.whatsapp.params.map((text) => ({ type: 'text', text })) }],
          },
        }),
      })
      const text = await res.text()
      if (!res.ok) throw new Error(`WhatsApp send failed (${res.status}): ${text.slice(0, 300)}`)
      const id = (JSON.parse(text) as { messages?: { id?: string }[] }).messages?.[0]?.id
      if (!id) throw new Error('WhatsApp send: no message id in the reply')
      return { providerMessageId: id }
    },
  }
}
