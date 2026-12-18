// Design-studio choices: groups (steps) and their values. Prices are paise, including GST.
// renderKey must match what the outfit drawing understands (see .sdd/progress.md, Task 11).
import type { GarmentType, TaxClass } from '@/lib/domain/types'

type Value = {
  code: string
  label: string
  price?: number
  extraDays?: number
  taxClass?: TaxClass
  /** Empty or missing = every garment type of the group. */
  garmentTypes?: GarmentType[]
  keywords?: string[]
}
export type GroupSeed = {
  code: string
  name: string
  step: number
  garmentTypes: GarmentType[]
  multi?: boolean
  required?: boolean
  helpText?: string
  values: Value[]
}

const ALL: GarmentType[] = ['SHERWANI', 'INDO_WESTERN', 'BANDHGALA', 'KURTA_SET', 'NEHRU_JACKET', 'SUIT']
const LONG_COATS: GarmentType[] = ['SHERWANI', 'INDO_WESTERN']
const ETHNIC: GarmentType[] = ['SHERWANI', 'INDO_WESTERN', 'BANDHGALA', 'KURTA_SET', 'NEHRU_JACKET']
const NOT_SUIT: GarmentType[] = ETHNIC

export const OPTION_GROUPS: GroupSeed[] = [
  {
    code: 'collar',
    name: 'Collar',
    step: 2,
    garmentTypes: ALL,
    required: true,
    values: [
      { code: 'BAND', label: 'Band (mandarin) collar', garmentTypes: ['SHERWANI', 'INDO_WESTERN', 'BANDHGALA', 'KURTA_SET', 'NEHRU_JACKET'], keywords: ['band', 'mandarin', 'chinese'] },
      { code: 'HIGH_BAND', label: 'High band collar', price: 50000, garmentTypes: ['SHERWANI', 'INDO_WESTERN', 'BANDHGALA', 'NEHRU_JACKET'], keywords: ['high collar', 'high band'] },
      { code: 'ROUND', label: 'Round neck', garmentTypes: ['KURTA_SET'], keywords: ['round neck'] },
      { code: 'SHAWL', label: 'Shawl lapel', price: 80000, garmentTypes: ['INDO_WESTERN', 'SUIT'], keywords: ['shawl', 'tuxedo'] },
      { code: 'NOTCH', label: 'Notch lapel', garmentTypes: ['SUIT'], keywords: ['notch'] },
      { code: 'PEAK', label: 'Peak lapel', price: 60000, garmentTypes: ['SUIT'], keywords: ['peak'] },
    ],
  },
  {
    code: 'length',
    name: 'Length',
    step: 3,
    garmentTypes: ALL,
    required: true,
    values: [
      { code: 'SHORT', label: 'Short (hip)', garmentTypes: ['KURTA_SET', 'NEHRU_JACKET'], keywords: ['short'] },
      { code: 'HIP', label: 'Jacket length', garmentTypes: ['BANDHGALA', 'SUIT'] },
      { code: 'KNEE', label: 'Knee', garmentTypes: ['SHERWANI', 'INDO_WESTERN', 'KURTA_SET', 'NEHRU_JACKET'], keywords: ['knee'] },
      { code: 'BELOW_KNEE', label: 'Below the knee', garmentTypes: ['SHERWANI', 'INDO_WESTERN', 'KURTA_SET', 'NEHRU_JACKET'], keywords: ['below knee'] },
      { code: 'CALF', label: 'Calf', price: 30000, garmentTypes: LONG_COATS, keywords: ['calf'] },
      { code: 'ANKLE', label: 'Ankle (full length)', price: 60000, garmentTypes: LONG_COATS, keywords: ['ankle', 'full length', 'floor'] },
    ],
  },
  {
    code: 'closure',
    name: 'Front closure',
    step: 4,
    garmentTypes: ALL,
    required: true,
    values: [
      { code: 'VISIBLE', label: 'Visible buttons' },
      { code: 'CONCEALED', label: 'Hidden placket', price: 40000, garmentTypes: NOT_SUIT, keywords: ['hidden buttons', 'concealed'] },
    ],
  },
  {
    code: 'buttons',
    name: 'Buttons',
    step: 4,
    garmentTypes: ALL,
    required: true,
    values: [
      { code: 'GOLD', label: 'Gold metal', keywords: ['gold buttons'] },
      { code: 'BRASS', label: 'Antique brass', keywords: ['brass', 'antique'] },
      { code: 'PEARL', label: 'Pearl', price: 60000, keywords: ['pearl'] },
      { code: 'KUNDAN', label: 'Kundan stone', price: 250000, garmentTypes: ETHNIC, keywords: ['kundan', 'stone', 'jewelled'] },
      { code: 'SELF', label: 'Fabric-covered', price: 30000, keywords: ['self', 'fabric buttons'] },
    ],
  },
  {
    code: 'embroidery_level',
    name: 'Embroidery',
    step: 5,
    garmentTypes: ALL,
    required: true,
    helpText: 'More embroidery adds making days.',
    values: [
      { code: 'NONE', label: 'None', keywords: ['plain', 'no embroidery'] },
      { code: 'MINIMAL', label: 'Minimal (collar and cuffs)', price: 200000, extraDays: 2, keywords: ['minimal', 'light', 'subtle'] },
      { code: 'MEDIUM', label: 'Medium (collar, cuffs, front)', price: 450000, extraDays: 4, garmentTypes: NOT_SUIT, keywords: ['medium'] },
      { code: 'HEAVY', label: 'Heavy (with chest panel and border)', price: 950000, extraDays: 7, garmentTypes: NOT_SUIT, keywords: ['heavy', 'rich', 'grand'] },
      { code: 'ALL_OVER', label: 'All over', price: 1800000, extraDays: 10, garmentTypes: NOT_SUIT, keywords: ['all over', 'full embroidery'] },
    ],
  },
  {
    code: 'embroidery_type',
    name: 'Embroidery work',
    step: 5,
    garmentTypes: ALL,
    values: [
      { code: 'ZARDOSI', label: 'Zardosi', price: 150000, keywords: ['zardosi', 'zardozi', 'zari'] },
      { code: 'RESHAM', label: 'Resham (silk thread)', keywords: ['resham', 'thread'] },
      { code: 'MIRROR', label: 'Mirror work', price: 80000, garmentTypes: NOT_SUIT, keywords: ['mirror'] },
      { code: 'SEQUINS', label: 'Sequins', price: 50000, keywords: ['sequins', 'sequin'] },
      { code: 'DABKA', label: 'Dabka', price: 120000, garmentTypes: NOT_SUIT, keywords: ['dabka'] },
      { code: 'AARI', label: 'Aari', price: 60000, keywords: ['aari'] },
      { code: 'CHIKANKARI', label: 'Chikankari', price: 100000, garmentTypes: ['KURTA_SET', 'SHERWANI', 'NEHRU_JACKET'], keywords: ['chikankari', 'chikan', 'lucknowi'] },
    ],
  },
  {
    code: 'embroidery_colour',
    name: 'Thread colour',
    step: 5,
    garmentTypes: ALL,
    values: [
      { code: 'GOLD', label: 'Gold', keywords: ['gold', 'golden'] },
      { code: 'SILVER', label: 'Silver', keywords: ['silver'] },
      { code: 'TONE_ON_TONE', label: 'Tone on tone', keywords: ['tone on tone', 'self colour', 'subtle'] },
      { code: 'MULTI', label: 'Multi-colour', price: 50000, keywords: ['multi', 'colourful', 'colorful'] },
    ],
  },
  {
    code: 'embroidery_placement',
    name: 'Where the embroidery goes',
    step: 5,
    garmentTypes: ALL,
    multi: true,
    values: [
      { code: 'COLLAR', label: 'Collar', keywords: ['collar'] },
      { code: 'CUFFS', label: 'Cuffs', keywords: ['cuffs', 'sleeves'] },
      { code: 'PLACKET', label: 'Front placket', garmentTypes: NOT_SUIT, keywords: ['placket', 'front'] },
      { code: 'CHEST', label: 'Chest panel', garmentTypes: NOT_SUIT, keywords: ['chest', 'yoke'] },
      { code: 'BORDER', label: 'Hem border', keywords: ['border', 'hem'] },
    ],
  },
  {
    code: 'bottom',
    name: 'Bottom wear',
    step: 6,
    garmentTypes: ALL,
    required: true,
    values: [
      { code: 'CHURIDAR', label: 'Churidar', garmentTypes: ['SHERWANI', 'INDO_WESTERN', 'KURTA_SET', 'NEHRU_JACKET'], keywords: ['churidar'] },
      { code: 'PAJAMA', label: 'Straight pajama', garmentTypes: ['SHERWANI', 'KURTA_SET', 'NEHRU_JACKET'], keywords: ['pajama', 'pyjama'] },
      { code: 'DHOTI', label: 'Dhoti', price: 120000, garmentTypes: ['SHERWANI', 'INDO_WESTERN', 'KURTA_SET'], keywords: ['dhoti'] },
      { code: 'PATIALA', label: 'Patiala', price: 80000, garmentTypes: ['KURTA_SET'], keywords: ['patiala'] },
      { code: 'TROUSER', label: 'Trouser', garmentTypes: ['INDO_WESTERN', 'BANDHGALA', 'NEHRU_JACKET', 'SUIT'], keywords: ['trouser', 'pants'] },
      { code: 'BREECHES', label: 'Jodhpuri breeches', price: 150000, garmentTypes: ['BANDHGALA'], keywords: ['breeches', 'jodhpurs', 'jodhpuri'] },
    ],
  },
  {
    code: 'lining',
    name: 'Lining',
    step: 7,
    garmentTypes: ALL,
    values: [
      { code: 'UNLINED', label: 'Unlined', garmentTypes: ['KURTA_SET'] },
      { code: 'COTTON', label: 'Cotton' },
      { code: 'SATIN', label: 'Satin', price: 50000 },
      { code: 'SILK', label: 'Pure silk', price: 120000 },
    ],
  },
  {
    code: 'fit',
    name: 'Fit',
    step: 7,
    garmentTypes: ALL,
    required: true,
    values: [
      { code: 'SLIM', label: 'Slim', keywords: ['slim', 'fitted'] },
      { code: 'REGULAR', label: 'Regular', keywords: ['regular'] },
      { code: 'RELAXED', label: 'Relaxed', keywords: ['relaxed', 'loose'] },
    ],
  },
  {
    code: 'addons',
    name: 'Complete the look',
    step: 8,
    garmentTypes: ALL,
    multi: true,
    values: [
      { code: 'SAFA', label: 'Safa (turban)', price: 350000, taxClass: 'APPAREL', garmentTypes: ETHNIC, keywords: ['safa', 'turban', 'pagdi'] },
      { code: 'KALGI', label: 'Kalgi for the safa', price: 120000, taxClass: 'JEWELLERY', garmentTypes: ETHNIC, keywords: ['kalgi', 'turban brooch'] },
      { code: 'STOLE', label: 'Stole / dupatta', price: 250000, taxClass: 'APPAREL', garmentTypes: ETHNIC, keywords: ['stole', 'dupatta', 'shawl drape'] },
      { code: 'MOJARI', label: 'Mojari (embroidered shoes)', price: 300000, taxClass: 'FOOTWEAR', garmentTypes: ETHNIC, keywords: ['mojari', 'jutti', 'shoes'] },
      { code: 'MALA', label: 'Pearl mala', price: 220000, taxClass: 'JEWELLERY', garmentTypes: ETHNIC, keywords: ['mala', 'necklace', 'pearls'] },
      { code: 'BROOCH', label: 'Brooch', price: 150000, taxClass: 'JEWELLERY', keywords: ['brooch'] },
      { code: 'POCKET_SQUARE', label: 'Pocket square', price: 50000, taxClass: 'APPAREL', garmentTypes: ['SUIT', 'BANDHGALA', 'NEHRU_JACKET'], keywords: ['pocket square'] },
    ],
  },
  {
    code: 'monogram',
    name: 'Monogram',
    step: 9,
    garmentTypes: ALL,
    helpText: 'Up to 3 initials, stitched inside.',
    values: [{ code: 'YES', label: 'Add a monogram', price: 30000, keywords: ['monogram', 'initials'] }],
  },
]
