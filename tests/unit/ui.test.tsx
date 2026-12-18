import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { Input } from '@/components/ui/Input'
import { RadioCards } from '@/components/ui/RadioCards'
import { Stepper } from '@/components/ui/Stepper'
import { formatPrice } from '@/lib/money'
import { JsonLd } from '@/components/shop/JsonLd'

describe('Stepper', () => {
  it('marks the current step for screen readers and the earlier ones as done', () => {
    const html = renderToStaticMarkup(<Stepper steps={['Fabric', 'Collar', 'Length']} current={1} />)
    const spoken = html.replace(/<[^>]+>/g, '')
    expect(html).toMatch(/<li[^>]*aria-current="step"[^>]*>.*Collar/)
    expect(spoken).toContain('Fabric (done)')
    expect(spoken).not.toContain('Length (done)')
  })
})

describe('Input', () => {
  it('links its error to the field and marks the field invalid', () => {
    const html = renderToStaticMarkup(<Input label="Chest" name="chest" error="Too large" />)
    expect(html).toMatch(/<label[^>]*for="chest"/)
    expect(html).toMatch(/aria-invalid="true"/)
    expect(html).toMatch(/aria-describedby="chest-error"/)
    expect(html).toMatch(/id="chest-error"[^>]*>Too large/)
  })

  it('stays valid without an error', () => {
    const html = renderToStaticMarkup(<Input label="Chest" name="chest" />)
    expect(html).not.toMatch(/\saria-invalid="/)
    expect(html).not.toMatch(/\saria-describedby="/)
  })
})

describe('RadioCards', () => {
  it('renders a labelled radio group with the default value checked', () => {
    const html = renderToStaticMarkup(
      <RadioCards
        legend="Collar"
        name="collar"
        defaultValue="BAND"
        options={[
          { value: 'BAND', label: 'Band collar' },
          { value: 'SHAWL', label: 'Shawl lapel', hint: '+₹500' },
        ]}
      />,
    )
    expect(html).toContain('<legend')
    expect(html.match(/type="radio"/g)).toHaveLength(2)
    expect(html).toMatch(/value="BAND"[^>]*checked=""|checked=""[^>]*value="BAND"/)
    expect(html).not.toMatch(/value="SHAWL"[^>]*checked=""|checked=""[^>]*value="SHAWL"/)
  })
})

describe('JsonLd', () => {
  it('cannot be broken out of by text inside the data', () => {
    const html = renderToStaticMarkup(
      <JsonLd data={{ '@type': 'Product', name: 'Sherwani</script><script>alert(1)</script>' }} />,
    )
    expect(html).not.toContain('</script><script>')
    const json = html.replace(/^<script[^>]*>/, '').replace(/<\/script>$/, '')
    expect(JSON.parse(json).name).toBe('Sherwani</script><script>alert(1)</script>')
  })
})

describe('formatPrice', () => {
  it('shows ₹ alone when the visitor uses rupees', () => {
    expect(formatPrice(2857500, 'INR', { USD: 0.0118 })).toEqual({ inr: '₹28,575', approx: null })
  })

  it('adds a rough foreign price for visitors who chose another currency', () => {
    expect(formatPrice(2857500, 'USD', { USD: 0.0118 })).toEqual({ inr: '₹28,575', approx: '≈ $337' })
  })

  it('falls back to rupees for an unknown currency', () => {
    expect(formatPrice(2857500, 'XYZ', { USD: 0.0118 })).toEqual({ inr: '₹28,575', approx: null })
  })
})
