import { describe, expect, it } from 'vitest'
import { computeKiteSegment } from '../gameplay/raceKite'
import { lanternRows, tailwindStrips, trickZones } from '../gameplay/raceRules'
import { pointAt, rockObstacles, trackCuts, trackLength } from './grandPrix'
import { trackCorners } from './raceNeonTrack'
import { RACE_TRACK_IDS, skySerpentPath, skySerpentRollAt, trackPathFor, trackRollFor } from './tracks'

describe('Sky Serpent (track #2) geometry and rules', () => {
  const len = trackLength(skySerpentPath)

  it('registers both tracks and returns distinct paths and roll functions', () => {
    expect(RACE_TRACK_IDS).toEqual(['city', 'skySerpent'])
    expect(trackPathFor('skySerpent')).toBe(skySerpentPath)
    expect(trackPathFor('city')).not.toBe(skySerpentPath)
    expect(trackRollFor('skySerpent')).toBe(skySerpentRollAt)
  })

  it('stays elevated cleanly above all city buildings and trees with a long loop', () => {
    expect(len).toBeGreaterThan(650)
    let maxY = -Infinity
    let minY = Infinity
    for (let s = 0; s <= len; s += 2) {
      const p = pointAt(s, skySerpentPath)
      expect(Number.isFinite(p.x)).toBe(true)
      expect(Number.isFinite(p.y)).toBe(true)
      expect(Number.isFinite(p.z)).toBe(true)
      minY = Math.min(minY, p.y)
      maxY = Math.max(maxY, p.y)
    }
    expect(minY).toBeGreaterThanOrEqual(24)
    expect(maxY).toBeGreaterThanOrEqual(55)
  })

  it('provides plenty of driftable corners, boost strips, trick crests, and lanterns', () => {
    const corners = trackCorners(len, 2, 0.14, 0.28, skySerpentPath)
    expect(corners.length).toBeGreaterThanOrEqual(7)
    expect(tailwindStrips(skySerpentPath).length).toBeGreaterThanOrEqual(5)
    expect(trickZones(skySerpentPath).length).toBeGreaterThanOrEqual(5)
    expect(lanternRows(skySerpentPath).length).toBeGreaterThanOrEqual(5)
  })

  it('supports kite glide gap, rock-free glide corridor, dynamic banking, and slab cuts', () => {
    const kite = computeKiteSegment(skySerpentPath)
    expect(kite.gapEndS).toBeGreaterThan(kite.gapStartS + 50)
    const rocks = rockObstacles(skySerpentPath)
    for (const r of rocks) {
      expect(r.s < kite.gapStartS - 35 || r.s > kite.gapEndS + 10).toBe(true)
    }
    const cuts = trackCuts(len, skySerpentPath, skySerpentRollAt)
    expect(cuts[0]).toBe(0)
    expect(cuts[cuts.length - 1]).toBeCloseTo(len, 4)

    let hasBank = false
    for (let s = 0; s < len; s += 5) {
      const r = skySerpentRollAt(s)
      expect(Number.isFinite(r)).toBe(true)
      if (Math.abs(r) > 0.15) hasBank = true
    }
    expect(hasBank).toBe(true)
  })

  it('never crosses through itself in 3D (keeps >= 8 m clearance between non-adjacent segments)', () => {
    const samples = []
    for (let s = 0; s < len; s += 4) samples.push({ s, p: pointAt(s, skySerpentPath) })
    let minClear = Infinity
    for (let i = 0; i < samples.length; i++) {
      for (let j = i + 1; j < samples.length; j++) {
        const ds = Math.min(samples[j].s - samples[i].s, len - (samples[j].s - samples[i].s))
        if (ds < 28) continue
        const a = samples[i].p
        const b = samples[j].p
        const d = Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z)
        if (d < minClear) minClear = d
      }
    }
    expect(minClear).toBeGreaterThanOrEqual(8)
  })
})
