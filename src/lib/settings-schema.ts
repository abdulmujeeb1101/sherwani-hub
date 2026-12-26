// Every shop setting, with its default. Staff change them in Admin → Settings; each top-level key
// is stored as one `Setting` row. Anything not stored falls back to the default here.
// Money is paise, rates are basis points (500 = 5%), lengths are cm.
import { z } from 'zod'

const int = (min = 0) => z.number().int().min(min)
const time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Use HH:mm (24-hour)')

const DayHours = z
  .object({ open: time, close: time })
  .refine((d) => d.open < d.close, { message: 'Closing time must be after opening time' })

const openDay = (open: string, close: string) => DayHours.nullable().default({ open, close })
const closedDay = () => DayHours.nullable().default(null)

export const TaxRule = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('FLAT'), rate: int() }),
  z.object({
    kind: z.literal('THRESHOLD'),
    low: int(),
    high: int(),
    /** Taxable value per piece (paise) up to which the low rate applies. */
    threshold: int(),
  }),
])
export type TaxRule = z.infer<typeof TaxRule>

const taxClass = (hsn: string, rule: TaxRule) =>
  z.object({ hsn: z.string().min(1).default(hsn), rule: TaxRule.default(rule) }).prefault({})

const threshold5to18: TaxRule = { kind: 'THRESHOLD', low: 500, high: 1800, threshold: 250000 }

const perGarment = (d: {
  SHERWANI: number
  INDO_WESTERN: number
  BANDHGALA: number
  KURTA_SET: number
  NEHRU_JACKET: number
  SUIT: number
}) =>
  z
    .object({
      SHERWANI: int().default(d.SHERWANI),
      INDO_WESTERN: int().default(d.INDO_WESTERN),
      BANDHGALA: int().default(d.BANDHGALA),
      KURTA_SET: int().default(d.KURTA_SET),
      NEHRU_JACKET: int().default(d.NEHRU_JACKET),
      SUIT: int().default(d.SUIT),
    })
    .prefault({})

export const SettingsSchema = z.object({
  /** Placeholders: replace before going live. */
  shop: z
    .object({
      name: z.string().min(1).default('Sherwani Hub'),
      addressLines: z.array(z.string()).default(['Shop address line 1', 'Area, City 000000']),
      city: z.string().default('Your City'),
      phone: z.string().default('+910000000000'),
      whatsapp: z.string().default('+910000000000'),
      email: z.string().default('hello@sherwanihub.example'),
      /** GST state code of the shop, e.g. "29" (Karnataka). */
      stateCode: z.string().regex(/^\d{2}$/).default('29'),
      gstin: z.string().default(''),
      mapQuery: z.string().default('Sherwani Hub'),
      /**
       * Starts every order, invoice and receipt number. GST numbers may be at most 16 characters,
       * and a receipt ("SHR/2026-27/0001") is 16 with a 2-letter prefix.
       */
      invoicePrefix: z.string().regex(/^[A-Z]{1,2}$/, 'One or two capital letters').default('SH'),
    })
    .prefault({}),

  hours: z
    .object({
      week: z
        .object({
          mon: openDay('11:00', '20:00'),
          tue: openDay('11:00', '20:00'),
          wed: openDay('11:00', '20:00'),
          thu: openDay('11:00', '20:00'),
          fri: openDay('11:00', '20:00'),
          sat: openDay('11:00', '20:00'),
          sun: closedDay(),
        })
        .prefault({}),
      slotMinutes: int(10).default(30),
      perSlot: int(1).default(2),
      homeVisitFee: int().default(50000),
      homeVisitCity: z.string().default('Your City'),
    })
    .prefault({}),

  payments: z
    .object({
      advancePercent: int().max(100).default(50),
      minAdvance: int().default(100000),
    })
    .prefault({}),

  gst: z
    .object({
      registered: z.boolean().default(true),
      // Each outfit is taxed as one piece. Splitting a set into top and bottom pieces (design
      // §5.6, a CA's choice) comes in round 2 with its shares per garment; until then there is no
      // switch for it, so nobody turns on a setting that does nothing.
      /** Treat orders shipped abroad as zero-rated exports under an LUT. */
      exportZeroRated: z.boolean().default(false),
      classes: z
        .object({
          APPAREL: taxClass('6203', threshold5to18),
          FOOTWEAR: taxClass('6403', threshold5to18),
          JEWELLERY: taxClass('7117', { kind: 'FLAT', rate: 300 }),
          TAILORING_SERVICE: taxClass('998821', { kind: 'FLAT', rate: 500 }),
          SERVICE_FEE: taxClass('999799', { kind: 'FLAT', rate: 1800 }),
          SHIPPING: taxClass('996812', { kind: 'FLAT', rate: 1800 }),
        })
        .prefault({}),
    })
    .prefault({}),

  shipping: z
    .object({
      // Orders are collected from the shop (free) or sent by courier; there is no local delivery.
      india: int().default(25000),
      international: int().default(250000),
      courierDays: z
        .object({ in: int().default(4), intl: int().default(8) })
        .prefault({}),
    })
    .prefault({}),

  currency: z
    .object({
      /** Units of each currency per ₹1, used only to show rough prices. */
      rates: z
        .object({
          USD: z.number().positive().default(0.0118),
          GBP: z.number().positive().default(0.0093),
          AED: z.number().positive().default(0.0433),
          CAD: z.number().positive().default(0.0163),
          EUR: z.number().positive().default(0.0109),
        })
        .prefault({}),
    })
    .prefault({}),

  fabric: z
    .object({
      /** Fabric needed per garment type, in cm. */
      metresCm: perGarment({
        SHERWANI: 300, INDO_WESTERN: 300, BANDHGALA: 325, KURTA_SET: 275, NEHRU_JACKET: 125, SUIT: 325,
      }),
      /** Extra fabric (cm) for longer lengths, by length option code. */
      extraLengthCm: z.record(z.string(), int()).default({ ANKLE: 50, CALF: 25 }),
      sizeFactorAboveChestCm: z.number().positive().default(111.8),
      sizeFactor: z.number().min(1).default(1.15),
    })
    .prefault({}),

  deadline: z
    .object({
      baseDays: perGarment({
        SHERWANI: 18, INDO_WESTERN: 16, BANDHGALA: 16, KURTA_SET: 10, NEHRU_JACKET: 7, SUIT: 14,
      }),
      embroideryExtraDays: z
        .object({
          NONE: int().default(0),
          MINIMAL: int().default(2),
          MEDIUM: int().default(4),
          HEAVY: int().default(7),
          ALL_OVER: int().default(10),
        })
        .prefault({}),
      capacityItems: int(1).default(40),
      itemsPerDay: z.number().positive().default(3),
      trialBufferDays: int().default(2),
      safetyDays: int().default(3),
      rushReduction: z.number().min(0).max(0.9).default(0.3),
      rushPercent: int().max(100).default(15),
      alterationWeight: z.number().min(0).max(1).default(0.25),
    })
    .prefault({}),

  policies: z
    .object({
      alterationDays: int().default(15),
      freeCancelBefore: z.enum(['FABRIC_READY', 'CUTTING', 'STITCHING']).default('CUTTING'),
      salesMaxDiscountPercent: int().max(100).default(10),
    })
    .prefault({}),

  loyalty: z
    .object({
      pointsPer100: int().default(1),
      /** Paise one point is worth. */
      pointValue: int(1).default(100),
      maxRedeemPercent: int().max(100).default(10),
      referralNewCustomerOff: int().default(50000),
      referralPoints: int().default(500),
    })
    .prefault({}),

  groupTiers: z
    .array(z.object({ minMembers: int(2), percent: int().max(100) }))
    .default([
      { minMembers: 4, percent: 5 },
      { minMembers: 8, percent: 10 },
    ]),

  quotes: z.object({ validDays: int(1).default(14) }).prefault({}),

  swatch: z
    .object({ maxSwatches: int(1).default(6), fee: int().default(30000) })
    .prefault({}),

  chat: z.object({ retentionDays: int(1).default(30) }).prefault({}),
})

export type Settings = z.infer<typeof SettingsSchema>
export type SettingsKey = keyof Settings
export const SETTINGS_KEYS = Object.keys(SettingsSchema.shape) as SettingsKey[]
