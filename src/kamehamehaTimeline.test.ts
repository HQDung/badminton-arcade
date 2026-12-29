import { describe, expect, it } from 'vitest'
import {
  KAME_AURA_ALPHA,
  KAME_AURA_WIDTH,
  KAME_BEAM_ALPHA,
  KAME_BEAM_DURATION,
  KAME_CORE_WIDTH,
  KAME_DETACH_START,
  KAME_EASE_IN_END,
  KAME_FLARE_ALPHA,
  KAME_FLARE_SCALE,
  KAME_FLARE_SPREAD,
  KAME_HEAD_ALPHA,
  KAME_HEAD_SCALE,
  KAME_HOLD_END,
  KAME_LENGTH,
  KAME_ORIGIN_GAP,
  KAME_PHASE,
  KAME_PHASE_EASE_IN,
  KAME_PHASE_EASE_OUT,
  KAME_PHASE_HOLD,
  KAME_PHASE_IDLE,
  KAME_SAMPLE_COUNT,
  KAME_SHEATH_WIDTH,
  KAME_SPARK_ALPHA,
  KAME_WIDTH,
  kamePhaseKey,
  sampleKamehamehaInto,
} from './kamehamehaTimeline'

function sampleAt(t: number, reduced = false, duration = KAME_BEAM_DURATION) {
  const out = new Float64Array(KAME_SAMPLE_COUNT)
  sampleKamehamehaInto(t * duration, duration, reduced, out)
  return out
}

describe('kamehamehaTimeline', () => {
  it('uses Goku beam duration and zeroes out bounds', () => {
    expect(KAME_BEAM_DURATION).toBe(1.35)
    for (const bad of [-0.5, 0, 1, 1.5]) {
      const s = sampleAt(bad)
      for (let i = 0; i < KAME_SAMPLE_COUNT; i++) {
        expect(s[i]).toBe(0)
      }
      expect(s[KAME_PHASE]).toBe(KAME_PHASE_IDLE)
      expect(kamePhaseKey(s[KAME_PHASE])).toBe('idle')
    }
  })

  it('keeps every numeric channel continuous across 0.24 and 0.72 boundaries', () => {
    const eps = 1e-4
    for (const reduced of [false, true]) {
      for (const boundary of [KAME_EASE_IN_END, KAME_HOLD_END]) {
        const before = sampleAt(boundary - eps, reduced)
        const after = sampleAt(boundary + eps, reduced)
        for (let i = 0; i < KAME_PHASE; i++) {
          expect(
            Math.abs(after[i] - before[i]),
            `channel ${i} jump at t=${boundary} (reduced=${reduced})`,
          ).toBeLessThan(0.01)
        }
      }
    }
  })

  it('eases width in smoothly while shooting forward during 0..0.24', () => {
    const start = sampleAt(0.01)
    const mid = sampleAt(0.12)
    const end = sampleAt(KAME_EASE_IN_END - 0.005)
    expect(start[KAME_PHASE]).toBe(KAME_PHASE_EASE_IN)
    expect(kamePhaseKey(start[KAME_PHASE])).toBe('easeIn')
    expect(start[KAME_WIDTH]).toBeLessThan(0.32)
    expect(mid[KAME_WIDTH]).toBeGreaterThan(start[KAME_WIDTH])
    expect(end[KAME_WIDTH]).toBeGreaterThan(mid[KAME_WIDTH])
    expect(end[KAME_WIDTH]).toBeGreaterThan(1.0)
    expect(end[KAME_LENGTH]).toBeGreaterThan(0.95)
    expect(end[KAME_ORIGIN_GAP]).toBe(0)
    expect(end[KAME_HEAD_SCALE]).toBeGreaterThan(start[KAME_HEAD_SCALE])
  })

  it('surges width smoothly during the hold window (0.24..0.72)', () => {
    let minWidth = Infinity
    let maxWidth = -Infinity
    let maxAuraRatio = 0
    for (let i = 0; i < 48; i++) {
      const t = KAME_EASE_IN_END + (KAME_HOLD_END - KAME_EASE_IN_END) * (i / 48)
      const s = sampleAt(t)
      expect(s[KAME_PHASE]).toBe(KAME_PHASE_HOLD)
      expect(kamePhaseKey(s[KAME_PHASE])).toBe('hold')
      expect(s[KAME_LENGTH]).toBe(1)
      expect(s[KAME_ORIGIN_GAP]).toBe(0)
      expect(s[KAME_BEAM_ALPHA]).toBe(1)
      expect(s[KAME_CORE_WIDTH]).toBeLessThan(s[KAME_SHEATH_WIDTH])
      expect(s[KAME_SHEATH_WIDTH]).toBeLessThan(s[KAME_AURA_WIDTH])
      minWidth = Math.min(minWidth, s[KAME_WIDTH])
      maxWidth = Math.max(maxWidth, s[KAME_WIDTH])
      maxAuraRatio = Math.max(maxAuraRatio, s[KAME_AURA_WIDTH] / s[KAME_WIDTH])
    }
    expect(maxWidth).toBeGreaterThan(1.2)
    expect(minWidth).toBeLessThan(0.76)
    expect(maxAuraRatio).toBeGreaterThan(1.2)
  })

  it('pinches thin during shatter (0.78..0.82), keeps crown compact, and detaches origin after 0.84', () => {
    const begin = sampleAt(KAME_HOLD_END + 0.005)
    const shatter = sampleAt(0.79)
    const preDetach = sampleAt(KAME_DETACH_START - 0.01)
    const detached = sampleAt(0.92)
    const almostDone = sampleAt(0.99)

    expect(begin[KAME_PHASE]).toBe(KAME_PHASE_EASE_OUT)
    expect(kamePhaseKey(begin[KAME_PHASE])).toBe('easeOut')
    // Already visibly pinched when the crown shatters around 79%.
    expect(shatter[KAME_WIDTH]).toBeLessThan(0.55)
    expect(shatter[KAME_WIDTH]).toBeGreaterThan(0.25)
    expect(shatter[KAME_FLARE_SCALE]).toBeGreaterThan(begin[KAME_FLARE_SCALE])
    expect(shatter[KAME_FLARE_SCALE]).toBeLessThan(1.35)
    expect(shatter[KAME_FLARE_SPREAD]).toBeGreaterThan(begin[KAME_FLARE_SPREAD])
    expect(preDetach[KAME_ORIGIN_GAP]).toBe(0)
    expect(detached[KAME_ORIGIN_GAP]).toBeGreaterThan(0.08)
    expect(detached[KAME_WIDTH]).toBeLessThan(0.18)
    expect(almostDone[KAME_WIDTH]).toBeLessThan(0.05)
    expect(almostDone[KAME_BEAM_ALPHA]).toBeLessThan(0.06)
    expect(almostDone[KAME_HEAD_ALPHA]).toBe(0)
    expect(almostDone[KAME_FLARE_ALPHA]).toBe(0)
    expect(almostDone[KAME_SPARK_ALPHA]).toBeGreaterThanOrEqual(almostDone[KAME_BEAM_ALPHA])
    expect(almostDone[KAME_AURA_ALPHA]).toBeGreaterThanOrEqual(0)
  })

  it('keeps a steady hold curve when reduced motion is enabled', () => {
    let minWidth = Infinity
    let maxWidth = -Infinity
    for (let i = 0; i < 40; i++) {
      const t = KAME_EASE_IN_END + (KAME_HOLD_END - KAME_EASE_IN_END) * (i / 40)
      const s = sampleAt(t, true)
      minWidth = Math.min(minWidth, s[KAME_WIDTH])
      maxWidth = Math.max(maxWidth, s[KAME_WIDTH])
    }
    expect(maxWidth - minWidth).toBeLessThan(0.12)
  })
})
