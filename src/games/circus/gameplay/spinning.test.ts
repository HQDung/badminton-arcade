import { describe, expect, it } from 'vitest'
import type { Told } from './show'
import { createSpinning, slots, slotX, type Spinning } from './spinning'

const step = (act: Spinning, seconds: number, told: Told[] = [], each?: () => void) => { for (let i = 0; i < seconds * 60 - 1e-6; i++) { each?.(); act.step(1 / 60, (t) => told.push(t)) } return told }
const asking = (act: Spinning) => act.plates.filter((plate) => plate.asks)
const untilAsked = (act: Spinning) => { for (let i = 0; i < 600 && !asking(act).length; i++) step(act, 1 / 60) }
const tap = (act: Spinning, slot: number, by = 0) => { act.input({ kind: 'down', x: slotX(slot) + by }); act.input({ kind: 'up', x: slotX(slot) + by }); return step(act, 1 / 60) }

describe('the plates on their sticks', () => {
  it('calls for one plate at a time, and a tap on it lights one bulb', () => {
    const act = createSpinning(1)
    for (let bulb = 0; bulb < 3; bulb++) {
      untilAsked(act)
      expect(asking(act)).toHaveLength(1)
      expect(tap(act, asking(act)[0].slot, 0.1)).toEqual(['good', 'bulb'])
      expect(asking(act)).toHaveLength(0)
    }
  })

  it('leaves plenty of time at first, less later on, and drops the plate nobody helps', () => {
    const time = (part: 'learn' | 'rush', bulbs: number) => {
      const act = createSpinning(3)
      act.begin(part, 1, bulbs)
      untilAsked(act)
      const { slot } = asking(act)[0], from = act.clock, told: Told[] = []
      while (!told.includes('miss')) step(act, 1 / 60, told)
      expect(act.lost).toBe(slot)
      return act.clock - from
    }
    expect(time('learn', 0)).toBeGreaterThan(4.5)
    expect(time('rush', 8)).toBeLessThan(time('rush', 3))
    expect(time('rush', 8)).toBeGreaterThan(1.8)
  })

  it('forgives a wrong plate at first; later it costs time, so that drumming does not help', () => {
    const wrong = (act: Spinning) => act.plates.find((plate) => !plate.asks)!.slot
    const first = createSpinning(1)
    untilAsked(first)
    const before = asking(first)[0].left
    expect(tap(first, wrong(first))).toEqual([])
    expect(asking(first)[0].left).toBeGreaterThan(before - 0.02)
    const later = createSpinning(1)
    later.begin('rush', 1, 4)
    untilAsked(later)
    const left = asking(later)[0].left
    expect(tap(later, wrong(later))).toEqual(['near'])
    expect(asking(later)[0].left).toBeLessThan(left - 0.2)
    for (const seed of [1, 2, 3]) {
      const act = createSpinning(seed), told: Told[] = []
      act.begin('rush', 1, 3)
      let n = 0
      step(act, 40, told, () => { if (!told.includes('miss') && n++ % 7 === 0) act.input({ kind: 'down', x: Math.sin(n * 12.9) }) })
      const end = told.indexOf('miss')
      expect(end).toBeGreaterThan(-1)
      expect(told.slice(0, end).filter((x) => x === 'bulb').length).toBeLessThan(5)
    }
  })

  it('takes a tap when nothing calls for a mere tap', () => {
    const act = createSpinning(1)
    act.begin('rush', 1, 5)
    expect(tap(act, act.plates[0].slot)).toEqual([])
  })

  it('ends by the same rule: all seven call one after the other, and the last one saved wins', () => {
    const act = createSpinning(1), told: Told[] = []
    act.begin('breath', 1, 9)
    expect(act.plates).toHaveLength(slots)
    // The hall falls silent first.
    expect(step(act, 1.2)).toEqual([])
    expect(asking(act)).toHaveLength(0)
    let last = 0
    for (let i = 0; i < 900 && !told.includes('won') && !told.includes('miss'); i++) {
      const plate = asking(act)[0]
      if (plate && act.clock - last > 0.6) { last = act.clock; act.input({ kind: 'down', x: slotX(plate.slot) }) }
      step(act, 1 / 60, told)
    }
    expect(told).toEqual([...Array(slots).fill('good'), 'won'])
    act.begin('breath', 1, 9)
    expect(step(act, 8)).toContain('miss')
  })

  it('can be played with keys: arrows go from plate to plate, the space bar spins', () => {
    const act = createSpinning(1)
    untilAsked(act)
    const { slot } = asking(act)[0]
    act.input({ kind: 'key', x: -1 }); act.input({ kind: 'key', x: -1 }); act.input({ kind: 'key', x: -1 })
    step(act, 1 / 60)
    expect(act.touched).toBe(Math.min(...act.plates.map((plate) => plate.slot)))
    for (let i = 0; i < 3 && act.touched !== slot; i++) { act.input({ kind: 'key', x: 1 }); step(act, 1 / 60) }
    expect(act.touched).toBe(slot)
    act.input({ kind: 'key', x: 0 })
    expect(step(act, 1 / 60)).toEqual(['good', 'bulb'])
  })
})
