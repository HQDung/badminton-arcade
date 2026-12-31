import { describe, expect, it } from 'vitest'
import { computeKiteSegment } from './raceKite'
import { lanternRows, tailwindStrips, trickZones, wrappedDist } from './raceRules'
import { trackLength } from '../track/grandPrix'
import { trackPathFor } from '../track/tracks'
import { createRaceJump, raceJumpButton, raceJumpLift, raceJumpSpin, raceRampPositions, RACE_JUMP_TUNING, stepRaceJump } from './raceJump'

describe.each(['city', 'skySerpent'] as const)('jump on %s', track => {
  const points = trackPathFor(track), length = trackLength(points), kite = computeKiteSegment(points)
  const ramps = raceRampPositions(points, kite)
  const step = (jump: ReturnType<typeof createRaceJump>, a: number, b: number, dt = 0.05, invalid = false) => stepRaceJump(jump, a, b, 8, dt, length, ramps, kite, true, invalid)
  it('places ramps only on crests clear of the flight gap and splash', () => {
    expect(ramps.length).toBeGreaterThan(0)
    for (const lip of ramps) {
      expect(trickZones(points).some(z => z.label === 'crest' && z.s === lip)).toBe(true)
      expect(lip < kite.gapStartS - 18 || lip > kite.gapEndS + 18).toBe(true)
      expect(lanternRows(points).every(row => Math.abs(wrappedDist(lip, row.s, length)) > 12)).toBe(true)
      expect(tailwindStrips(points).every(strip => Math.abs(wrappedDist(lip, strip.s, length)) > 12)).toBe(true)
    }
  })
  it('requires a new press after takeoff, and rewards exactly once at landing', () => {
    const j = createRaceJump(), lip = ramps[0]
    expect(raceJumpButton(j, true)).toBe(false)
    step(j, lip - 1, lip + 0.1)
    expect(j.active).toBe(true)
    expect(raceJumpButton(j, true)).toBe(false)
    raceJumpButton(j, false)
    expect(raceJumpButton(j, true)).toBe(true)
    expect(raceJumpButton(j, true)).toBe(false)
    raceJumpButton(j, false)
    expect(raceJumpButton(j, true)).toBe(false)
    expect(raceJumpLift(j)).toBeGreaterThan(0)
    expect(raceJumpSpin(j)).toBe(0)
    expect(step(j, lip + 0.1, lip + 4, 0.66)).toBe(false)
    expect(raceJumpSpin(j)).toBeCloseTo(2 * Math.PI)
    expect(step(j, lip + 4, lip + 5, 0.25)).toBe(true)
    expect(step(j, lip + 5, lip + 6)).toBe(false)
    expect(j.consumed).toBe(true)
    expect(raceJumpButton(j, false)).toBe(false)
    expect(j.consumed).toBe(false)
    expect(raceJumpButton(j, true)).toBe(false)
  })
  it('accepts the input-window boundary but rejects the first moment beyond it', () => {
    const j = createRaceJump(), lip = ramps[0]
    step(j, lip - 1, lip + 0.1, RACE_JUMP_TUNING.inputWindowSec)
    expect(raceJumpButton(j, true)).toBe(true)
    raceJumpButton(j, false, true)
    step(j, lip - 1, lip + 0.1, RACE_JUMP_TUNING.inputWindowSec + 0.001)
    expect(raceJumpButton(j, true)).toBe(false)
  })
  it('rejects late, slow, reverse and cancelled attempts and waits for gap touchdown', () => {
    const j = createRaceJump(), lip = ramps[0]
    expect(stepRaceJump(j, lip - 1, lip + 1, 4.99, 0.05, length, ramps, kite, true, false)).toBe(false)
    expect(j.active).toBe(false)
    step(j, lip - 1, lip + 0.1, RACE_JUMP_TUNING.inputWindowSec + 0.01)
    expect(raceJumpButton(j, true)).toBe(false)
    raceJumpButton(j, false, true)
    step(j, kite.gapStartS - 0.2, kite.gapStartS + 0.1)
    expect(j.gap).toBe(true)
    expect(raceJumpButton(j, true)).toBe(true)
    expect(step(j, kite.gapStartS + 0.1, kite.gapEndS - 0.1, 1)).toBe(false)
    expect(step(j, kite.gapEndS - 0.1, kite.gapEndS + 0.1)).toBe(true)
    step(j, lip - 1, lip + 0.1)
    raceJumpButton(j, false); raceJumpButton(j, true)
    expect(step(j, lip + 0.1, lip, 0.05, true)).toBe(false)
    expect(j.active).toBe(false)
  })
})
