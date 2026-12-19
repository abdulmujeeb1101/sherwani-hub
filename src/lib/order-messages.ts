// What staff and customers are told when an order action is refused.
import type { OrderActionCode } from '@/lib/data/production'

export const STAFF_MESSAGES: Record<OrderActionCode, string> = {
  NOT_ALLOWED: "Your role can't do this.",
  MEASUREMENTS_NOT_CONFIRMED: 'Confirm the measurements before cutting.',
  BALANCE_DUE: 'The balance must be paid first. Only the owner can override, with a reason.',
  REASON_REQUIRED: 'Please give a reason.',
  SKIP_NOT_ALLOWED: "That stage can't be skipped.",
  NOT_FOUND: 'Not found. Please reload the page.',
  STALE: 'Someone else just changed this. Please reload the page.',
  AWAITING_PAYMENT: 'Waiting for the advance. Work starts once it is paid.',
  ORDER_CANCELLED: 'This order is cancelled.',
  BAD_MEDIA: 'Those photos could not be attached. Please upload them again.',
  NOT_COURIER: 'This order is collected from the shop.',
  NOT_READY: 'Not everything is ready yet.',
  OVERPAY: 'That is more than is still owed.',
  NOTHING_DUE: 'Nothing is due on this order.',
  BAD_INPUT: 'Please check the details and try again.',
  NOT_EDITABLE: 'This outfit can no longer be changed that way: cutting has started.',
  LIMIT: 'That is more off than your role can give. Ask the owner.',
  USE_HAND_OVER: 'Use "Mark as delivered" on the order page, so the tax invoice is issued.',
  ALREADY_DONE: 'That refund has already been made.',
  REFUND_FAILED: 'The refund did not go through. Please try again in a while, or check the Razorpay dashboard.',
}

/** The same refusals, worded for customers. */
export const CUSTOMER_MESSAGES: Record<OrderActionCode, string> = {
  ...STAFF_MESSAGES,
  NOT_ALLOWED: "That can't be changed online. Please call or message the shop.",
  NOT_EDITABLE: "Work on this outfit has started, so it can't be changed online any more. Please call or message the shop.",
  NOT_READY: 'Alterations can be asked for once the outfit is delivered.',
  BAD_MEDIA: 'Only your own photos can be attached. Please upload them again.',
  BAD_INPUT: 'Please check your choices and try again. If you already asked for an alteration, we are on it.',
  STALE: 'This order just changed. Please reload the page.',
  ORDER_CANCELLED: 'This order is cancelled.',
  AWAITING_PAYMENT: 'Changes can be made once the advance is paid.',
}
