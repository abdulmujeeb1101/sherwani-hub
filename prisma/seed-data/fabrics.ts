// Sample fabric library. Prices are paise per metre, including GST; stock is in cm.
import type { GarmentType, Texture } from '@/lib/domain/types'

type FabricType = 'RAW_SILK' | 'BROCADE' | 'VELVET' | 'JACQUARD' | 'SILK' | 'COTTON_SILK' | 'LINEN' | 'SUITING' | 'CHANDERI' | 'KHADI'

export type FabricSeed = {
  slug: string
  name: string
  type: FabricType
  colourName: string
  colourHex: string
  colourFamily: string
  pricePerMetre: number
  stockCm: number
}

const BY_TYPE: Record<FabricType, { texture: Texture; garments: GarmentType[] }> = {
  RAW_SILK: { texture: 'RAW_SILK', garments: ['SHERWANI', 'INDO_WESTERN', 'BANDHGALA', 'KURTA_SET', 'NEHRU_JACKET'] },
  BROCADE: { texture: 'BROCADE', garments: ['SHERWANI', 'INDO_WESTERN', 'BANDHGALA', 'NEHRU_JACKET'] },
  VELVET: { texture: 'VELVET', garments: ['SHERWANI', 'INDO_WESTERN', 'BANDHGALA', 'NEHRU_JACKET'] },
  JACQUARD: { texture: 'JACQUARD', garments: ['SHERWANI', 'INDO_WESTERN', 'BANDHGALA', 'NEHRU_JACKET', 'KURTA_SET', 'SUIT'] },
  SILK: { texture: 'SILK', garments: ['SHERWANI', 'INDO_WESTERN', 'KURTA_SET'] },
  COTTON_SILK: { texture: 'SILK', garments: ['KURTA_SET', 'NEHRU_JACKET'] },
  LINEN: { texture: 'LINEN', garments: ['KURTA_SET', 'BANDHGALA', 'SUIT'] },
  SUITING: { texture: 'PLAIN', garments: ['SUIT', 'BANDHGALA'] },
  CHANDERI: { texture: 'SILK', garments: ['KURTA_SET'] },
  KHADI: { texture: 'LINEN', garments: ['KURTA_SET', 'NEHRU_JACKET'] },
}

export const textureOf = (type: FabricType) => BY_TYPE[type].texture
export const garmentsFor = (type: FabricType) => BY_TYPE[type].garments

const f = (
  slug: string,
  name: string,
  type: FabricType,
  colourName: string,
  colourHex: string,
  colourFamily: string,
  rupeesPerMetre: number,
  stockMetres: number,
): FabricSeed => ({
  slug,
  name,
  type,
  colourName,
  colourHex,
  colourFamily,
  pricePerMetre: rupeesPerMetre * 100,
  stockCm: stockMetres * 100,
})

export const FABRICS: FabricSeed[] = [
  f('emerald-raw-silk', 'Emerald raw silk', 'RAW_SILK', 'Emerald', '#0f6b4f', 'green', 2200, 40),
  f('ivory-raw-silk', 'Ivory raw silk', 'RAW_SILK', 'Ivory', '#efe3c6', 'ivory', 2100, 55),
  f('maroon-raw-silk', 'Maroon raw silk', 'RAW_SILK', 'Maroon', '#7a1f2b', 'red', 2200, 30),
  f('peach-raw-silk', 'Peach raw silk', 'RAW_SILK', 'Peach', '#f2c5a7', 'pink', 2000, 25),
  f('gold-banarasi-brocade', 'Gold Banarasi brocade', 'BROCADE', 'Antique gold', '#c9a54b', 'gold', 3400, 20),
  f('ivory-zari-brocade', 'Ivory zari brocade', 'BROCADE', 'Ivory', '#ede1c4', 'ivory', 3200, 28),
  f('royal-blue-brocade', 'Royal blue brocade', 'BROCADE', 'Royal blue', '#1f3b73', 'blue', 3300, 18),
  f('wine-brocade', 'Wine brocade', 'BROCADE', 'Wine', '#5e1a2b', 'red', 3300, 4),
  f('emerald-velvet', 'Emerald velvet', 'VELVET', 'Emerald', '#0b4d3a', 'green', 3800, 22),
  f('midnight-velvet', 'Midnight velvet', 'VELVET', 'Midnight blue', '#1a2238', 'blue', 3600, 20),
  f('burgundy-velvet', 'Burgundy velvet', 'VELVET', 'Burgundy', '#5c1424', 'red', 3600, 16),
  f('bottle-green-velvet', 'Bottle green velvet', 'VELVET', 'Bottle green', '#173f2f', 'green', 3500, 12),
  f('champagne-jacquard', 'Champagne jacquard', 'JACQUARD', 'Champagne', '#d9c7a0', 'gold', 2600, 30),
  f('onion-pink-jacquard', 'Onion pink jacquard', 'JACQUARD', 'Onion pink', '#c98e95', 'pink', 2400, 26),
  f('black-jacquard', 'Black jacquard', 'JACQUARD', 'Black', '#23211f', 'black', 2500, 35),
  f('teal-jacquard', 'Teal jacquard', 'JACQUARD', 'Teal', '#1f5f63', 'blue', 2500, 24),
  f('mint-silk', 'Mint silk', 'SILK', 'Mint', '#b9d8c2', 'green', 1800, 40),
  f('powder-blue-silk', 'Powder blue silk', 'SILK', 'Powder blue', '#afc6dd', 'blue', 1800, 32),
  f('rose-gold-silk', 'Rose gold silk', 'SILK', 'Rose gold', '#d9a99a', 'pink', 1900, 20),
  f('sand-cotton-silk', 'Sand cotton silk', 'COTTON_SILK', 'Sand', '#d8c7a3', 'ivory', 1100, 60),
  f('sage-cotton-silk', 'Sage cotton silk', 'COTTON_SILK', 'Sage', '#a8b79a', 'green', 1100, 45),
  f('white-linen', 'White linen', 'LINEN', 'White', '#f5f1e8', 'ivory', 900, 80),
  f('navy-linen', 'Navy linen', 'LINEN', 'Navy', '#263a5e', 'blue', 950, 50),
  f('olive-linen', 'Olive linen', 'LINEN', 'Olive', '#6b7350', 'green', 950, 35),
  f('charcoal-suiting', 'Charcoal wool-blend suiting', 'SUITING', 'Charcoal', '#33363b', 'grey', 2400, 45),
  f('navy-suiting', 'Navy wool-blend suiting', 'SUITING', 'Navy', '#1f2f55', 'blue', 2400, 45),
  f('grey-suiting', 'Grey wool-blend suiting', 'SUITING', 'Grey', '#7a7d82', 'grey', 2200, 30),
  f('pista-chanderi', 'Pista chanderi', 'CHANDERI', 'Pista green', '#cfe0b4', 'green', 1300, 38),
  f('lemon-chanderi', 'Lemon chanderi', 'CHANDERI', 'Lemon', '#f1e3a0', 'gold', 1300, 30),
  f('natural-khadi', 'Natural khadi', 'KHADI', 'Natural', '#e4d8bf', 'ivory', 700, 70),
  f('indigo-khadi', 'Indigo khadi', 'KHADI', 'Indigo', '#2f3f73', 'blue', 750, 40),
  f('ivory-silk', 'Ivory silk', 'SILK', 'Ivory', '#f2ead6', 'ivory', 1900, 36),
]
