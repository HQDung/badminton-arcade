import { describe, expect, it } from 'vitest'
import type { Told } from './show'
import { createSilks, onWay, type Silks } from './silks'

const step = (act: Silks, seconds: number, told: Told[] = [], each?: () => void) => { for (let i = 0; i < seconds * 60 - 1e-6; i++) { each?.(); act.step(1 / 60, (t) => told.push(t)) } return told }
const at: [number, number] = [0, 0]
/** A finger that goes along the light this fast, always a little ahead of the artist. */
function follow(act: Silks, seconds: number, speed = 1) {
  const told: Told[] = []
  let s = act.gone, figure = act.figure
  onWay(act, s, at); act.input({ kind: 'down', x: at[0], y: at[1] })
  step(act, seconds, told, () => {
    if (act.figure !== figure) { figure = act.figure; s = 0 }
    s = Math.min(act.long, Math.min(act.gone + 0.25, s + speed / 60))
    onWay(act, s, at); act.input({ kind: 'move', x: at[0], y: at[1] })
  })
  return told
}

describe('the silks', () => {
  it('goes along with a finger on the light, one light one bulb, and the next begins where the last one ended', () => {
    const act = createSilks(1)
    onWay(act, act.long, at)
    const end = [...at]
    const told: Told[] = []
    for (let i = 0; i < 20 && !told.length; i++) told.push(...follow(act, 0.25))
    expect(told).toEqual(['bulb'])
    onWay(act, 0, at)
    expect(Math.hypot(at[0] - end[0], at[1] - end[1])).toBeLessThan(0.01)
  })

  it('stays inside the picture on every figure', () => {
    for (const seed of [1, 2]) for (let bulbs = 0; bulbs <= 9; bulbs++) {
      const act = createSilks(seed)
      act.begin(bulbs < 3 ? 'learn' : bulbs < 9 ? 'rush' : 'breath', 1, bulbs)
      for (let k = 0; k <= 40; k++) { onWay(act, act.long * k / 40, at); expect(Math.abs(at[0])).toBeLessThan(1); expect(Math.abs(at[1])).toBeLessThan(1.02) }
      expect(act.long).toBeGreaterThan(0.9)
    }
  })

  it('waits for the first touch while it is learnt; later the light goes out by itself', () => {
    expect(step(createSilks(1), 20)).toEqual([])
    const act = createSilks(1)
    act.begin('rush', 1, 4)
    expect(step(act, 15)).toContain('miss')
  })

  it('does not move for a finger beside the light, nor for a mouse that is not pressed', () => {
    const act = createSilks(1)
    onWay(act, 0.3, at)
    act.input({ kind: 'move', x: at[0], y: at[1] }); step(act, 0.3)
    expect(act.gone).toBe(0)
    onWay(act, 0.2, at)
    act.input({ kind: 'down', x: at[0], y: at[1] - 0.6 }); step(act, 0.3)
    expect(act.gone).toBe(0)
  })

  it('cannot be cut short from the beginning to the end', () => {
    const act = createSilks(1)
    act.begin('rush', 1, 3)
    onWay(act, 0, at); act.input({ kind: 'down', x: at[0], y: at[1] }); step(act, 0.1)
    onWay(act, act.long, at); act.input({ kind: 'move', x: at[0], y: at[1] }); step(act, 0.5)
    expect(act.gone).toBeLessThan(act.long * 0.5)
  })

  it('holds on where it is while the finger is up, and goes on from there', () => {
    const act = createSilks(1)
    follow(act, 0.7)
    const { gone } = act
    act.input({ kind: 'up', x: 0, y: 0 }); step(act, 0.5)
    expect(act.gone).toBeCloseTo(gone, 5)
    follow(act, 0.3)
    expect(act.gone).toBeGreaterThan(gone)
  })

  it('goes with the arrow keys as well', () => {
    const act = createSilks(1), told: Told[] = []
    const ahead: [number, number] = [0, 0]
    step(act, 8, told, () => {
      if (told.length) return
      onWay(act, act.gone, at); onWay(act, Math.min(act.long, act.gone + 0.12), ahead)
      const way = (d: number) => Math.abs(d) > 0.045 ? Math.sign(d) : 0
      act.input({ kind: 'key', x: way(ahead[0] - at[0]), y: way(ahead[1] - at[1]) })
    })
    expect(told).toContain('bulb')
  })

  it('ends by the same rule with the longest light of all', () => {
    const act = createSilks(1)
    act.begin('rush', 1, 8)
    const { long } = act
    act.begin('breath', 1, 9)
    expect(act.long).toBeGreaterThan(long)
    expect(follow(act, 9)).toContain('won')
    const slow = createSilks(1)
    slow.begin('breath', 1, 9)
    expect(follow(slow, 20, 0.3)).toContain('miss')
  })
})
