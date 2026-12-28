import { describe, expect, it } from 'vitest'
import type { Told } from './show'
import { calling, createSeesaw, ways, type Seesaw } from './seesaw'

const step = (act: Seesaw, seconds: number, told: Told[] = []) => { for (let i = 0; i < seconds * 60 - 1e-6; i++) act.step(1 / 60, (t) => told.push(t)); return told }
const untilCalled = (act: Seesaw) => { for (let i = 0; i < 900 && calling(act) < 0; i++) step(act, 1 / 60) }
function swipe(act: Seesaw, way: number, told: Told[] = []) {
  const [x, y] = ways[way]
  act.input({ kind: 'down', x: 0.1, y: 0.1 })
  for (const k of [0.05, 0.1, 0.18]) act.input({ kind: 'move', x: 0.1 + x * k + y * 0.02, y: 0.1 + y * k + x * 0.02 })
  act.input({ kind: 'up', x: 0.1 + x * 0.18, y: 0.1 + y * 0.18 })
  return step(act, 1 / 60, told)
}
const land = (act: Seesaw, told: Told[] = []) => { for (let i = 0; i < 600 && act.phase === 'flight' && !told.includes('miss'); i++) step(act, 1 / 60, told); return told }

describe('the seesaw', () => {
  it('throws them up, shows one way, and lights a bulb when they land after swiping it', () => {
    const act = createSeesaw(1)
    untilCalled(act)
    expect(act.phase).toBe('flight')
    expect(swipe(act, calling(act))).toEqual(['good'])
    expect(calling(act)).toBe(-1)
    expect(land(act)).toEqual(['bulb'])
  })

  it('throws them up again without a bulb while it is learnt; later they land in the armchair', () => {
    const act = createSeesaw(1)
    untilCalled(act)
    expect(land(act)).toEqual([])
    untilCalled(act)
    expect(act.phase).toBe('flight')
    act.begin('rush', 1, 4)
    expect(step(act, 8)).toContain('miss')
  })

  it('gasps at a wrong way, and does not take the next one at once', () => {
    const act = createSeesaw(1)
    act.begin('rush', 1, 3)
    untilCalled(act)
    const way = calling(act)
    expect(swipe(act, (way + 1) % 4)).toEqual(['near'])
    expect(swipe(act, way)).toEqual([])
    step(act, 0.5)
    expect(swipe(act, way)).toEqual(['good'])
  })

  it('does not take a tap or a finger that runs in circles', () => {
    for (const seed of [1, 2, 3]) {
      const act = createSeesaw(seed), told: Told[] = []
      act.begin('rush', 1, 3)
      act.input({ kind: 'down', x: 0.3, y: 0 })
      let t = 0
      for (let i = 0; i < 60 * 40 && !told.includes('miss'); i++) { t += 1 / 60; act.input({ kind: 'move', x: Math.cos(t * 7) * 0.3, y: Math.sin(t * 7) * 0.3 }); step(act, 1 / 60, told) }
      expect(told).toContain('miss')
      expect(told.filter((x) => x === 'bulb').length).toBeLessThan(4)
    }
    const act = createSeesaw(1)
    untilCalled(act)
    act.input({ kind: 'down', x: 0, y: 0 }); act.input({ kind: 'up', x: 0.02, y: 0 })
    expect(step(act, 0.1)).toEqual([])
  })

  it('takes two and three ways in one stroke as well as in single ones, and never the same way twice running', () => {
    for (const seed of [1, 2, 3, 4]) {
      const act = createSeesaw(seed), told: Told[] = []
      act.begin('breath', 1, 9)
      untilCalled(act)
      expect(act.calls).toHaveLength(3)
      act.calls.forEach((way, i) => i && expect(way).not.toBe(act.calls[i - 1]))
      let x = 0, y = 0
      act.input({ kind: 'down', x, y })
      for (const way of act.calls) { for (let k = 0; k < 4; k++) { x += ways[way][0] * 0.05; y += ways[way][1] * 0.05; act.input({ kind: 'move', x, y }) } step(act, 0.1, told) }
      expect(told).toEqual(['good', 'good', 'good'])
      expect(land(act, told).at(-1)).toBe('won')
    }
  })

  it('goes with the arrow keys', () => {
    const act = createSeesaw(2)
    untilCalled(act)
    const [x, y] = ways[calling(act)]
    act.input({ kind: 'key', x, y })
    expect(step(act, 1 / 60)).toEqual(['good'])
  })
})
