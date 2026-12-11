import { describe, expect, it } from 'vitest'
import { cityBuildingFootprints, cityBuildings, cityGardenHedges, cityLand, cityProps, citySolids, cityStreet, houseSolids, type Rect } from './walkmap'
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

  it('plants no support post on the racing line or in any walkway', () => {
    // The ribbon floats on its girders: no solid may be centred on the
    // track centreline (the old centreline pillars were), and the only GP
    // solids are the two start-gantry posts. Street furniture that happens
    // to stand under the high ribbon keeps its own solids, off-centreline.
    const length = trackLength(grandPrixPath)
    for (let s = 0; s < length; s += 6) {
      const p = pointAt(s, grandPrixPath)
      for (const r of citySolids) {
        const cx = (r.x0 + r.x1) / 2
        const cz = (r.z0 + r.z1) / 2
        expect(Math.hypot(cx - p.x, cz - p.z), `solid centred on line at s=${s.toFixed(0)}`).toBeGreaterThan(0.35)
      }
    }
    const start = pointAt(0, grandPrixPath)
    const covered = (x: number, z: number) =>
      citySolids.some((r) => x >= r.x0 && x <= r.x1 && z >= r.z0 && z <= r.z1)
    expect(covered(start.x + Math.cos(start.yaw) * 2.1, start.z - Math.sin(start.yaw) * 2.1)).toBe(true)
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
      // Where the ribbon threads a garden gate its edge (1.5 m half-width)
      // is within reach of a hedge rect; there the pitched deck must
      // already be above the hedge top.
      const hedge = Math.min(...cityGardenHedges.map((r) => rectDist(p.x, p.z, r)))
      if (hedge < 1.5) expect(p.y, `hedge gate at s=${s.toFixed(0)}`).toBeGreaterThanOrEqual(0.85)
    }
  })

  it('keeps the whole ribbon above the mountain backdrop slopes', () => {
    // Mirror of the elevation maths in mountainRange.ts for the walkway
    // backdrop landforms (walkway.ts): crests, coast skirt, taper and the
    // quantised terrace steps. The court backdrop sits far south of the
    // loop and never comes near a sample.
    const landforms = [
      { x: -53, z: -98, width: 85, depth: 53, height: 46, turn: -0.12, haze: 0.58 },
      { x: 42, z: -105, width: 94, depth: 55, height: 45, turn: 0.24, haze: 0.64 },
      { x: -43, z: -67, width: 68, depth: 42, height: 34, turn: 0.24, haze: 0 },
      { x: 47, z: -71, width: 74, depth: 45, height: 36, turn: -0.42, haze: 0 },
      { x: -103, z: 39, width: 82, depth: 62, height: 39, turn: 0.75, haze: 0.6 },
      { x: 104, z: 54, width: 83, depth: 59, height: 39, turn: -0.6, haze: 0.55 },
      { x: -65, z: 67, width: 73, depth: 58, height: 35, turn: -1.08, haze: 0 },
      { x: 67, z: 76, width: 78, depth: 59, height: 38, turn: 0.85, haze: 0 },
      { x: -6, z: 121, width: 103, depth: 62, height: 48, turn: -0.35, haze: 0.62 },
      { x: 5, z: 96, width: 63, depth: 36, height: 29, turn: 0.19, haze: 0.19 },
    ] as const
    const crests = [
      [-0.5, 0.19, 0.42, 0.54, 0.74], [-0.13, 0.02, 0.5, 0.61, 1],
      [0.31, -0.3, 0.37, 0.49, 0.86], [0.64, -0.18, 0.3, 0.53, 0.55],
      [0.23, 0.37, 0.34, 0.53, 0.54], [-0.35, -0.49, 0.33, 0.46, 0.49],
    ] as const
    const surfaceAt = (x: number, z: number) => {
      let best = -Infinity
      landforms.forEach((lf, seed) => {
        const u = (x - lf.x) / (lf.width / 2)
        const v = (z - lf.z) / (lf.depth / 2)
        if (Math.abs(u) >= 1 || Math.abs(v) >= 1) return
        const cos = Math.cos(lf.turn)
        const sin = Math.sin(lf.turn)
        const a = u * cos - v * sin
        const b = u * sin + v * cos
        const phase = seed * 2.41
        const fold = Math.sin(a * 9 + b * 5 + phase) * 0.09 + Math.sin(b * 15 - a * 4) * 0.035
        const coast = Math.hypot(a * 0.82, b * 1.06) + Math.sin(a * 11 - b * 8 + phase) * 0.045
        const skirt = Math.max(0, 1 - coast * 1.18)
        let rock = 0
        for (const [cx, cz, spread, run, peak] of crests) {
          const dx = a - cx
          const dz = b - cz + dx * 0.42 + fold
          rock = Math.max(rock, peak * Math.pow(Math.max(0, 1 - Math.hypot(dx / spread, dz / run)), 0.92))
        }
        const detail = Math.sin(a * 24 + b * 18) * Math.cos(b * 13 + phase) * 0.035
        const taper = Math.max(0, Math.min(1, (1 - Math.max(Math.abs(u), Math.abs(v))) * 9))
        const rise = lf.haze > 0.45 ? 1.6 : 1.05
        const elevation = Math.round((lf.height * Math.max(0, 0.25 * skirt + rock * 0.84 + detail * skirt) * taper) / rise) * rise
        best = Math.max(best, -1.4 - seed * 0.014 + elevation)
      })
      return best
    }
    const length = trackLength(grandPrixPath)
    for (let s = 0; s < length; s += 2) {
      const p = pointAt(s, grandPrixPath)
      const surf = surfaceAt(p.x, p.z)
      // Girder underside rides about 0.9 m below deck centre height.
      if (surf > -Infinity) expect(p.y - 0.9, `mountain at s=${s.toFixed(0)} surf=${surf.toFixed(1)}`).toBeGreaterThanOrEqual(surf)
    }
  })

  it('keeps the deck above the walking camera over the shop street', () => {
    // Early in the lap the ribbon crosses the main shop street, the busiest
    // walking route; east of the square-gate throat (x >= -50) it must
    // already ride above head-and-camera height so it does not cut through
    // the view of someone walking underneath.
    const length = trackLength(grandPrixPath)
    for (let s = 0; s < length; s += 1) {
      const p = pointAt(s, grandPrixPath)
      if (p.x >= -50 && p.x <= cityStreet.x1 && p.z >= cityStreet.z0 && p.z <= cityStreet.z1) {
        expect(p.y, `deck over street at s=${s.toFixed(0)}`).toBeGreaterThanOrEqual(4.4)
      }
    }
  })
})
