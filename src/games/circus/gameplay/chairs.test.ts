import { describe, expect, it } from 'vitest'
import { createChairs, fallsIn, hangingX, nearWidth, overTower, steadyWidth } from './chairs'
import type { Told } from './show'

/** Drops the chair at this distance from the one below, coming inwards. */
function place(act: ReturnType<typeof createChairs>, offset: number) {
  const told: Told[] = []
  for (let i = 0; i < 4000; i++) {
    const before = hangingX(act)
    act.step(0.002, (t) => told.push(t))
    const now = hangingX(act), aim = act.topX + offset
    if (act.ready && (before - aim) * (now - aim) <= 0) break
  }
  act.input({ kind: 'down', x: 0 })
  for (let i = 0; i < (fallsIn + 0.05) / 0.002; i++) act.step(0.002, (t) => told.push(t))
  return told
}

describe('the tower of chairs', () => {
  it('stands when the chair is straight, leans when it is off, and falls beyond that', () => {
    const drop = (offset: number, ease = 1) => {
      const act = createChairs()
      act.begin('learn', ease, 0)
      return { told: place(act, offset), act }
    }
    expect(drop(0).told).toEqual(['good', 'bulb'])
    expect(drop(0).act.lean).toBeCloseTo(0, 1)
    const off = drop(steadyWidth + 0.05)
    expect(off.told).toEqual(['near', 'bulb'])
    expect(off.act.lean).toBeGreaterThan(0.15)
    expect(drop(nearWidth + 0.04).told).toEqual(['miss'])
    expect(drop(nearWidth + 0.04, 1.3).told).toEqual(['near', 'bulb'])
  })

  it('falls after leaning twice to the same side, and a straight chair helps it up', () => {
    const act = createChairs()
    act.begin('learn', 1, 0)
    expect(place(act, 0.36)).toContain('near')
    expect(place(act, 0.36)).toContain('miss')
    const saved = createChairs()
    saved.begin('learn', 1, 0)
    place(saved, 0.36)
    const lean = saved.lean
    place(saved, 0)
    expect(saved.lean).toBeLessThan(lean * 0.7)
  })

  it('leaves at least 0.45 seconds to drop a chair that still holds, in every round of the first part', () => {
    const act = createChairs()
    for (const [part, bulbs] of [['learn', 0], ['rush', 3], ['rush', 8]] as const) {
      act.begin(part, 1, bulbs)
      let good = 0
      while (!act.ready) act.step(0.005, () => {})
      const from = act.clock
      while (act.clock < from + act.period / 2) {
        if (Math.abs(hangingX(act) - act.topX) <= nearWidth) good += 0.005
        act.step(0.005, () => {})
      }
      expect(good).toBeGreaterThan(part === 'learn' ? 0.45 : 0.4)
    }
  })

  it('has as many chairs after a fall as there are bulbs', () => {
    const act = createChairs()
    act.begin('rush', 1, 6)
    expect(act.chairs).toHaveLength(7)
  })

  it('asks for the same thing to the very end: the tenth chair is dropped like the others, and wins', () => {
    const last = (offset: number, ease = 1) => {
      const act = createChairs()
      act.begin('breath', ease, 9)
      expect(act.chairs).toHaveLength(10)
      return place(act, offset)
    }
    expect(last(0)).toEqual(['good', 'won'])
    expect(last(steadyWidth + 0.05)).toEqual(['near', 'won'])
    expect(last(nearWidth + 0.04)).toEqual(['miss'])
    expect(last(nearWidth + 0.04, 1.3)).toEqual(['near', 'won'])
  })

  it('never lets a tap that came too early count against the player', () => {
    const act = createChairs(), told: Told[] = []
    act.begin('breath', 1, 9)
    for (let i = 0; i < 20; i++) { act.input({ kind: 'down', x: 0 }); act.step(0.05, (t) => told.push(t)) }
    expect(told).toEqual([])
    expect(act.dropping).toBeNull()
  })

  it('says when the chair hangs right over the tower, long enough to be seen and tapped', () => {
    const act = createChairs()
    for (const [part, bulbs, least] of [['learn', 0, 0.3], ['rush', 5, 0.19], ['breath', 9, 0.3]] as const) {
      act.begin(part, 1, bulbs)
      expect(overTower(act)).toBe(false)
      while (!act.ready) act.step(0.005, () => {})
      let time = 0
      for (const from = act.clock; act.clock < from + act.period / 2; act.step(0.005, () => {})) if (overTower(act)) { time += 0.005; expect(Math.abs(hangingX(act) - act.topX)).toBeLessThanOrEqual(steadyWidth) }
      expect(time).toBeGreaterThan(least)
    }
  })

  it('cannot be passed by drumming', () => {
    for (const part of ['learn', 'breath'] as const) {
      const act = createChairs(), told: Told[] = []
      act.begin(part, 1, part === 'learn' ? 0 : 9)
      for (let i = 0; i < 1500 && !told.includes('miss') && !told.includes('won'); i++) {
        if (i % 8 === 0) act.input({ kind: 'down', x: 0 })
        act.step(0.01, (t) => told.push(t))
      }
      expect(told.at(-1)).toBe('miss')
    }
  })
})
