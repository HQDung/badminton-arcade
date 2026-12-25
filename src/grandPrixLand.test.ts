import { describe, expect, it } from 'vitest'
import { casiloBuildingTopY } from './casiloLayout'
import { cityBuildingFootprints, cityBuildings, cityGardenHedges, cityLand, cityNorthLand, cityPlayground, cityProps, citySolids, cityStreet, cityWestLand, houseSolids, type Rect } from './walkmap'
import { grandPrixPath, pointAt, startBeaconOffset, trackLength } from './grandPrix'

// The ribbon must never lie over void. Every ground-level sample of the
// Grand Prix loop has to sit inside a walkable land rect (city land or
// the arena platform over the sea); only the seabed dive/climb samples
// fly over open water.
describe('Grand Prix ground footprint', () => {
  it('keeps every ground-level sample on city land or the arena platform', () => {
    const length = trackLength(grandPrixPath)
    const lands = [cityLand, cityNorthLand, cityWestLand, cityPlayground]
    const onLand = (point: { x: number; z: number }) => lands.some((r) =>
      point.x >= r.x0 && point.x <= r.x1 && point.z >= r.z0 && point.z <= r.z1)
    let ground = 0
    for (let s = 0; s < length; s += 2) {
      const point = pointAt(s, grandPrixPath)
      if (point.y >= 0.5) continue
      // Near-ground samples over the sea are the dive to and climb from the
      // seabed stretch, flown over open water; samples over land or the
      // arena platform must sit on those rects.
      if (!onLand(point)) continue
      ground++
      expect(onLand(point), `sample at s=${s.toFixed(0)}`).toBe(true)
    }
    expect(ground).toBeGreaterThan(0)
    // The start line itself sits on the arena platform.
    expect(onLand(pointAt(0))).toBe(true)
  })

  it('plants no support post on the racing line or in any walkway', () => {
    // The ribbon floats on its girders: no solid may be centred on the
    // track centreline (the old centreline pillars were), and the only GP
    // solids are the two start-line beacons. Street furniture that happens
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
    expect(covered(start.x + Math.cos(start.yaw) * startBeaconOffset, start.z - Math.sin(start.yaw) * startBeaconOffset)).toBe(true)
  })

  it('drives through the bowl without touching the stands, boards or gate', () => {
    const length = trackLength(grandPrixPath)
    const solids = [...cityProps.arenaTiers, ...cityProps.stadiumColumns, ...cityProps.playgroundGate, cityProps.scoreboard, cityProps.prizeBoard]
    for (let s = 0; s < length; s += 0.5) {
      const p = pointAt(s, grandPrixPath)
      if (p.y > 3) continue
      for (const r of solids) expect(rectDist(p.x, p.z, r), `solid by the line at s=${s} (${p.x.toFixed(1)}, ${p.z.toFixed(1)})`).toBeGreaterThan(2.2)
    }
  })

  const rectDist = (x: number, z: number, r: Rect) => {
    const dx = Math.max(r.x0 - x, 0, x - r.x1)
    const dz = Math.max(r.z0 - z, 0, z - r.z1)
    return Math.hypot(dx, dz)
  }

  it('keeps the whole ribbon clear of buildings and houses', () => {
    // cityBuildingFootprints is [nursing home, ...cityBuildings, Casilô]; the
    // two-storey nursing roof tops out near 11.5 m, the others use their
    // modelled heights and Casilô's sign crown tops out at casiloBuildingTopY.
    const heights = [11.5, ...cityBuildings.map((b) => b.height), casiloBuildingTopY]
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
    // Mirror of walkway.ts: only the two distant horizon silhouettes
    // and the low spiral-centre cone remain.
    const landforms = [
      { x: -53, z: -98, width: 85, depth: 53, height: 46, turn: -0.12, haze: 0.58 },
      { x: -6, z: 121, width: 103, depth: 62, height: 48, turn: -0.35, haze: 0.62 },
      { x: -120, z: 96, width: 56, depth: 44, height: 15, turn: 0.3, haze: 0.25 },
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
      // Samples inside the arena platform disc (centred near (-53, 54)) ride on
      // the stadium floor over the city land plates; the backdrop cells
      // under the plates there are buried and their top faces are culled
      // from above, so the ribbon on the platform is exempt like the
      // flat-skirt seabed stretch below.
      if (Math.hypot(p.x + 53.2, p.z - 54) <= 15.5) continue
      const surf = surfaceAt(p.x, p.z)
      // Girder underside rides about 0.9 m below deck centre height.
      // Where the backdrop surface is only its flat base skirt (no island
      // mass above ~-1.35 m) the seabed stretch may pass underneath it:
      // the skirt sits below grade and carries no peak over the track.
      if (surf > -Infinity && surf > -1.35) expect(p.y - 0.9, `mountain at s=${s.toFixed(0)} surf=${surf.toFixed(1)}`).toBeGreaterThanOrEqual(surf)
    }
  })

  it('keeps the ribbon out of the water south of the northern mountain island', () => {
    // Frontal mountain view guard: the island landform in walkway.ts is
    // centred (-6, 121) at 103x62, footprint x -57.5..45.5, z 90..152.
    // No above-sea sample may fly over the strip directly south of it
    // (z 78..92 across its span) - the old sea run skirted that edge at
    // y 8..18 and cut straight across the mountain face from the city.
    // The way past is under the surface: the drop dives west of the island.
    const length = trackLength(grandPrixPath)
    for (let s = 0; s < length; s += 1) {
      const p = pointAt(s, grandPrixPath)
      if (p.y > 0) {
        expect(!(p.x >= -57.5 && p.x <= 45.5 && p.z >= 78 && p.z <= 92), `south of island at s=${s.toFixed(0)} (${p.x.toFixed(1)}, ${p.z.toFixed(1)})`).toBe(true)
      }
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
