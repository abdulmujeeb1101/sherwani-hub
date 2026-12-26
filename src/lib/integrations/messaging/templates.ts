// Every message the shop sends (design §9). `{name}` is a variable. WhatsApp needs each template
// approved by Meta under the name `sh_<template>`, with the variables in `params` order; an SMS
// fallback (MSG91) fills its DLT template's var1, var2, … from the same `params`. A WhatsApp
// variable can't be empty, so nothing in `params` may be optional.

type Def = {
  text: string
  subject: string
  /** Variables passed to the approved WhatsApp template, in order. */
  params: string[]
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
  },
  STAGE_UPDATE: {
    text: 'Order {number}: {stage}. Follow it here: {link}',
    subject: 'Order {number}: {stage}',
    params: ['number', 'stage', 'link'],
  },
  TRIAL_READY: {
    text: 'Good news! Your outfit for order {number} is ready for a trial. Book a time: {link}',
    subject: 'Ready for your trial',
    params: ['number', 'link'],
  },
  ORDER_READY: {
    text: 'Order {number} is ready! The balance is {balance}. Pay here: {link}',
    subject: 'Order {number} is ready',
    params: ['number', 'balance', 'link'],
  },
  DISPATCHED: {
    text: 'Order {number} is on its way with {courier}. Track it: {link}',
    subject: 'Order {number} is on its way',
    params: ['number', 'courier', 'link'],
  },
  DELIVERED: {
    text: 'Order {number} was delivered. Free alterations until {until}. Tell us how it went: {link}',
    subject: 'Order {number} was delivered',
    params: ['number', 'until', 'link'],
  },
  // {details} is always filled (WhatsApp refuses empty variables): the video link, the order, the
  // home visit, or where the shop is.
  APPOINTMENT_BOOKED: {
    text: 'Your {type} at {shop} is booked for {when}. {details}',
    subject: 'Your {type} is booked',
    params: ['type', 'when', 'details'],
  },
  APPOINTMENT_MOVED: {
    text: 'Your {type} at {shop} has moved to {when}. {details}',
    subject: 'Your {type} has moved',
    params: ['type', 'when', 'details'],
  },
  // Sent up to a day before; it names the day, since "tomorrow" may be wrong.
  APPOINTMENT_REMINDER: {
    text: 'Reminder: your {type} at {shop} is on {when}. {details}',
    subject: 'Reminder: your {type} on {when}',
    params: ['type', 'when', 'details'],
  },
  QUOTE_READY: {
    text: 'Your quote is ready: {price}, made in about {days} days. See it here: {link}',
    subject: 'Your quote is ready',
    params: ['price', 'days', 'link'],
  },
  GROUP_INVITE: {
    text: '{organizer} has invited you to the {group} wedding party at {shop}. Add your details here: {link}',
    subject: 'You are invited to the {group} wedding party',
    params: ['organizer', 'group', 'link'],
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
  },
  ABANDONED_CART: {
    text: 'Your design is waiting in your cart at {shop}. Pick up where you left off: {link}',
    subject: 'Your design is waiting',
    params: ['link'],
  },
  BROADCAST: { text: '{body}', subject: '{title}', params: ['body'], optional: ['title'] },
  LATE_ITEMS: {
    text: '{count} items are past their due date. Open the production board: {link}',
    subject: '{count} items are late',
    params: ['count', 'link'],
  },
  PRICE_CHANGED: {
    text: 'Order {number} was updated. New total {total}; balance due {balance}. Details: {link}',
    subject: 'Order {number} was updated',
    params: ['number', 'total', 'balance', 'link'],
  },
  ALTERATION_UPDATE: {
    text: 'Alteration for order {number}: {status}. Details: {link}',
    subject: 'Alteration for order {number}',
    params: ['number', 'status', 'link'],
  },
  BALANCE_LINK: {
    text: 'Pay the balance of {balance} for order {number} here: {link}',
    subject: 'Balance for order {number}',
    params: ['number', 'balance', 'link'],
  },
} satisfies Record<string, Def>

export type TemplateName = keyof typeof TEMPLATES
export const TEMPLATE_NAMES = Object.keys(TEMPLATES) as TemplateName[]

export type Rendered = { text: string; subject: string; whatsapp: { template: string; params: string[] } }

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
  }
}
