import { it } from 'vitest'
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


it('probe2', () => { void trackLength;  })

it('probe widths', () => {
  const pts = grandPrixPath
  for (const hw of [3.4, 3.6, 3.8, 3.9, 4.0, 4.2]) {
    const errs = validateTrackPath(pts, terrain, SEA_Y, { halfWidth: hw })
    const solid = errs.filter(e => e.kind === 'solid')
    // bucket by 10m of s
    const buckets: Record<string, number> = {}
    for (const e of solid) { const k = `${Math.floor(e.s / 10) * 10}`; buckets[k] = (buckets[k] ?? 0) + 1 }
    console.log('HW', hw, 'errors', errs.length, 'solid', solid.length, 'kinds', [...new Set(errs.map(e => e.kind))].join(','), JSON.stringify(buckets))
    if (solid.length && hw === 3.9) {
      const xs = solid.map(e => e.x), zs = solid.map(e => e.z)
      console.log('  extent x', Math.min(...xs).toFixed(1), Math.max(...xs).toFixed(1), 'z', Math.min(...zs).toFixed(1), Math.max(...zs).toFixed(1), 's', Math.min(...solid.map(e => e.s)).toFixed(1), Math.max(...solid.map(e => e.s)).toFixed(1))
    }
  }
})

it('where is the track', () => {
  const L = trackLength()
  for (let s = 0; s < L; s += 20) {
    const p = pointAt(s)
    console.log('S', s.toFixed(0).padStart(4), p.x.toFixed(1).padStart(7), p.z.toFixed(1).padStart(7), 'y=' + p.y.toFixed(2))
  }
})
