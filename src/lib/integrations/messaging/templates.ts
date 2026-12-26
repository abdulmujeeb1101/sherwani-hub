// Every message the shop sends (design §9). `{name}` is a variable. WhatsApp needs each template
// approved by Meta under the name `sh_<template>`, with the variables in `params` order. A WhatsApp
// variable can't be empty, so nothing in `params` may be optional.
//
// SMS (MSG91, the fallback when WhatsApp fails) needs each template registered under India's DLT
// rules, where a variable holds at most 30 characters and links must be whitelisted. So an SMS
// carries only the short variables in `sms` (default: `params`), in that order, as var1, var2, …;
// links and long details are written into the registered text itself (for example "Book a time
// at sherwanihub.in/book"), and the sender skips any value that is still too long.

type Def = {
  text: string
  subject: string
  /** Variables passed to the approved WhatsApp template, in order. */
  params: string[]
  /** Variables for the SMS (DLT) template, in order, when not all of `params` are short. */
  sms?: string[]
  /** Variables that may be left out (rendered as nothing). */
  optional?: string[]
}

const TEMPLATES = {
  OTP: {
    text: '{code} is your {shop} code. It expires in 10 minutes. Never share it with anyone.',
    subject: 'Your {shop} code',
    params: ['code'],
  },
  ORDER_CONFIRMED: {
    text: 'Thank you! Order {number} is confirmed and we have received {amount}. Follow it here: {link}',
    subject: 'Order {number} is confirmed',
    params: ['number', 'amount', 'link'],
    sms: ['number', 'amount'],
  },
  STAGE_UPDATE: {
    text: 'Order {number}: {stage}. Follow it here: {link}',
    subject: 'Order {number}: {stage}',
    params: ['number', 'stage', 'link'],
    // Some stage lines are longer than an SMS variable allows; the SMS points to the order page.
    sms: ['number'],
  },
  TRIAL_READY: {
    text: 'Good news! Your outfit for order {number} is ready for a trial. Book a time: {link}',
    subject: 'Ready for your trial',
    params: ['number', 'link'],
    sms: ['number'],
  },
  ORDER_READY: {
    text: 'Order {number} is ready! The balance is {balance}. Pay here: {link}',
    subject: 'Order {number} is ready',
    params: ['number', 'balance', 'link'],
    sms: ['number', 'balance'],
  },
  DISPATCHED: {
    text: 'Order {number} is on its way with {courier}. Track it: {link}',
    subject: 'Order {number} is on its way',
    params: ['number', 'courier', 'link'],
    sms: ['number', 'courier'],
  },
  DELIVERED: {
    text: 'Order {number} was delivered. Free alterations until {until}. Tell us how it went: {link}',
    subject: 'Order {number} was delivered',
    params: ['number', 'until', 'link'],
    sms: ['number', 'until'],
  },
  // {details} is always filled (WhatsApp refuses empty variables): the video link, the order, the
  // home visit, or where the shop is.
  APPOINTMENT_BOOKED: {
    text: 'Your {type} at {shop} is booked for {when}. {details}',
    subject: 'Your {type} is booked',
    params: ['type', 'when', 'details'],
    sms: ['type', 'when'],
  },
  APPOINTMENT_MOVED: {
    text: 'Your {type} at {shop} has moved to {when}. {details}',
    subject: 'Your {type} has moved',
    params: ['type', 'when', 'details'],
    sms: ['type', 'when'],
  },
  // Sent up to a day before; it names the day, since "tomorrow" may be wrong.
  APPOINTMENT_REMINDER: {
    text: 'Reminder: your {type} at {shop} is on {when}. {details}',
    subject: 'Reminder: your {type} on {when}',
    params: ['type', 'when', 'details'],
    sms: ['type', 'when'],
  },
  QUOTE_READY: {
    text: 'Your quote is ready: {price}, made in about {days} days. See it here: {link}',
    subject: 'Your quote is ready',
    params: ['price', 'days', 'link'],
    sms: ['price', 'days'],
  },
  GROUP_INVITE: {
    text: '{organizer} has invited you to the {group} wedding party at {shop}. Add your details here: {link}',
    subject: 'You are invited to the {group} wedding party',
    params: ['organizer', 'group', 'link'],
    sms: ['organizer', 'group'],
  },
  GIFT_CARD: {
    text: '{from} sent you a {shop} gift card worth {amount}. Your code: {code}.{message}',
    subject: 'A gift card for you',
    params: ['from', 'amount', 'code'],
    optional: ['message'],
  },
  SWATCH_DISPATCHED: {
    text: 'Your fabric swatches are on the way. Track them: {link}',
    subject: 'Your swatches are on the way',
    params: ['link'],
    sms: [],
  },
  ABANDONED_CART: {
    text: 'Your design is waiting in your cart at {shop}. Pick up where you left off: {link}',
    subject: 'Your design is waiting',
    params: ['link'],
    sms: [],
  },
  BROADCAST: { text: '{body}', subject: '{title}', params: ['body'], sms: [], optional: ['title'] },
  LATE_ITEMS: {
    text: '{count} items are past their due date. Open the production board: {link}',
    subject: '{count} items are late',
    params: ['count', 'link'],
    sms: ['count'],
  },
  PRICE_CHANGED: {
    text: 'Order {number} was updated. New total {total}; balance due {balance}. Details: {link}',
    subject: 'Order {number} was updated',
    params: ['number', 'total', 'balance', 'link'],
    sms: ['number', 'total', 'balance'],
  },
  ALTERATION_UPDATE: {
    text: 'Alteration for order {number}: {status}. Details: {link}',
    subject: 'Alteration for order {number}',
    params: ['number', 'status', 'link'],
    sms: ['number', 'status'],
  },
  BALANCE_LINK: {
    text: 'Pay the balance of {balance} for order {number} here: {link}',
    subject: 'Balance for order {number}',
    params: ['number', 'balance', 'link'],
    sms: ['number', 'balance'],
  },
} satisfies Record<string, Def>

export type TemplateName = keyof typeof TEMPLATES
export const TEMPLATE_NAMES = Object.keys(TEMPLATES) as TemplateName[]

export type Rendered = {
  text: string
  subject: string
  whatsapp: { template: string; params: string[] }
  /** The short variables for the SMS (DLT) template, in order. */
  sms: { params: string[] }
}

/** Fills a template. Throws when a required variable is missing, so no half-filled message goes out. */
export function renderTemplate(name: TemplateName, vars: Record<string, string>): Rendered {
  const def: Def = TEMPLATES[name]
  const optional = new Set(def.optional ?? [])
  const fill = (s: string) =>
    s.replace(/\{(\w+)\}/g, (_, key: string) => {
      const value = vars[key]
      if (value !== undefined && value !== '') return value
      if (optional.has(key)) return ''
      throw new Error(`Message ${name} needs the variable "${key}"`)
    })
  return {
    text: fill(def.text).trim(),
    subject: fill(def.subject).trim(),
    whatsapp: { template: `sh_${name.toLowerCase()}`, params: def.params.map((p) => vars[p] ?? '') },
    sms: { params: (def.sms ?? def.params).map((p) => vars[p] ?? '') },
  }
}
