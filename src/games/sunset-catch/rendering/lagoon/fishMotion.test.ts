import { describe, expect, it } from 'vitest'
import { fishMotionProfile, fishMotionProfiles, fishMotionPulse, resetFishMotion, stepFishMotion, type FishMotionState } from './fishMotion.hot'
function storage() {
  const out = {} as FishMotionState
  resetFishMotion(out, fishMotionProfiles.minnow)
  return out
}
describe('fish motion', () => {
  it('selects Koi independently and leaves unknown species on a safe fallback', () => {
    expect(fishMotionProfile('grouper', 4)).toBe(fishMotionProfiles.koi)
    expect(fishMotionProfile('grouper', 12)).toBe(fishMotionProfiles.grouper)
    expect(fishMotionProfile('tuna', 12)).toBe(fishMotionProfiles.tuna)
    expect(fishMotionProfile('toString')).toBe(fishMotionProfiles.minnow)
  })
  it('is deterministic, pauses with the game clock and scales motion to 40%', () => {
    const a = storage(), b = storage(), reduced = storage()
    for (let ms = 16; ms < 1500; ms += 16) {
      stepFishMotion(a, fishMotionProfiles.minnow, ms, 'hooked', ms, .8, 42, .5, false)
      stepFishMotion(b, fishMotionProfiles.minnow, ms, 'hooked', ms, .8, 42, .5, false)
      stepFishMotion(reduced, fishMotionProfiles.minnow, ms, 'hooked', ms, .8, 42, .5, true)
    }
    expect(a).toEqual(b)
    expect(reduced.tailYaw).toBeCloseTo(a.tailYaw * .4)
    const before = { ...a }
    stepFishMotion(a, fishMotionProfiles.minnow, a.clockMs, 'hooked', a.clockMs, .8, 42, .5, false)
    expect(a).toEqual(before)
    expect(fishMotionPulse(42, 60)).not.toBe(fishMotionPulse(55, 60))
  })
  it('relaxes parameters continuously and damps caught flops', () => {
    const out = storage()
    stepFishMotion(out, fishMotionProfiles.minnow, 1, 'hooked', 0, 1, 42, 1, false)
    expect(out.hz).toBeGreaterThan(2.4)
    expect(out.hz).toBeLessThan(4.8)
    stepFishMotion(out, fishMotionProfiles.minnow, 121, 'hooked', 120, 1, 42, 1, false)
    expect(out.hz).toBeGreaterThan(4.6)
    stepFishMotion(out, fishMotionProfiles.minnow, 5000, 'caught', 4000, 0, 42, 0, false)
    expect(out.roll).toBeCloseTo(Math.PI / 2)
    expect(Math.abs(out.bounce)).toBeLessThan(.02)
    expect(Object.values(out).every(Number.isFinite)).toBe(true)
  })
})
