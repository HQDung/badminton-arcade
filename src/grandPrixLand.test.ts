import { describe, expect, it } from 'vitest'
import { cityLand } from './walkmap'
import { grandPrixPath, pointAt, trackLength } from './grandPrix'

// The ribbon must never lie over void or sea. Every ground-level sample of the
// Grand Prix loop has to sit inside the walkable city land rect.
describe('Grand Prix ground footprint', () => {
  it('keeps every ground-level sample on city land', () => {
    const length = trackLength(grandPrixPath)
    let ground = 0
    for (let s = 0; s < length; s += 2) {
      const point = pointAt(s, grandPrixPath)
      if (point.y >= 0.5) continue
      ground++
      expect(point.x, `x at ${s.toFixed(0)}`).toBeGreaterThanOrEqual(cityLand.x0)
      expect(point.x, `x at ${s.toFixed(0)}`).toBeLessThanOrEqual(cityLand.x1)
      expect(point.z, `z at ${s.toFixed(0)}`).toBeGreaterThanOrEqual(cityLand.z0)
      expect(point.z, `z at ${s.toFixed(0)}`).toBeLessThanOrEqual(cityLand.z1)
    }
    expect(ground).toBeGreaterThan(0)
  })
})
