import { describe, expect, it } from 'vitest'
import type { Told } from './show'
import { createSpinning, slotX, wobbleAt, type Spinning } from './spinning'

const step = (act: Spinning, seconds: number, told: Told[] = [], each?: () => void) => { for (let i = 0; i < seconds * 60 - 1e-6; i++) { each?.(); act.step(1 / 60, (t) => told.push(t)) } return told }
/** One short stroke over a plate. */
function swipe(act: Spinning, x: number) {
  const told: Told[] = []
  act.input({ kind: 'down', x: x - 0.07 })
  for (const by of [-0.02, 0.03, 0.08]) { act.input({ kind: 'move', x: x + by }); step(act, 1 / 60, told) }
  act.input({ kind: 'up', x: x + 0.08 })
  return step(act, 1 / 60, told)
}
const lowest = (act: Spinning) => act.plates.reduce((a, b) => b.spin * b.life < a.spin * a.life ? b : a)

describe('the plates on their sticks', () => {
  it('drops one when nobody turns it', () => {
    expect(step(createSpinning(1), 15)).toContain('miss')
  })

  it('spins up the plate that is swiped and none beside it', () => {
    const act = createSpinning(1)
    act.begin('rush', 1, 7)
    while (lowest(act).spin > wobbleAt) step(act, 1 / 60)
    const plate = lowest(act), others = act.plates.filter((p) => p !== plate).map((p) => p.spin)
    expect(swipe(act, slotX(plate.slot))).toContain('good')
    expect(plate.spin).toBeGreaterThan(0.9)
    act.plates.filter((p) => p !== plate).forEach((p, i) => expect(p.spin).toBeLessThanOrEqual(others[i]))
  })

  it('does not take a finger that only rests or hovers for a stroke', () => {
    const act = createSpinning(1)
    while (lowest(act).spin > wobbleAt) step(act, 1 / 60)
    const x = slotX(lowest(act).slot), before = lowest(act).spin
    act.input({ kind: 'move', x: x - 0.1 }); act.input({ kind: 'move', x: x + 0.1 })
    act.input({ kind: 'down', x }); act.input({ kind: 'up', x })
    step(act, 1 / 60)
    expect(lowest(act).spin).toBeLessThanOrEqual(before)
  })

  it('throws a plate that is pushed too hard twice', () => {
    const act = createSpinning(1)
    act.begin('rush', 1, 5)
    const plate = act.plates[0]
    plate.spin = 1
    expect(swipe(act, slotX(plate.slot))).not.toContain('miss')
    expect(plate.wild).toBeGreaterThan(0)
    expect(swipe(act, slotX(plate.slot))).toContain('miss')
  })

  it('cannot be passed by wiping to and fro', () => {
    for (const seed of [1, 2, 3]) {
      const act = createSpinning(seed), told: Told[] = []
      act.begin('rush', 1, 3)
      let t = 0
      act.input({ kind: 'down', x: 0 })
      step(act, 60, told, () => {
        t += 1 / 60
        if (told.includes('miss')) return
        const x = Math.sin(t * 9)
        if (Math.floor(t * 8) !== Math.floor((t - 1 / 60) * 8)) { act.input({ kind: 'up', x }); act.input({ kind: 'down', x }) }
        act.input({ kind: 'move', x })
      })
      const first = told.indexOf('miss')
      expect(first).toBeGreaterThan(-1)
      expect(told.slice(0, first).filter((x) => x === 'bulb').length).toBeLessThan(6)
    }
  })

  it('wants one unbroken line through all seven at the end', () => {
    const all = (act: Spinning, from: number, to: number) => { for (let k = 0; k <= 30; k++) { act.input({ kind: 'move', x: from + (to - from) * k / 30 }); step(act, 1 / 60, told) } }
    const told: Told[] = [], act = createSpinning(1)
    act.begin('breath', 1, 9)
    // Too early: they still turn.
    act.input({ kind: 'down', x: -1.05 }); all(act, -1.05, 1.05); act.input({ kind: 'up', x: 1.05 })
    expect(told).toEqual([])
    step(act, 2.2)
    // Halfway, let go, and on from there: not one line.
    act.input({ kind: 'down', x: -1.05 }); all(act, -1.05, 0.1); act.input({ kind: 'up', x: 0.1 })
    act.input({ kind: 'down', x: 0.1 }); all(act, 0.1, 1.05); act.input({ kind: 'up', x: 1.05 })
    expect(told).not.toContain('won')
    act.input({ kind: 'down', x: 1.05 }); all(act, 1.05, -1.05)
    expect(told).toContain('won')
    act.begin('breath', 1, 9)
    expect(step(act, 8)).toContain('miss')
  })
})
