import { describe, expect, it } from 'vitest'
import { catchWidth, createPlates, edge, speedWith, stackAt } from './plates'
import type { Told } from './show'

describe('plates on the unicycle', () => {
  it('stacks a plate that comes down on the head and drops one that does not', () => {
    const at = (offset: number, ease = 1) => {
      const act = createPlates(), told: Told[] = []
      act.begin('learn', ease, 0)
      while (!act.falling.length) act.step(0.01, () => {})
      act.x = act.falling[0].x + offset
      act.target = act.x
      for (let i = 0; i < 600 && !told.length; i++) act.step(0.01, (t) => told.push(t))
      return told
    }
    expect(at(0)).toEqual(['good', 'bulb'])
    expect(at(catchWidth - 0.02)).toEqual(['near', 'bulb'])
    expect(at(catchWidth + 0.02)).toEqual(['miss'])
    expect(at(catchWidth + 0.02, 1.3)).toEqual(['near', 'bulb'])
  })

  it('rides after the finger, slower with a high stack, and never off the ring', () => {
    expect(speedWith(0)).toBeCloseTo(5.2)
    expect(speedWith(15)).toBeCloseTo(3.4)
    const act = createPlates()
    act.begin('learn', 1, 0)
    act.input({ kind: 'move', x: 1 })
    for (let i = 0; i < 100; i++) act.step(0.01, () => {})
    expect(act.x).toBeCloseTo(edge, 1)
    act.input({ kind: 'move', x: 40 })
    for (let i = 0; i < 100; i++) act.step(0.01, () => {})
    expect(act.x).toBeLessThanOrEqual(edge)
  })

  it('drops two plates for a bulb in the rush and never one that is out of reach', () => {
    for (let seed = 1; seed < 60; seed++) {
      const act = createPlates(seed), told: Told[] = []
      act.begin('rush', 1, 3)
      for (let i = 0; i < 9000 && told.filter((t) => t === 'bulb').length < 6; i++) {
        if (act.falling.length) act.target = act.falling[0].x
        act.step(0.01, (t) => told.push(t))
      }
      expect(told).not.toContain('miss')
      expect(told.filter((t) => t === 'good' || t === 'near')).toHaveLength(12)
      expect(act.stack).toHaveLength(15)
    }
  })

  it('has as many plates on the head again after a fall as there were bulbs for', () => {
    expect([0, 3, 4, 9].map(stackAt)).toEqual([0, 3, 5, 15])
    const act = createPlates()
    act.begin('rush', 1, 5)
    expect(act.stack).toHaveLength(7)
  })

  it('cannot be passed by standing still', () => {
    for (let seed = 1; seed < 40; seed++) {
      const act = createPlates(seed), told: Told[] = []
      act.begin('learn', 1, 0)
      for (let i = 0; i < 2000 && !told.includes('miss'); i++) act.step(0.01, (t) => told.push(t))
      expect(told).toContain('miss')
      expect(told.filter((t) => t === 'bulb').length).toBeLessThan(2)
    }
  })

  it('throws the last plate to the far side, and it can just be reached', () => {
    for (const x of [-edge, 0, 1.2, edge]) {
      const act = createPlates(), told: Told[] = []
      act.begin('breath', 1, 9)
      act.x = act.target = x
      for (let i = 0; i < 1200 && !told.length; i++) {
        const plate = act.falling[0]
        if (plate) {
          expect(Math.abs(plate.x - x)).toBeGreaterThan(1.5)
          // Someone who needs a third of a second to see it.
          if (act.clock > plate.up + 0.33) act.target = plate.x
        }
        act.step(0.01, (t) => told.push(t))
      }
      expect(told.at(-1)).toBe('won')
    }
  })
})
