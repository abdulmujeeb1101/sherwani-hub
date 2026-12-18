// Sample styles: ready designs customers start from. Stitching prices are paise, including GST,
// without fabric. Every default option must fit the garment (checked by tests/integration/seed.test.ts).
import type { GarmentType } from '@/lib/domain/types'

export type StyleSeed = {
  slug: string
  name: string
  garmentType: GarmentType
  occasions: string[]
  description: string
  stitchingRupees: number
  fabric: string
  options: Record<string, string | string[]>
  featured?: boolean
}

const heavyGold = {
  embroidery_level: 'HEAVY',
  embroidery_type: 'ZARDOSI',
  embroidery_colour: 'GOLD',
  embroidery_placement: ['COLLAR', 'CUFFS', 'PLACKET', 'CHEST', 'BORDER'],
}
const none = { embroidery_level: 'NONE' }

export const STYLES: StyleSeed[] = [
  // Sherwanis
  {
    slug: 'emerald-zardosi-sherwani',
    name: 'Emerald Zardosi Sherwani',
    garmentType: 'SHERWANI',
    occasions: ['wedding', 'reception'],
    description: 'Deep emerald velvet with rich gold zardosi on the collar, chest and hem. Made for the groom.',
    stitchingRupees: 14000,
    fabric: 'emerald-velvet',
    options: { collar: 'BAND', length: 'ANKLE', closure: 'VISIBLE', buttons: 'KUNDAN', ...heavyGold, bottom: 'CHURIDAR', lining: 'SATIN', fit: 'REGULAR' },
    featured: true,
  },
  {
    slug: 'ivory-raw-silk-sherwani',
    name: 'Ivory Raw Silk Sherwani',
    garmentType: 'SHERWANI',
    occasions: ['wedding', 'sangeet'],
    description: 'Classic ivory raw silk with gold resham on the collar, cuffs and front.',
    stitchingRupees: 12000,
    fabric: 'ivory-raw-silk',
    options: {
      collar: 'HIGH_BAND', length: 'BELOW_KNEE', closure: 'VISIBLE', buttons: 'GOLD',
      embroidery_level: 'MEDIUM', embroidery_type: 'RESHAM', embroidery_colour: 'GOLD', embroidery_placement: ['COLLAR', 'CUFFS', 'PLACKET'],
      bottom: 'CHURIDAR', lining: 'COTTON', fit: 'REGULAR',
    },
    featured: true,
  },
  {
    slug: 'burgundy-velvet-sherwani',
    name: 'Burgundy Velvet Sherwani',
    garmentType: 'SHERWANI',
    occasions: ['reception'],
    description: 'Burgundy velvet with dabka work and a dhoti, for a grand reception.',
    stitchingRupees: 15000,
    fabric: 'burgundy-velvet',
    options: {
      collar: 'BAND', length: 'CALF', closure: 'VISIBLE', buttons: 'BRASS',
      embroidery_level: 'HEAVY', embroidery_type: 'DABKA', embroidery_colour: 'GOLD', embroidery_placement: ['COLLAR', 'CUFFS', 'CHEST', 'BORDER'],
      bottom: 'DHOTI', lining: 'SATIN', fit: 'REGULAR',
    },
  },
  {
    slug: 'peach-pastel-sherwani',
    name: 'Peach Pastel Sherwani',
    garmentType: 'SHERWANI',
    occasions: ['mehendi', 'haldi', 'sangeet'],
    description: 'Soft peach raw silk with tone-on-tone chikankari, light and easy for day events.',
    stitchingRupees: 11000,
    fabric: 'peach-raw-silk',
    options: {
      collar: 'BAND', length: 'KNEE', closure: 'VISIBLE', buttons: 'PEARL',
      embroidery_level: 'MINIMAL', embroidery_type: 'CHIKANKARI', embroidery_colour: 'TONE_ON_TONE', embroidery_placement: ['COLLAR', 'CUFFS'],
      bottom: 'PAJAMA', lining: 'COTTON', fit: 'REGULAR',
    },
  },
  // Indo-western
  {
    slug: 'ivory-brocade-indo-western',
    name: 'Ivory Brocade Indo-western',
    garmentType: 'INDO_WESTERN',
    occasions: ['reception', 'sangeet'],
    description: 'Ivory zari brocade with a shawl lapel and an asymmetric front.',
    stitchingRupees: 13000,
    fabric: 'ivory-zari-brocade',
    options: {
      collar: 'SHAWL', length: 'CALF', closure: 'VISIBLE', buttons: 'PEARL',
      embroidery_level: 'MEDIUM', embroidery_type: 'RESHAM', embroidery_colour: 'GOLD', embroidery_placement: ['COLLAR', 'BORDER'],
      bottom: 'TROUSER', lining: 'SATIN', fit: 'SLIM',
    },
    featured: true,
  },
  {
    slug: 'midnight-velvet-indo-western',
    name: 'Midnight Velvet Indo-western',
    garmentType: 'INDO_WESTERN',
    occasions: ['reception', 'party'],
    description: 'Midnight blue velvet with silver sequins and a hidden placket.',
    stitchingRupees: 14500,
    fabric: 'midnight-velvet',
    options: {
      collar: 'HIGH_BAND', length: 'ANKLE', closure: 'CONCEALED', buttons: 'SELF',
      embroidery_level: 'HEAVY', embroidery_type: 'SEQUINS', embroidery_colour: 'SILVER', embroidery_placement: ['COLLAR', 'CUFFS', 'CHEST', 'BORDER'],
      bottom: 'TROUSER', lining: 'SATIN', fit: 'SLIM',
    },
  },
  {
    slug: 'teal-jacquard-drape',
    name: 'Teal Jacquard Drape',
    garmentType: 'INDO_WESTERN',
    occasions: ['sangeet', 'festive'],
    description: 'Teal jacquard with a touch of mirror work, worn with a dhoti.',
    stitchingRupees: 12500,
    fabric: 'teal-jacquard',
    options: {
      collar: 'HIGH_BAND', length: 'BELOW_KNEE', closure: 'VISIBLE', buttons: 'GOLD',
      embroidery_level: 'MINIMAL', embroidery_type: 'MIRROR', embroidery_colour: 'MULTI', embroidery_placement: ['COLLAR', 'CUFFS'],
      bottom: 'DHOTI', lining: 'COTTON', fit: 'REGULAR',
    },
  },
  // Bandhgala / Jodhpuri
  {
    slug: 'royal-blue-jodhpuri',
    name: 'Royal Blue Jodhpuri Suit',
    garmentType: 'BANDHGALA',
    occasions: ['wedding', 'reception'],
    description: 'Royal blue brocade bandhgala with Jodhpuri breeches.',
    stitchingRupees: 12000,
    fabric: 'royal-blue-brocade',
    options: { collar: 'BAND', length: 'HIP', closure: 'VISIBLE', buttons: 'GOLD', ...none, bottom: 'BREECHES', lining: 'SATIN', fit: 'SLIM' },
    featured: true,
  },
  {
    slug: 'black-jacquard-bandhgala',
    name: 'Black Jacquard Bandhgala',
    garmentType: 'BANDHGALA',
    occasions: ['reception', 'party'],
    description: 'Black jacquard with kundan buttons and fine gold zardosi on the collar and cuffs.',
    stitchingRupees: 11500,
    fabric: 'black-jacquard',
    options: {
      collar: 'BAND', length: 'HIP', closure: 'VISIBLE', buttons: 'KUNDAN',
      embroidery_level: 'MINIMAL', embroidery_type: 'ZARDOSI', embroidery_colour: 'GOLD', embroidery_placement: ['COLLAR', 'CUFFS'],
      bottom: 'TROUSER', lining: 'SATIN', fit: 'SLIM',
    },
  },
  {
    slug: 'wine-brocade-bandhgala',
    name: 'Wine Brocade Bandhgala',
    garmentType: 'BANDHGALA',
    occasions: ['festive', 'party'],
    description: 'Wine brocade bandhgala with antique brass buttons.',
    stitchingRupees: 11000,
    fabric: 'wine-brocade',
    options: { collar: 'BAND', length: 'HIP', closure: 'VISIBLE', buttons: 'BRASS', ...none, bottom: 'TROUSER', lining: 'SATIN', fit: 'REGULAR' },
  },
  {
    slug: 'navy-linen-bandhgala',
    name: 'Navy Linen Bandhgala',
    garmentType: 'BANDHGALA',
    occasions: ['festive', 'party'],
    description: 'A lighter navy linen bandhgala for daytime functions.',
    stitchingRupees: 9000,
    fabric: 'navy-linen',
    options: { collar: 'BAND', length: 'HIP', closure: 'VISIBLE', buttons: 'SELF', ...none, bottom: 'TROUSER', lining: 'COTTON', fit: 'REGULAR' },
  },
  // Kurta sets
  {
    slug: 'mint-chikankari-kurta',
    name: 'Mint Chikankari Kurta Set',
    garmentType: 'KURTA_SET',
    occasions: ['haldi', 'mehendi', 'eid'],
    description: 'Mint silk kurta with tone-on-tone chikankari, with a straight pajama.',
    stitchingRupees: 4500,
    fabric: 'mint-silk',
    options: {
      collar: 'ROUND', length: 'KNEE', closure: 'VISIBLE', buttons: 'PEARL',
      embroidery_level: 'MEDIUM', embroidery_type: 'CHIKANKARI', embroidery_colour: 'TONE_ON_TONE', embroidery_placement: ['COLLAR', 'PLACKET'],
      bottom: 'PAJAMA', lining: 'UNLINED', fit: 'REGULAR',
    },
    featured: true,
  },
  {
    slug: 'pista-chanderi-kurta',
    name: 'Pista Chanderi Kurta Set',
    garmentType: 'KURTA_SET',
    occasions: ['eid', 'festive'],
    description: 'Airy pista chanderi with a band collar and resham on the collar and cuffs.',
    stitchingRupees: 3800,
    fabric: 'pista-chanderi',
    options: {
      collar: 'BAND', length: 'KNEE', closure: 'VISIBLE', buttons: 'SELF',
      embroidery_level: 'MINIMAL', embroidery_type: 'RESHAM', embroidery_colour: 'GOLD', embroidery_placement: ['COLLAR', 'CUFFS'],
      bottom: 'CHURIDAR', lining: 'UNLINED', fit: 'REGULAR',
    },
  },
  {
    slug: 'white-linen-kurta',
    name: 'White Linen Kurta Set',
    garmentType: 'KURTA_SET',
    occasions: ['haldi', 'festive'],
    description: 'A simple white linen kurta for haldi and summer functions.',
    stitchingRupees: 3000,
    fabric: 'white-linen',
    options: { collar: 'ROUND', length: 'SHORT', closure: 'VISIBLE', buttons: 'SELF', ...none, bottom: 'PAJAMA', lining: 'UNLINED', fit: 'RELAXED' },
  },
  {
    slug: 'onion-pink-jacquard-kurta',
    name: 'Onion Pink Jacquard Kurta Set',
    garmentType: 'KURTA_SET',
    occasions: ['sangeet', 'mehendi'],
    description: 'Onion pink jacquard kurta with a patiala.',
    stitchingRupees: 5500,
    fabric: 'onion-pink-jacquard',
    options: {
      collar: 'BAND', length: 'BELOW_KNEE', closure: 'VISIBLE', buttons: 'GOLD',
      embroidery_level: 'MINIMAL', embroidery_type: 'AARI', embroidery_colour: 'GOLD', embroidery_placement: ['COLLAR', 'CUFFS'],
      bottom: 'PATIALA', lining: 'UNLINED', fit: 'REGULAR',
    },
  },
  // Nehru jackets (with an ivory kurta set)
  {
    slug: 'gold-brocade-nehru',
    name: 'Gold Brocade Nehru Jacket Set',
    garmentType: 'NEHRU_JACKET',
    occasions: ['wedding', 'festive'],
    description: 'Gold Banarasi brocade Nehru jacket over an ivory kurta and churidar.',
    stitchingRupees: 6000,
    fabric: 'gold-banarasi-brocade',
    options: { collar: 'BAND', length: 'KNEE', closure: 'VISIBLE', buttons: 'GOLD', ...none, bottom: 'CHURIDAR', lining: 'SATIN', fit: 'REGULAR' },
    featured: true,
  },
  {
    slug: 'midnight-velvet-nehru',
    name: 'Midnight Velvet Nehru Jacket Set',
    garmentType: 'NEHRU_JACKET',
    occasions: ['sangeet', 'festive'],
    description: 'Midnight velvet Nehru jacket with brass buttons, over an ivory kurta.',
    stitchingRupees: 6500,
    fabric: 'midnight-velvet',
    options: { collar: 'BAND', length: 'KNEE', closure: 'VISIBLE', buttons: 'BRASS', ...none, bottom: 'CHURIDAR', lining: 'SATIN', fit: 'REGULAR' },
  },
  {
    slug: 'sage-cotton-silk-nehru',
    name: 'Sage Cotton Silk Nehru Jacket Set',
    garmentType: 'NEHRU_JACKET',
    occasions: ['eid', 'festive'],
    description: 'Sage cotton silk Nehru jacket over a short ivory kurta and pajama.',
    stitchingRupees: 5000,
    fabric: 'sage-cotton-silk',
    options: { collar: 'BAND', length: 'SHORT', closure: 'VISIBLE', buttons: 'SELF', ...none, bottom: 'PAJAMA', lining: 'COTTON', fit: 'REGULAR' },
  },
  // Suits
  {
    slug: 'charcoal-peak-lapel-suit',
    name: 'Charcoal Peak Lapel Suit',
    garmentType: 'SUIT',
    occasions: ['reception', 'party'],
    description: 'Charcoal wool-blend two-piece with sharp peak lapels.',
    stitchingRupees: 16000,
    fabric: 'charcoal-suiting',
    options: { collar: 'PEAK', length: 'HIP', closure: 'VISIBLE', buttons: 'SELF', ...none, bottom: 'TROUSER', lining: 'SATIN', fit: 'SLIM' },
  },
  {
    slug: 'navy-notch-suit',
    name: 'Navy Notch Lapel Suit',
    garmentType: 'SUIT',
    occasions: ['reception', 'party'],
    description: 'A navy two-piece with notch lapels, for receptions and beyond.',
    stitchingRupees: 15000,
    fabric: 'navy-suiting',
    options: { collar: 'NOTCH', length: 'HIP', closure: 'VISIBLE', buttons: 'SELF', ...none, bottom: 'TROUSER', lining: 'SATIN', fit: 'REGULAR' },
  },
  {
    slug: 'champagne-shawl-tuxedo',
    name: 'Champagne Shawl Lapel Tuxedo',
    garmentType: 'SUIT',
    occasions: ['reception'],
    description: 'Champagne jacquard tuxedo with a shawl lapel.',
    stitchingRupees: 17500,
    fabric: 'champagne-jacquard',
    options: { collar: 'SHAWL', length: 'HIP', closure: 'VISIBLE', buttons: 'SELF', ...none, bottom: 'TROUSER', lining: 'SILK', fit: 'SLIM' },
    featured: true,
  },
]
