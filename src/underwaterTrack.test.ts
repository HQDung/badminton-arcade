import { describe, expect, it } from 'vitest'
import { SEA_Y, arenaSurfaceAt, beachRampY, grandPrixPath, pointAt, trackLength, validateTrackPath, type TrackPoint, type TrackTerrain } from './games/wheelchair-race/track/grandPrix'
import { trackGroundHeight, trackTerrain } from './walkmap'

// Mirror of the backdrop elevation maths in mountainRange.ts / walkway.ts
// (same mirror as grandPrixLand.test.ts): only surface above the flat
// base skirt counts as solid ground for the validator.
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
function mountainSurfaceAt(x: number, z: number): number {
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

const terrain: TrackTerrain = {
  ...trackTerrain,
  groundHeight: (x, z) => {
    const base = trackGroundHeight(x, z)
    // Arena samples ride on the stadium floor/foundation; backdrop
    // cells under the plates there are buried.
    if (arenaSurfaceAt(x, z) > -Infinity) return base
    const surf = mountainSurfaceAt(x, z)
    return surf > -1.35 ? Math.max(base, surf) : base
  },
}

const badRoute: TrackPoint[] = [
  { x: 10, z: 60, y: -5 },
  { x: -20, z: 56, y: -5 },
  { x: -45, z: 56, y: -1 },
  { x: -60, z: 56, y: 2 },
]

describe('underwater shoreline route', () => {
  it('validator reports 0 errors for the shipped loop', () => {
    const errors = validateTrackPath(grandPrixPath, terrain)
    expect(errors.slice(0, 20).map((e) => e.message), `total ${errors.length} errors`).toEqual([])
  })

  it('uses the default sample step for non-positive or non-finite options', () => {
    const expected = validateTrackPath(badRoute, terrain)
    expect(expected.length).toBeGreaterThan(0)
    for (const step of [0, -1, NaN, Infinity]) {
      expect(validateTrackPath(badRoute, terrain, SEA_Y, { step })).toEqual(expected)
    }
  })

  it('crosses the waterline twice, each time in water within 3m of land', () => {
    const length = trackLength()
    const crossings: { x: number; z: number }[] = []
    let prev = pointAt(0)
    for (let s = 0.25; s < length; s += 0.25) {
      const p = pointAt(s)
      if ((prev.y - SEA_Y) * (p.y - SEA_Y) < 0) {
        const t = (SEA_Y - prev.y) / (p.y - prev.y)
        crossings.push({ x: prev.x + (p.x - prev.x) * t, z: prev.z + (p.z - prev.z) * t })
      }
      prev = p
    }
    expect(crossings).toHaveLength(2)
    for (const c of crossings) {
      expect(trackTerrain.isWaterColumn(c.x, c.z), `crossing at ${c.x},${c.z}`).toBe(true)
      expect(trackTerrain.distanceToLand(c.x, c.z), `crossing at ${c.x},${c.z}`).toBeLessThanOrEqual(3)
    }
  })

  it('climbs the beach ramp at a shore grade and never dips below sea under land', () => {
    const length = trackLength()
    let rampSamples = 0
    for (let s = 0; s < length; s += 0.5) {
      const p = pointAt(s)
      if (p.y < SEA_Y) {
        expect(trackTerrain.isWaterColumn(p.x, p.z), `underwater sample at s=${s.toFixed(0)}`).toBe(true)
        rampSamples++
      }
    }
    expect(rampSamples).toBeGreaterThan(80)
    // Ramp geometry: toe at the seabed, head at the quay top, ~23 degrees.
    expect(beachRampY(-19)).toBeCloseTo(-7.175, 2)
    expect(beachRampY(-36.4)).toBeCloseTo(0, 2)
    const grade = (Math.atan2(0 - -7.175, 17.4) * 180) / Math.PI
    expect(grade).toBeLessThan(30)
  })

  it('validator flags a route that tunnels through the shore and crosses far from land', () => {
    const errors = validateTrackPath(badRoute, terrain)
    expect(errors.some((e) => e.kind === 'underwater-land')).toBe(true)
    expect(errors.some((e) => e.kind === 'surface-crossing')).toBe(true)
  })

  it('validator flags a vertical climb from the seabed', () => {
    const steep: TrackPoint[] = [
      { x: -20, z: 56, y: -6 },
      { x: -34, z: 56, y: -5.5 },
      { x: -35, z: 56, y: 1 },
      { x: -50, z: 56, y: 1 },
    ]
    const errors = validateTrackPath(steep, terrain)
    expect(errors.some((e) => e.kind === 'grade' || e.kind === 'solid' || e.kind === 'clearance')).toBe(true)
  })
})
