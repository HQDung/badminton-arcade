import { describe, expect, it } from 'vitest'
import { cityBuildingFootprints, cityBuildings, cityGardenHedges, cityLand, cityProps, citySolids, foodStalls, houseSolids, marketStalls, type Rect } from './walkmap'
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

  const rectDist = (x: number, z: number, r: Rect) => {
    const dx = Math.max(r.x0 - x, 0, x - r.x1)
    const dz = Math.max(r.z0 - z, 0, z - r.z1)
    return Math.hypot(dx, dz)
  }

  it('keeps the whole ribbon clear of buildings and houses', () => {
    // cityBuildingFootprints is [nursing home, ...cityBuildings]; the nursing
    // roof tops out near 15.7 m, the others use their modelled heights.
    const heights = [15.7, ...cityBuildings.map((b) => b.height)]
    const length = trackLength(grandPrixPath)
    for (let s = 0; s < length; s += 1) {
      const p = pointAt(s, grandPrixPath)
      cityBuildingFootprints.forEach((r, i) => {
        const d = rectDist(p.x, p.z, r)
        expect(d >= 2.2 || p.y >= heights[i] + 2.5, `building ${i} at s=${s.toFixed(0)} d=${d.toFixed(2)} y=${p.y.toFixed(1)}`).toBe(true)
      })
      for (const r of houseSolids) {
        expect(rectDist(p.x, p.z, r), `house at s=${s.toFixed(0)}`).toBeGreaterThanOrEqual(3)
      }
    }
  })

  it('keeps the low deck clear of trees and passes over the garden hedges', () => {
    const length = trackLength(grandPrixPath)
    for (let s = 0; s < length; s += 1) {
      const p = pointAt(s, grandPrixPath)
      if (p.y < 6) {
        for (const t of cityProps.trees) {
          expect(Math.hypot(p.x - t.x, p.z - t.z), `tree at s=${s.toFixed(0)}`).toBeGreaterThanOrEqual(2)
        }
      }
      // Where the ribbon threads a garden gate it is within 1.6 m of a hedge
      // rect; there the pitched deck must already be above the hedge top.
      const hedge = Math.min(...cityGardenHedges.map((r) => rectDist(p.x, p.z, r)))
      if (hedge < 1.6) expect(p.y, `hedge gate at s=${s.toFixed(0)}`).toBeGreaterThanOrEqual(0.85)
    }
  })

  it('plants no pillar inside a building, house, hedge, stall or the stage', () => {
    const stage = { x0: -94.4, x1: -85.6, z0: 57.8, z1: 62.5 }
    const obstacles: Rect[] = [...cityBuildingFootprints, ...houseSolids, ...cityGardenHedges, ...marketStalls, ...foodStalls, stage]
    const inside = (x: number, z: number, r: Rect, pad = 0.3) => x >= r.x0 - pad && x <= r.x1 + pad && z >= r.z0 - pad && z <= r.z1 + pad
    const length = trackLength(grandPrixPath)
    for (let s = 0; s < length; s += 6) {
      const p = pointAt(s, grandPrixPath)
      if (p.y <= 0.4) continue
      for (const r of obstacles) {
        expect(inside(p.x, p.z, r), `pillar at s=${s} (${p.x.toFixed(1)},${p.z.toFixed(1)})`).toBe(false)
      }
    }
  })
})
