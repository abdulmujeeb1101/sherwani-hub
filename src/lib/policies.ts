// The shop's policy pages, filled from Settings. Anything the owner must decide or a lawyer should
// confirm is marked "[to be confirmed]". Have all of these checked before launch.
import type { Settings } from '@/lib/settings-schema'
import { formatINR } from '@/lib/money'

export const POLICY_SLUGS = ['privacy', 'terms', 'shipping', 'returns-alterations', 'cancellation-refund', 'grievance-officer'] as const
export type PolicySlug = (typeof POLICY_SLUGS)[number]

export type PolicyPage = { title: string; intro: string; sections: { heading: string; paragraphs: string[] }[] }

/** Online orders whose advance isn't paid within this many hours are cancelled by a job (the Terms say so). */
export const UNPAID_ORDER_HOURS = 48

const TBC = '[to be confirmed]'

const CANCEL_STAGE: Record<Settings['policies']['freeCancelBefore'], string> = {
  FABRIC_READY: 'your fabric is prepared',
  CUTTING: 'cutting starts',
  STITCHING: 'stitching starts',
}

export function policyPage(slug: string, s: Settings): PolicyPage | null {
  const shop = s.shop
  const contact = `${shop.phone} (WhatsApp ${shop.whatsapp}) or ${shop.email}`
  const address = [...shop.addressLines].join(', ')
  const days = s.policies.alterationDays
  const advance = `${s.payments.advancePercent}%`

  switch (slug as PolicySlug) {
    case 'privacy':
      return {
        title: 'Privacy policy',
        intro: `How ${shop.name} collects, uses and protects your personal data, under India's Digital Personal Data Protection Act, 2023.`,
        sections: [
          {
            heading: 'What we collect',
            paragraphs: [
              'Your mobile number (to sign you in with a one-time code and to send order updates), your name, and your email if you give it.',
              'Delivery addresses, your measurements and the photos you upload for a quote or a design.',
              'Your orders, appointments and messages with us. Payments are handled by our payment provider: we never see or store your card or bank details.',
            ],
          },
          {
            heading: 'Why we use it',
            paragraphs: [
              'To make, deliver and alter your outfits, to take payments and issue GST invoices, to book appointments, and to answer you.',
              'To send offers on WhatsApp or email only if you said yes. You can change this any time in your account.',
              'With your permission in the cookie banner, we count visits to improve the site. Essential cookies keep you signed in and remember your cart.',
            ],
          },
          {
            heading: 'Who we share it with',
            paragraphs: [
              'Only the services that help us serve you: our payment provider, our WhatsApp, SMS and email providers, and the courier that delivers your order. We do not sell your data.',
            ],
          },
          {
            heading: 'How long we keep it',
            paragraphs: [
              'While you have an account with us. Invoices and payment records are kept for as long as tax law requires, even after an account is deleted.',
            ],
          },
          {
            heading: 'Your rights',
            paragraphs: [
              'In your account you can download your data, correct it, switch offers on or off, and delete your account. Deleting removes your personal details; invoices stay because the law requires them.',
              `For anything else, or a complaint, write to ${shop.email} or our grievance officer (see the grievance officer page).`,
            ],
          },
          { heading: 'Contact', paragraphs: [`${shop.name}, ${address}. ${contact}.`, `Last updated: ${TBC}.`] },
        ],
      }
    case 'terms':
      return {
        title: 'Terms of service',
        intro: `The terms for ordering from ${shop.name}, online or at the shop.`,
        sections: [
          {
            heading: 'Made to measure',
            paragraphs: [
              'Every outfit is made for you, to your design and measurements. Colours on screen can look a little different from the real fabric, and hand embroidery varies slightly from piece to piece.',
              'Cutting starts only after your measurements are confirmed. Please check the measurements you enter carefully, or book a measurement visit.',
            ],
          },
          {
            heading: 'Prices and payment',
            paragraphs: [
              `Prices are in Indian rupees and include GST. You pay an advance of ${advance} (at least ${formatINR(s.payments.minAdvance)}) to place the order, and the rest when your outfit is ready, before pickup or dispatch.`,
              `An order placed online whose advance is not paid within ${UNPAID_ORDER_HOURS} hours is cancelled, and any store credit used on it comes back to you.`,
              'The price shown when you order is the price you pay. If you change the design before cutting, the price is updated and the difference is paid or credited.',
            ],
          },
          {
            heading: 'Ready dates',
            paragraphs: [
              'We give a ready date when you order and work to it. If something outside our control delays your order, we tell you straight away.',
            ],
          },
          {
            heading: 'Law',
            paragraphs: [`These terms are governed by the laws of India. Courts at ${TBC} have jurisdiction.`, `${shop.name}${shop.gstin ? `, GSTIN ${shop.gstin}` : ''}, ${address}.`],
          },
        ],
      }
    case 'shipping':
      return {
        title: 'Shipping and pickup',
        intro: `How you get your outfit from ${shop.name}.`,
        sections: [
          {
            heading: 'Pickup from the shop',
            paragraphs: [`Free. We message you when your outfit is ready; collect it from ${address}.`],
          },
          {
            heading: 'Courier in India',
            paragraphs: [
              `${formatINR(s.shipping.india)} including GST, delivered in about ${s.shipping.courierDays.in} days after it's ready, with tracking.`,
            ],
          },
          {
            heading: 'Courier abroad',
            paragraphs: [
              `${formatINR(s.shipping.international)} including GST, delivered in about ${s.shipping.courierDays.intl} days after it's ready, with tracking. Customs duties and taxes in your country are paid by you on delivery.`,
            ],
          },
          { heading: 'Questions', paragraphs: [`Write to us: ${contact}.`] },
        ],
      }
    case 'returns-alterations':
      return {
        title: 'Returns and alterations',
        intro: `Your outfit is made to your measurements, so instead of returns ${shop.name} makes it fit.`,
        sections: [
          {
            heading: 'Free alterations',
            paragraphs: [
              `Alterations are free for ${days} days after delivery. Request one from your account, or visit the shop. Changes made at the trial before delivery are always free.`,
              `After ${days} days we can still alter your outfit for a small charge, which we tell you before starting.`,
            ],
          },
          {
            heading: 'Returns',
            paragraphs: [
              'Made-to-measure outfits can’t be returned unless there is a defect in the making or the outfit is not what you ordered. Then we repair it, remake it or refund you, whichever you prefer.',
              `Please tell us within ${days} days of delivery, with photos if you can: ${contact}.`,
            ],
          },
        ],
      }
    case 'cancellation-refund':
      return {
        title: 'Cancellation and refunds',
        intro: `How cancelling an order with ${shop.name} works.`,
        sections: [
          {
            heading: 'Before work starts',
            paragraphs: [`You can cancel for free until ${CANCEL_STAGE[s.policies.freeCancelBefore]}. Everything you paid comes back.`],
          },
          {
            heading: 'After that',
            paragraphs: [
              `Once ${CANCEL_STAGE[s.policies.freeCancelBefore]}, your fabric is cut for you, so the advance is kept. Anything paid beyond the advance comes back.`,
            ],
          },
          {
            heading: 'How refunds are paid',
            paragraphs: [
              'Refunds go back to the way you paid, usually within 5–7 working days of our approval. Or, if you prefer, as store credit for your next order straight away.',
              'If a price drops because you changed your design after paying, the difference is kept as store credit for your next order.',
            ],
          },
          { heading: 'To cancel', paragraphs: [`Message or call us: ${contact}.`] },
        ],
      }
    case 'grievance-officer':
      return {
        title: 'Grievance officer',
        intro: `If you have a complaint about an order, a payment or your personal data, ${shop.name}'s grievance officer will look into it, as required by the Consumer Protection (E-Commerce) Rules, 2020 and the Digital Personal Data Protection Act, 2023.`,
        sections: [
          {
            heading: 'Contact',
            paragraphs: [
              `Name: ${TBC}`,
              `Designation: ${TBC}`,
              `Email: ${shop.email}`,
              `Phone: ${shop.phone}`,
              `Address: ${shop.name}, ${address}`,
            ],
          },
          {
            heading: 'What happens next',
            paragraphs: [
              'We acknowledge your complaint within 48 hours and resolve it within one month.',
              'If you are not satisfied, you can contact the National Consumer Helpline on 1915.',
            ],
          },
        ],
      }
    default:
      return null
  }
}
