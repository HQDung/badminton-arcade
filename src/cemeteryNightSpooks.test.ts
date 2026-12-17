import { describe, expect, it } from 'vitest'
import { cemeteryNightGraves, nightSmoke, newNight, acceptJob } from './cemeteryNight'
import {
  bitersAwake, chaseSpeed, dawnLevel, gazeFor, graveReactions, riseHeight, smokeAtSteps, wanderAlpha, wanderPoint, wanderers,
} from './cemeteryNightSpooks'
import { cemeteryZone } from './walkmap'

describe('cemetery night spooks', () => {
  it('gives every night grave one reaction, with two of each kind', () => {
    expect(graveReactions).toHaveLength(cemeteryNightGraves.length)
    for (const kind of ['watcher', 'biter', 'riser'] as const) {
      expect(graveReactions.filter((reaction) => reaction === kind)).toHaveLength(2)
    }
  })

  it('moves each wanderer inside the cemetery and keeps them apart', () => {
    for (let index = 0; index < wanderers; index++) {
      for (let t = 0; t < 120; t += 3.7) {
        const point = wanderPoint(index, t)
        expect(point.x).toBeGreaterThan(cemeteryZone.x0)
        expect(point.x).toBeLessThan(cemeteryZone.x1)
        expect(point.z).toBeGreaterThan(cemeteryZone.z0)
        expect(point.z).toBeLessThan(cemeteryZone.z1)
      }
    }
    const a = wanderPoint(0, 10)
    const b = wanderPoint(1, 10)
    expect(Math.hypot(a.x - b.x, a.z - b.z)).toBeGreaterThan(4)
  })

  it('fades wanderers in and out smoothly instead of blinking, and is hidden part of the time', () => {
    let hidden = 0
    let shown = 0
    let previous = wanderAlpha(0, 0)
    for (let t = 0.1; t < 60; t += 0.1) {
      const alpha = wanderAlpha(0, t)
      expect(alpha).toBeGreaterThanOrEqual(0)
      expect(alpha).toBeLessThanOrEqual(0.85)
      expect(Math.abs(alpha - previous)).toBeLessThan(0.1)
      if (alpha === 0) hidden++
      if (alpha > 0.5) shown++
      previous = alpha
    }
    expect(hidden).toBeGreaterThan(50)
    expect(shown).toBeGreaterThan(50)
  })

  it('makes the portrait eyes follow the visitor from side to side with a dead zone', () => {
    expect(gazeFor(100, 95)).toBe(-1)
    expect(gazeFor(100, 105)).toBe(1)
    expect(gazeFor(100, 100.4)).toBe(0)
  })

  it('raises a soul out of the mound, holds it, then sinks it back', () => {
    expect(riseHeight(-1)).toBe(0)
    expect(riseHeight(0)).toBe(0)
    expect(riseHeight(0.6)).toBeGreaterThan(0)
    expect(riseHeight(0.6)).toBeLessThan(1)
    expect(riseHeight(2.5)).toBe(1)
    expect(riseHeight(4.8)).toBeLessThan(1)
    expect(riseHeight(6)).toBe(0)
  })

  it('chases faster as the night goes on but never faster than the visitor walks', () => {
    expect(chaseSpeed(0, true)).toBeGreaterThan(chaseSpeed(0))
    expect(chaseSpeed(3, true)).toBeLessThan(3.0)
    expect(bitersAwake(0.9)).toBe(false)
    expect(bitersAwake(0.4)).toBe(true)
    expect(chaseSpeed(0)).toBeGreaterThan(0)
    expect(chaseSpeed(3)).toBeGreaterThan(chaseSpeed(0))
    expect(chaseSpeed(3)).toBeLessThan(3.0)
  })

  it('brings the dawn up, holds it, then lets it go', () => {
    expect(dawnLevel(0)).toBe(0)
    expect(dawnLevel(1.25)).toBeCloseTo(0.5, 5)
    expect(dawnLevel(5)).toBe(1)
    expect(dawnLevel(10)).toBeGreaterThan(0)
    expect(dawnLevel(10)).toBeLessThan(1)
    expect(dawnLevel(12)).toBe(0)
  })

  it('reads smoke from grave steps the same way the rules do', () => {
    const night = acceptJob(newNight([0]))
    const grave = cemeteryNightGraves[0]
    expect(smokeAtSteps(night.steps, grave.x, grave.z + 1)).toBe(nightSmoke(night, grave.x, grave.z + 1))
    expect(smokeAtSteps(night.steps, grave.x, grave.z + 1)).toBe(true)
    expect(smokeAtSteps(night.steps, grave.x + 60, grave.z)).toBe(false)
  })
})
