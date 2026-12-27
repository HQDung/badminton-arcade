import { describe, expect, it } from 'vitest'
import type { Told } from './show'
import { createTrapeze, flightTime, offBeat, ready, somersaultTime, type Trapeze } from './trapeze'

const step = (act: Trapeze, seconds: number, told: Told[] = []) => { for (let i = 0; i < seconds * 60 - 1e-6; i++) act.step(1 / 60, (t) => told.push(t)); return told }
const hold = (act: Trapeze) => act.input({ kind: 'down', x: 0 })
const letGo = (act: Trapeze) => act.input({ kind: 'up', x: 0 })
const untilReady = (act: Trapeze) => { for (let i = 0; i < 900 && !ready(act); i++) step(act, 1 / 60) }
/** Holds, and lets go in the middle of the light. */
function fly(act: Trapeze) { hold(act); untilReady(act); while (offBeat(act) < 0) step(act, 1 / 60); letGo(act) }

describe('the flying trapeze', () => {
  it('swings higher while held and dies down without', () => {
    const act = createTrapeze()
    hold(act); step(act, 1)
    const high = act.swing
    expect(high).toBeGreaterThan(0.5)
    letGo(act); step(act, 0.3)
    expect(act.swing).toBeLessThan(high)
    expect(act.phase).toBe('swing')
  })

  it('flies when let go in the light, and lights one bulb on the other bar', () => {
    const act = createTrapeze()
    fly(act)
    expect(act.phase).toBe('flight')
    expect(step(act, flightTime + 0.05)).toEqual(['good', 'bulb'])
    expect([act.side, act.phase]).toEqual([1, 'swing'])
  })

  it('only gasps at a wrong moment at first; later one falls', () => {
    const early = (part: 'learn' | 'rush') => {
      const act = createTrapeze()
      act.begin(part, 1, part === 'learn' ? 0 : 3)
      hold(act); untilReady(act); while (ready(act)) step(act, 1 / 60)
      step(act, 0.5); letGo(act)
      return step(act, 0.1)
    }
    expect(early('learn')).toEqual(['near'])
    expect(early('rush')).toEqual(['miss'])
  })

  it('cannot be passed by drumming, nor by holding on for ever', () => {
    const drum = createTrapeze(), told: Told[] = []
    for (let i = 0; i < 200; i++) { hold(drum); step(drum, 0.1, told); letGo(drum); step(drum, 0.1, told) }
    expect(told).toEqual([])
    const still = createTrapeze()
    hold(still)
    expect(step(still, 30)).toEqual([])
  })

  it('does not take a touch that the phone took away for letting go', () => {
    const act = createTrapeze()
    act.begin('rush', 1, 5)
    hold(act); step(act, 2); act.input({ kind: 'cancel', x: 0 })
    expect(step(act, 1)).toEqual([])
    expect(act.held).toBe(false)
  })

  it('goes on from the bar in hand when a new part begins, and from the first bar after a fall', () => {
    const act = createTrapeze()
    fly(act); step(act, flightTime + 0.05)
    act.begin('rush', 1, 3)
    expect(act.side).toBe(1)
    expect(act.swing).toBeGreaterThan(0.2)
    hold(act); untilReady(act); while (ready(act)) step(act, 1 / 60)
    step(act, 0.5); letGo(act); step(act, 0.1)
    expect(act.lost).not.toBeNull()
    act.begin('rush', 1, 3)
    expect([act.side, act.swing, act.lost]).toEqual([-1, 0, null])
  })

  it('ends by the same rule: let go in the light, and the somersault goes by itself into the hands', () => {
    const act = createTrapeze(), told: Told[] = []
    act.begin('breath', 1, 9)
    fly(act)
    expect(act.phase).toBe('somersault')
    step(act, somersaultTime - 0.1, told)
    expect(told).toEqual(['good'])
    step(act, 0.2, told)
    expect(told).toEqual(['good', 'won'])
  })

  it('has a light that is wider at first, and wider for someone who keeps falling', () => {
    const wide = (part: 'learn' | 'rush', ease: number) => { const act = createTrapeze(); act.begin(part, ease, part === 'learn' ? 0 : 3); hold(act); untilReady(act); let n = 0; while (ready(act)) { step(act, 1 / 60); n++ } return n }
    expect(wide('learn', 1)).toBeGreaterThan(wide('rush', 1))
    expect(wide('rush', 1.3)).toBeGreaterThan(wide('rush', 1))
    expect(wide('rush', 1) / 60).toBeGreaterThan(0.55)
  })
})
