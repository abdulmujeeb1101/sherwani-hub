// A square fabric sample drawn with the same textures as the outfit drawings.
import { hashId } from '@/components/garment/colour'
import { TextureDefs, textureFill } from '@/components/garment/textures'
import type { Texture } from '@/lib/domain/types'

export function FabricSwatch({
  hex,
  texture,
  label,
  className,
}: {
  hex: string
  texture: Texture
  label: string
  className?: string
}) {
  const id = `s${hashId(`${hex}${texture}${label}`)}`
  return (
    <svg
      viewBox="0 0 120 120"
      role={label ? 'img' : undefined}
      aria-label={label || undefined}
      aria-hidden={label ? undefined : true}
      className={className}
    >
      <defs>
        <TextureDefs id={id} texture={texture} hex={hex} />
      </defs>
      <rect width="120" height="120" fill={textureFill(id, texture, hex)} />
    </svg>
  )
}
