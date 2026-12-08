import { describe, expect, it } from 'vitest'
import { blockPattern, blockPatterns, patternIndex } from './blockStyle'

describe('blockPattern', () => {
  it('maps the walkway palette onto sensible patterns', () => {
    expect(blockPattern('#375c32')).toBe('leaves')
    expect(blockPattern('#6b4531')).toBe('planks')
    expect(blockPattern('#f6d8a3')).toBe('sand')
    expect(blockPattern('#dadad4')).toBe('stone')
    expect(blockPattern('#2c4555')).toBe('stone')
    expect(blockPattern('#e0584d')).toBe('plain')
  })

  it('keeps every pattern index stable and in range', () => {
    expect(blockPatterns).toEqual(['plain', 'stone', 'planks', 'log', 'leaves', 'grass', 'sand', 'brick'])
    for (const [i, p] of blockPatterns.entries()) {
      expect(patternIndex(p)).toBe(i)
      expect(i).toBeGreaterThanOrEqual(0)
      expect(i).toBeLessThan(8)
    }
  })
})
