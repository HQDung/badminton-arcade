import { describe, expect, it } from 'vitest'
import { courtCloudOffset, stepCourtBreeze, nightFullStreak, nightStartStreak, nightTargetForStreak, nightTransitionMs, stepNightFactor } from './atmosphere.hot'
import { pressureStreakStart } from './games/badminton/gameplay/timingWindows'

describe('Phương án 3 — Chuyển cảnh Chiều → Hoàng hôn → Đêm Đầy Sao theo độ khó', () => {
  it('holds golden afternoon during opening (0–3), increases monotonically through speed-up and pressure, and reaches full night by nightFullStreak', () => {
    for (let streak = 0; streak < nightStartStreak; streak++) {
      expect(nightTargetForStreak(streak)).toBe(0)
    }

    // Speed-up phase (4–9): gradual dusk transition
    expect(nightTargetForStreak(nightStartStreak)).toBeGreaterThan(0)
    expect(nightTargetForStreak(9)).toBeLessThan(0.5)

    // Monotonic increase across difficulty progression up to full night
    let prev = 0
    for (let streak = nightStartStreak; streak <= nightFullStreak; streak++) {
      const next = nightTargetForStreak(streak)
      expect(next).toBeGreaterThan(prev)
      prev = next
    }

    // Pressure phase (10+) deepens toward starry night and clamps at 1
    expect(nightTargetForStreak(pressureStreakStart)).toBeGreaterThan(nightTargetForStreak(9))
    expect(nightTargetForStreak(pressureStreakStart)).toBeLessThan(1)
    expect(nightTargetForStreak(nightFullStreak)).toBe(1)
    expect(nightTargetForStreak(nightFullStreak + 10)).toBe(1)

    // Resetting streak to 0 on retry returns immediately to afternoon target
    expect(nightTargetForStreak(0)).toBe(0)
    expect(nightTargetForStreak(-1)).toBe(0)
    expect(nightTargetForStreak(Number.NaN)).toBe(0)
  })

  it('transitions slowly over nightTransitionMs (>= 4500 ms) and snaps cleanly when reducedMotion is on', () => {
    expect(nightTransitionMs).toBeGreaterThanOrEqual(4500)
    expect(stepNightFactor(0, 1, 1700, false)).toBeLessThan(0.5)

    const mid = stepNightFactor(0, 1, nightTransitionMs / 2, false)
    expect(mid).toBeCloseTo(0.5, 3)
    const full = stepNightFactor(mid, 1, nightTransitionMs / 2, false)
    expect(full).toBe(1)

    // Reduced motion snaps cleanly without flicker
    expect(stepNightFactor(0, 1, 16, true)).toBe(1)
    expect(stepNightFactor(1, 0, 16, true)).toBe(0)
  })
})

it('pauses cloud drift without snapping and bounds motion after a long frame', () => {
  const time = stepCourtBreeze(10, 16, false)
  expect(time).toBeCloseTo(10.016)
  expect(stepCourtBreeze(time, 2000, true)).toBe(time)
  expect(stepCourtBreeze(time, 2000, false)).toBeCloseTo(time + 0.1)
  expect(courtCloudOffset(0)).toBe(0)
  expect(courtCloudOffset(time)).toBeGreaterThan(0)
  expect(Math.abs(courtCloudOffset(30))).toBeLessThanOrEqual(6)
})
