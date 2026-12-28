import { describe, expect, it } from 'vitest'
import { readGrip } from './grip'

describe('grip preferences', () => {
  it('defaults to the original grip and restores an equipped legacy grip', () => {
    expect(readGrip(null, null)).toBe('original')
    expect(readGrip(null, '{invalid')).toBe('original')
    for (const status of ['available', 'active', 'ready']) {
      expect(readGrip(null, JSON.stringify({ status }))).toBe('original')
    }
    expect(readGrip(null, '{"status":"equipped","corners":["left","right"]}')).toBe('lilac')
  })

  it('restores either saved selection, overriding legacy data', () => {
    expect(readGrip('lilac', null)).toBe('lilac')
    expect(readGrip('original', '{"status":"equipped"}')).toBe('original')
  })
})
