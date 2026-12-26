import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { GarmentSvg } from '@/components/garment/GarmentSvg'
import { defaultSpec, specFromDesign, type RenderSpec } from '@/components/garment/spec'
import { GARMENT_TYPES, type DesignConfig } from '@/lib/domain/types'

const render = (spec: RenderSpec, title = 'Test outfit') =>
  renderToStaticMarkup(<GarmentSvg spec={spec} title={title} />)

describe('GarmentSvg', () => {
  it.each(GARMENT_TYPES)('draws a body for %s', (type) => {
    expect(render(defaultSpec(type))).toContain('data-layer="body"')
  })

  it('gives each drawing its own ids, even the same outfit twice on one page', () => {
    const spec = defaultSpec('SHERWANI')
    const html = renderToStaticMarkup(
      <>
        <GarmentSvg spec={spec} title="Emerald sherwani" />
        <GarmentSvg spec={spec} title="Emerald sherwani" />
      </>,
    )
    const ids = [...html.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]!)
    expect(ids.length).toBeGreaterThan(2)
    expect(new Set(ids).size).toBe(ids.length)
    // References inside each drawing still point at its own ids.
    for (const ref of html.matchAll(/url\(#([^)]+)\)/g)) expect(ids).toContain(ref[1])
  })

  it('is an image with a title for screen readers', () => {
    const html = render(defaultSpec('SHERWANI'), 'Emerald velvet sherwani')
    expect(html).toMatch(/<svg[^>]*role="img"/)
    expect(html).toContain('<title')
    expect(html).toContain('Emerald velvet sherwani')
  })

  it('draws no embroidery when the level is none', () => {
    const spec = defaultSpec('SHERWANI')
    const plain = { ...spec, embroidery: { ...spec.embroidery, level: 'NONE' as const, placements: ['COLLAR'] } }
    expect(render(plain)).not.toContain('data-layer="embroidery"')
    const rich = { ...spec, embroidery: { ...spec.embroidery, level: 'MEDIUM' as const, placements: ['COLLAR', 'BORDER'] } }
    expect(render(rich)).toContain('data-layer="embroidery"')
  })

  it('draws the chosen collar', () => {
    const spec = defaultSpec('INDO_WESTERN')
    expect(render({ ...spec, collar: 'SHAWL' })).toContain('data-collar="SHAWL"')
    expect(render({ ...spec, collar: 'BAND' })).toContain('data-collar="BAND"')
  })

  it('draws buttons only for a visible closure', () => {
    const spec = defaultSpec('SHERWANI')
    expect(render({ ...spec, closure: 'VISIBLE' })).toContain('data-layer="buttons"')
    expect(render({ ...spec, closure: 'CONCEALED' })).not.toContain('data-layer="buttons"')
  })

  it('draws each add-on on its own layer', () => {
    const html = render({ ...defaultSpec('SHERWANI'), addOns: ['SAFA', 'MOJARI', 'STOLE'] })
    expect(html).toContain('data-layer="addon-SAFA"')
    expect(html).toContain('data-layer="addon-MOJARI"')
    expect(html).toContain('data-layer="addon-STOLE"')
  })

  it('makes a longer sherwani for a longer length', () => {
    const hem = (length: string) =>
      Number(render({ ...defaultSpec('SHERWANI'), length }).match(/data-hem="(\d+)"/)![1])
    expect(hem('ANKLE')).toBeGreaterThan(hem('CALF'))
    expect(hem('CALF')).toBeGreaterThan(hem('KNEE'))
  })

  it('renders the same markup every time (safe for hydration)', () => {
    const spec = defaultSpec('SUIT')
    expect(render(spec)).toBe(render(spec))
  })

  it('gives two different outfits different pattern ids, so one page can show both', () => {
    const a = render({ ...defaultSpec('SHERWANI'), texture: 'BROCADE' })
    const b = render({ ...defaultSpec('SHERWANI'), texture: 'BROCADE', fabricHex: '#7A1F2B' })
    const idOf = (html: string) => html.match(/<pattern id="([^"]+)"/)![1]
    expect(idOf(a)).not.toBe(idOf(b))
  })
})

describe('specFromDesign', () => {
  const values = [
    { groupCode: 'collar', code: 'SHAWL', renderKey: 'SHAWL' },
    { groupCode: 'length', code: 'CALF', renderKey: 'CALF' },
    { groupCode: 'closure', code: 'CONCEALED', renderKey: 'CONCEALED' },
    { groupCode: 'embroidery_level', code: 'HEAVY', renderKey: 'HEAVY' },
    { groupCode: 'embroidery_colour', code: 'GOLD', renderKey: 'GOLD' },
    { groupCode: 'embroidery_placement', code: 'COLLAR', renderKey: 'COLLAR' },
    { groupCode: 'embroidery_placement', code: 'BORDER', renderKey: 'BORDER' },
    { groupCode: 'bottom', code: 'CHURIDAR', renderKey: 'CHURIDAR' },
    { groupCode: 'addons', code: 'SAFA_MAROON', renderKey: 'SAFA' },
  ]
  const design: DesignConfig = {
    garmentType: 'SHERWANI',
    fabric: { kind: 'SHOP', fabricId: 'f1' },
    options: {
      collar: 'SHAWL',
      length: 'CALF',
      closure: 'CONCEALED',
      embroidery_level: 'HEAVY',
      embroidery_colour: 'GOLD',
      embroidery_placement: ['COLLAR', 'BORDER'],
      bottom: 'CHURIDAR',
    },
    addOns: ['SAFA_MAROON'],
  }

  it('turns the studio choices into what to draw', () => {
    const spec = specFromDesign(design, { fabric: { colourHex: '#0F6B4F', texture: 'VELVET' }, values })
    expect(spec).toMatchObject({
      garmentType: 'SHERWANI',
      fabricHex: '#0F6B4F',
      texture: 'VELVET',
      collar: 'SHAWL',
      length: 'CALF',
      closure: 'CONCEALED',
      bottom: 'CHURIDAR',
      addOns: ['SAFA'],
      embroidery: { level: 'HEAVY', placements: ['COLLAR', 'BORDER'] },
    })
  })

  it('falls back to the garment defaults for choices not made', () => {
    const spec = specFromDesign({ ...design, options: {} }, { fabric: null, values })
    expect(spec.collar).toBe(defaultSpec('SHERWANI').collar)
    expect(spec.embroidery.level).toBe('NONE')
    expect(spec.texture).toBe('PLAIN')
  })
})
