// Demo customers and orders, so the admin dashboards have something to show.
// Phone numbers are in the +1 202 555 01xx range, reserved for fiction: no real person gets a message.

export const DEMO_CUSTOMERS = [
  { phone: '+12025550101', name: 'Arjun Mehta (demo)', referralCode: 'DEMO0001' },
  { phone: '+12025550102', name: 'Kabir Khan (demo)', referralCode: 'DEMO0002' },
  { phone: '+12025550103', name: 'Rohan Iyer (demo)', referralCode: 'DEMO0003' },
  { phone: '+12025550104', name: 'Vikram Singh (demo)', referralCode: 'DEMO0004' },
]
export const DEMO_PHONES = DEMO_CUSTOMERS.map((c) => c.phone)

/** One order per stage, so every column of the production board has an item. */
export const DEMO_ORDERS = [
  { number: 'SH-DEMO-0001', customer: 0, style: 'emerald-zardosi-sherwani', stage: 'NEW', eventInDays: 60 },
  { number: 'SH-DEMO-0002', customer: 1, style: 'ivory-raw-silk-sherwani', stage: 'CUTTING', eventInDays: 40 },
  { number: 'SH-DEMO-0003', customer: 2, style: 'burgundy-velvet-sherwani', stage: 'EMBROIDERY', eventInDays: 35 },
  { number: 'SH-DEMO-0004', customer: 3, style: 'royal-blue-jodhpuri', stage: 'TRIAL_READY', eventInDays: 20 },
  { number: 'SH-DEMO-0005', customer: 0, style: 'mint-chikankari-kurta', stage: 'READY', eventInDays: 10 },
  { number: 'SH-DEMO-0006', customer: 1, style: 'gold-brocade-nehru', stage: 'DELIVERED', eventInDays: -5 },
] as const

export const DEMO_QUOTE = {
  customer: 1,
  description: 'A sherwani like my reference photo, in wine velvet with silver work on the collar and hem.',
  budgetMinRupees: 30000,
  budgetMaxRupees: 45000,
  eventInDays: 75,
}
