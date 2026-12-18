import { describe, expect, it } from 'vitest'
import { fuzzyScore } from '@/lib/domain/fuzzy'

// Round 1 has only the search scorer; colour, design-from-words and stylist rules come in round 2.
describe('fuzzyScore', () => {
  it('forgives a typo in a long word', () => {
    expect(fuzzyScore('sherwaani', 'Ivory Sherwani')).toBeGreaterThan(0.8)
  })

  it('scores an exact word as a full match, ignoring case', () => {
    expect(fuzzyScore('EMERALD', 'Emerald Zardosi Sherwani')).toBe(1)
    expect(fuzzyScore('ivory sherwani', 'Ivory Raw Silk Sherwani')).toBe(1)
  })

  it('matches the start of a word as the customer types', () => {
    expect(fuzzyScore('sher', 'Ivory Sherwani')).toBe(0.9)
  })

  it('finds nothing for unrelated words', () => {
    expect(fuzzyScore('kurta', 'Velvet Bandhgala')).toBe(0)
    expect(fuzzyScore('xyz', 'Ivory Sherwani')).toBe(0)
  })

  it('needs an exact or prefix match for words under 4 letters', () => {
    // "rad" is one letter off "raw", but too short to forgive
    expect(fuzzyScore('rad', 'Raw Silk Kurta')).toBe(0)
  })

  it('forgives one wrong letter from 4 letters up', () => {
    // "slik" → "silk" is two edits (a swap), "silj" → "silk" is one
    expect(fuzzyScore('silj', 'Raw Silk Kurta')).toBe(0.75)
  })

  it('averages over every word in the query', () => {
    // "velvet" matches, "lehenga" does not
    expect(fuzzyScore('velvet lehenga', 'Maroon Velvet Bandhgala')).toBe(0.5)
  })

  it('scores an empty query as no match', () => {
    expect(fuzzyScore('   ', 'Ivory Sherwani')).toBe(0)
  })
})
