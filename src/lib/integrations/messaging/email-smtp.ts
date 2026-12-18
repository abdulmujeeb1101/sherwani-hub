// Email through any SMTP server (nodemailer).
import nodemailer from 'nodemailer'
import type { MessageSender } from '@/lib/integrations/messaging/types'

export function createSmtpSender(cfg: { url: string; from: string }): MessageSender {
  const transport = nodemailer.createTransport(cfg.url)
  return {
    name: 'smtp',
    async send(m) {
      const info = await transport.sendMail({ from: cfg.from, to: m.to, subject: m.subject ?? 'Sherwani Hub', text: m.body })
      return { providerMessageId: info.messageId }
    },
  }
}
