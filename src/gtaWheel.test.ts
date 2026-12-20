import { describe, expect, it } from 'vitest'
import { WHEEL_SLICES, wheelSliceGeometry } from './gtaWheel'

describe('gtaWheel geometry', () => {
  it('defines six unique slices starting at quickPlay', () => {
    expect(WHEEL_SLICES).toEqual(['quickPlay', 'race', 'fishing', 'map', 'studio', 'stamps'])
    expect(new Set(WHEEL_SLICES).size).toBe(6)
  })

  it('places slice 0 centered at 12 o’clock and tiles 360 degrees clockwise', () => {
    const first = wheelSliceGeometry(0, 6, 112, 58, 120, 120)
    expect(first.startDeg).toBeCloseTo(-120)
    expect(first.endDeg).toBeCloseTo(-60)
    expect(first.labelX).toBeCloseTo(120)
    expect(first.labelY).toBeLessThan(120)
    expect(first.path.startsWith('M')).toBe(true)
    expect(first.path.endsWith('Z')).toBe(true)

    const last = wheelSliceGeometry(5, 6, 112, 58, 120, 120)
    expect(last.endDeg - first.startDeg).toBeCloseTo(360)
  })
})
