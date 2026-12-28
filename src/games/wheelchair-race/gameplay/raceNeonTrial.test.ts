import { describe, expect, it } from 'vitest'
import { trackLength } from '../track/grandPrix'
import {
  NEON_TRIAL_BOOST_MS, NEON_TRIAL_CHEVRON, NEON_TRIAL_END, NEON_TRIAL_START,
  inNeonTrial, neonTrialEdgeDistance, trialCorners, trialRocks, trialSteer, wrapS,
} from './raceNeonTrial'

describe('neon trial stretch', () => {
  it('is one stretch of the Bình Minh Grand Prix lap with a straight and corners', () => {
    const lap = trackLength()
    expect(NEON_TRIAL_START).toBeGreaterThan(0)
    expect(NEON_TRIAL_END).toBeLessThan(lap)
    expect(NEON_TRIAL_START).toBeLessThan(NEON_TRIAL_END)
    expect(inNeonTrial(NEON_TRIAL_START, lap)).toBe(true)
    expect(inNeonTrial(NEON_TRIAL_END, lap)).toBe(true)
    expect(inNeonTrial(NEON_TRIAL_START - 0.5, lap)).toBe(false)
    expect(inNeonTrial(NEON_TRIAL_END + 0.5, lap)).toBe(false)
    // Negative totals (the grid sits before the seam) wrap cleanly.
    expect(wrapS(-10, lap)).toBeCloseTo(lap - 10, 6)
    expect(inNeonTrial(-10, lap)).toBe(false)
    expect(neonTrialEdgeDistance(NEON_TRIAL_START, lap)).toBe(0)
    expect(neonTrialEdgeDistance(NEON_TRIAL_END, lap)).toBe(0)
    expect(neonTrialEdgeDistance((NEON_TRIAL_START + NEON_TRIAL_END) / 2, lap))
      .toBeCloseTo((NEON_TRIAL_END - NEON_TRIAL_START) / 2, 6)
    // Both ends before the waterline dive: the trial stays on the night sky track.
    expect(NEON_TRIAL_END).toBeLessThan(500)
    expect(NEON_TRIAL_BOOST_MS).toBeGreaterThan(0)
  })

  it('covers at least two real corners and the rocks to read during boost', () => {
    const corners = trialCorners()
    expect(corners.length).toBeGreaterThanOrEqual(2)
    for (const corner of corners) {
      expect(Math.abs(corner.dir)).toBe(1)
      expect(corner.bend).toBeGreaterThanOrEqual(0.14)
      expect(corner.s).toBeGreaterThan(NEON_TRIAL_START)
      expect(corner.s).toBeLessThan(NEON_TRIAL_END)
    }
    // The climb corners alternate right and left, so chevrons must mirror both ways.
    expect(corners.some((c) => c.dir > 0)).toBe(true)
    expect(corners.some((c) => c.dir < 0)).toBe(true)
    const rocks = trialRocks()
    expect(rocks.length).toBeGreaterThanOrEqual(2)
    for (const rock of rocks) {
      expect(inNeonTrial(rock.s, trackLength())).toBe(true)
    }
  })
})

describe('trial autopilot', () => {
  it('steers back toward the centre line and never reaches the carve threshold', () => {
    expect(trialSteer(0)).toBe(0)
    expect(trialSteer(0.4)).toBeLessThan(0)
    expect(trialSteer(-0.4)).toBeGreaterThan(0)
    for (const lat of [-3, -1.2, -0.3, 0.3, 1.2, 3]) {
      expect(Math.abs(trialSteer(lat))).toBeLessThanOrEqual(0.6)
    }
    expect(Math.abs(trialSteer(2))).toBeCloseTo(0.6, 6)
  })
})

describe('chevron arrows', () => {
  it('points toward positive lateral (+lat, screen left): tip forward, arms symmetric front to back', () => {
    const rows = new Map<number, number[]>()
    for (const [lat, along] of NEON_TRIAL_CHEVRON) {
      const key = Math.abs(along)
      rows.set(key, [...(rows.get(key) ?? []), lat])
    }
    const centre = rows.get(0.02)
    const arm = rows.get(0.17)
    const back = rows.get(0.32)
    expect(centre && Math.max(...centre)).toBeGreaterThan(arm ? Math.max(...arm) : 0)
    expect(arm && Math.max(...arm)).toBeGreaterThan(back ? Math.max(...back) : 0)
    expect(NEON_TRIAL_CHEVRON.length).toBe(6)
  })
})
