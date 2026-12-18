// The drawn outfit: a front view on a faceless dress form that follows every studio choice.
// Used for style cards without photos, the design-studio preview, and job cards.
import { hashId } from '@/components/garment/colour'
import { Bottom } from '@/components/garment/parts/bottom'
import { BodyAddOns, HeadAddOns } from '@/components/garment/parts/addons'
import { Body, outerOutline } from '@/components/garment/parts/body'
import { Buttons } from '@/components/garment/parts/buttons'
import { Collar } from '@/components/garment/parts/collar'
import { Embroidery } from '@/components/garment/parts/embroidery'
import { Feet, Hands, HeadAndNeck } from '@/components/garment/parts/mannequin'
import { TextureDefs, textureFill } from '@/components/garment/textures'
import type { RenderSpec } from '@/components/garment/spec'

export function GarmentSvg({
  spec,
  title,
  className,
}: {
  spec: RenderSpec
  /** Read by screen readers, e.g. "Emerald velvet sherwani with gold zardosi". */
  title: string
  className?: string
}) {
  // Stable per outfit, so pages showing several outfits never share pattern ids.
  const id = `g${hashId(JSON.stringify(spec) + title)}`
  const fill = textureFill(id, spec.texture, spec.fabricHex)

  return (
    <svg
      viewBox="0 0 400 600"
      role="img"
      aria-labelledby={`${id}-title`}
      className={className}
      xmlns="http://www.w3.org/2000/svg"
    >
      <title id={`${id}-title`}>{title}</title>
      <defs>
        <TextureDefs id={id} texture={spec.texture} hex={spec.fabricHex} />
      </defs>
      <ellipse cx="200" cy="574" rx="110" ry="10" fill="#1e1b16" opacity="0.08" />
      <HeadAndNeck />
      <Bottom kind={spec.bottom} hex={spec.bottomHex} />
      {!spec.addOns.includes('MOJARI') && <Feet />}
      <Body spec={spec} fill={fill} id={id} />
      <Embroidery spec={spec} id={id} outline={outerOutline(spec)} />
      <Collar spec={spec} fill={fill} />
      <Buttons spec={spec} />
      <Hands />
      <BodyAddOns spec={spec} />
      <HeadAddOns spec={spec} />
    </svg>
  )
}
