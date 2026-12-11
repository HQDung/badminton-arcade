import { describe, expect, it } from 'vitest'
import { cityLand, citySolids } from './walkmap'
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

  it('registers GP pillars and gantry posts as solids', () => {
    const length = trackLength(grandPrixPath)
    let pillar: { x: number; z: number } | undefined
    for (let s = 0; s < length; s += 6) {
      const point = pointAt(s, grandPrixPath)
      if (point.y > 0.4) { pillar = point; break }
    }
    expect(pillar).toBeDefined()
    const covered = (x: number, z: number) =>
      citySolids.some((r) => x >= r.x0 && x <= r.x1 && z >= r.z0 && z <= r.z1)
    expect(covered(pillar!.x, pillar!.z)).toBe(true)
    const start = pointAt(0, grandPrixPath)
    expect(covered(start.x + 2.1, start.z)).toBe(true)
  })
})
