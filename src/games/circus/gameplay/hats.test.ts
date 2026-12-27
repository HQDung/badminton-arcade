import { describe, expect, it } from 'vitest'
import { createHats, hatX, type Hats } from './hats'
import type { Told } from './show'

const step = (act: Hats, seconds: number, told: Told[] = []) => { for (let i = 0; i < seconds * 60 - 1e-6; i++) act.step(1 / 60, (t) => told.push(t)); return told }
function until(act: Hats, stage: Hats['stage'], each?: () => void) { const told: Told[] = []; for (let i = 0; i < 60 * 30 && act.stage !== stage; i++) { step(act, 1 / 60, told); each?.() } expect(act.stage).toBe(stage); return told }
const tap = (act: Hats, x: number) => act.input({ kind: 'down', x })

describe('the hats', () => {
  it('keeps every hat on a place of its own, and moves them without a jump', () => {
    for (const bulbs of [0, 4, 8]) {
      const act = createHats(bulbs + 1)
      act.begin(bulbs < 3 ? 'learn' : 'rush', 1, bulbs)
      let before = act.at.map((_, i) => hatX(act, i))
      until(act, 'choose', () => { const now = act.at.map((_, i) => hatX(act, i)); now.forEach((x, i) => expect(Math.abs(x - before[i])).toBeLessThan(0.12)); before = now })
      expect([...act.at].sort()).toEqual(act.at.map((_, i) => i))
      expect(new Set(before.map((x) => x.toFixed(3))).size).toBe(act.at.length)
    }
  })

  it('lights a bulb for the right hat and starts anew with the next', () => {
    const act = createHats(1)
    until(act, 'choose')
    tap(act, hatX(act, act.flower))
    expect(until(act, 'show')).toEqual(['good', 'bulb'])
  })

  it('misses on a wrong hat', () => {
    const act = createHats(1)
    until(act, 'choose')
    tap(act, hatX(act, (act.flower + 1) % 3))
    expect(step(act, 1.5)).toContain('miss')
    expect(act.chosen).toBe((act.flower + 1) % 3)
  })

  it('does not count taps while they move or taps beside the row', () => {
    const act = createHats(1)
    until(act, 'swap')
    until(act, 'choose', () => { if (act.stage === 'swap') tap(act, 0) })
    expect(act.chosen).toBe(-1)
    act.input({ kind: 'move', x: 0 })
    step(act, 0.5)
    expect(act.chosen).toBe(-1)
    const five = createHats(1)
    five.begin('rush', 1, 3)
    until(five, 'choose')
    tap(five, 1.6)
    step(five, 0.5)
    expect(five.chosen).toBe(-1)
  })

  it('can be played with keys: arrows walk along the row, the space bar lifts', () => {
    const act = createHats(1)
    until(act, 'choose')
    act.input({ kind: 'key', x: 0 }); step(act, 0.1)
    // Nothing is aimed at yet.
    expect(act.chosen).toBe(-1)
    act.input({ kind: 'key', x: -1 }); act.input({ kind: 'key', x: -1 }); act.input({ kind: 'key', x: -1 })
    step(act, 0.02)
    expect(act.at[act.aim]).toBe(0)
    act.input({ kind: 'key', x: 1 }); step(act, 0.02)
    expect(act.at[act.aim]).toBe(1)
    act.input({ kind: 'key', x: 0 }); step(act, 0.02)
    expect(act.chosen).toBe(act.aim)
  })

  it('grows from three hats to five and gets quicker, but slower again for whoever needs it', () => {
    const at = (bulbs: number, ease = 1) => { const act = createHats(1); act.begin(bulbs < 3 ? 'learn' : bulbs < 9 ? 'rush' : 'breath', ease, bulbs); until(act, 'swap'); return { hats: act.at.length, long: act.swap!.until - act.swap!.from } }
    expect([0, 3, 5, 8].map((b) => at(b).hats)).toEqual([3, 3, 4, 5])
    expect(at(8).long).toBeLessThan(at(0).long)
    expect(at(8, 1.3).long).toBeCloseTo(at(8).long * 1.3, 2)
  })

  it('flies the hats up at the end and lets one choose once', () => {
    const act = createHats(5)
    act.begin('breath', 1, 9)
    let flew = false
    until(act, 'choose', () => { flew ||= act.swap?.flying === true })
    expect(flew).toBe(true)
    tap(act, hatX(act, act.flower))
    expect(step(act, 1.5)).toContain('won')
  })
})
