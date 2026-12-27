import { describe, expect, it } from 'vitest'
import { createRope, holdFor, secondsPerBulb } from './rope'
import type { Told } from './show'

function run(act: ReturnType<typeof createRope>, seconds: number, each?: () => void) {
  const told: Told[] = []
  for (let i = 0; i < seconds * 60 && !told.includes('miss') && !told.includes('won'); i++) { each?.(); act.step(1 / 60, (t) => told.push(t)) }
  return told
}

describe('the rope', () => {
  it('lets nobody across who never touches the pole', () => {
    for (const seed of [1, 2, 3, 4, 5, 6]) expect(run(createRope(seed), 15)).toContain('miss')
  })

  it('goes over within three seconds when the pole is held right down', () => {
    for (const x of [-1, 1]) {
      const act = createRope(1)
      act.input({ kind: 'move', x })
      expect(run(act, 3)).toEqual(expect.arrayContaining(['miss']))
      expect(Math.sign(act.lost!)).toBe(x)
    }
  })

  it('levels the pole when the finger lets go', () => {
    const act = createRope(1)
    act.input({ kind: 'move', x: 1 })
    run(act, 0.15)
    expect(act.pole).toBeGreaterThan(0.5)
    act.input({ kind: 'up', x: 1 })
    run(act, 0.5)
    expect(Math.abs(act.pole)).toBeLessThan(0.05)
  })

  it('lights a bulb for every five seconds on the rope, and walks on from there', () => {
    const act = createRope(2), steady = () => act.input({ kind: 'move', x: -act.tilt * 1.5 })
    expect(run(act, secondsPerBulb + 0.1, steady).filter((t) => t === 'bulb')).toHaveLength(1)
    const later = createRope(2)
    later.begin('learn', 1, 1)
    expect(later.walked).toBeCloseTo(act.walked, 1)
  })

  it('shows every wind and balloon well before it is felt', () => {
    const act = createRope(3)
    act.begin('rush', 1, 5)
    const seen = new Map<number, number>()
    run(act, 30, () => {
      act.input({ kind: 'move', x: -act.tilt * 1.5 })
      for (const gust of act.gusts) if (!seen.has(gust.at)) seen.set(gust.at, gust.at - act.clock)
    })
    expect(seen.size).toBeGreaterThan(5)
    for (const ahead of seen.values()) expect(ahead).toBeGreaterThan(0.8)
  })

  it('needs four seconds in the light on one leg, and the light closes in', () => {
    const act = createRope(1)
    act.begin('breath', 1, 9)
    const zones: number[] = []
    const told = run(act, 20, () => { act.input({ kind: 'move', x: -act.tilt * 1.5 }); zones.push(act.zone) })
    expect(told).toContain('won')
    expect(act.held).toBeGreaterThanOrEqual(holdFor - 1e-6)
    expect(zones[0]).toBeGreaterThan(zones[zones.length - 1] * 1.8)
    // Out of the light the time runs back.
    act.begin('breath', 1, 9)
    run(act, 4, () => act.input({ kind: 'move', x: -act.tilt * 1.5 }))
    const before = act.held
    act.tilt = 0.8
    run(act, 0.2)
    expect(act.held).toBeLessThan(before)
  })

  it('is kinder after three falls', () => {
    const lasted = (ease: number) => { const act = createRope(4); act.begin('rush', ease, 4); let n = 0; run(act, 20, () => { n++ }); return n }
    expect(lasted(1.3)).toBeGreaterThan(lasted(1))
  })
})
