// The rules of the ninth night: the giant bubble, the rabbits in the hats, the rings for the giraffe.
import { describe, expect, it } from 'vitest'
import { createBubble } from './bubble'
import { createGiraffe } from './giraffe'
import { createRabbits, holes } from './rabbits'
import type { Act, Told } from './show'

const dt = 1 / 60
const heard = (act: Act, seconds: number) => { const all: Told[] = []; for (let i = 0; i < seconds * 60; i++) act.step(dt, (t) => all.push(t)); return all }

describe('the giant bubble', () => {
  const blow = (act: ReturnType<typeof createBubble>, upTo: number) => { const all: Told[] = []; act.input({ kind: 'down', x: 0 }); for (let i = 0; i < 600 && act.size < upTo; i++) act.step(dt, (t) => all.push(t)); act.input({ kind: 'up', x: 0 }); return [...all, ...heard(act, 1.5)] }
  it('grows while the finger is down, and is good when let go as it fills the ring', () => {
    const act = createBubble(2)
    act.begin('learn', 1, 0)
    expect(heard(act, 3)).toEqual([])
    expect(act.size).toBe(0)
    expect(blow(act, act.target)).toEqual(['good', 'bulb'])
  })
  it('only shrinks back when let go too soon, and bursts when blown past the ring', () => {
    const act = createBubble(2)
    act.begin('rush', 1, 3)
    expect(blow(act, act.target - act.gap - 0.1)).toEqual([])
    expect(act.size).toBe(0)
    expect(blow(act, 9)).toEqual(['miss'])
  })
  it('changes the ring, tightens it, and asks for three in a row at the end', () => {
    const act = createBubble(2)
    act.begin('learn', 1, 0)
    const easy = act.gap
    act.begin('breath', 1, 9)
    expect(act.gap).toBeLessThan(easy)
    const sizes = new Set<number>()
    const all = [0, 1, 2].flatMap(() => { sizes.add(act.target); return blow(act, act.target) })
    expect(all.filter((t) => t !== 'good')).toEqual(['won'])
    expect(sizes.size).toBeGreaterThan(1)
  })
  it('lets the bubble go, unharmed, when the phone takes the touch away', () => {
    const act = createBubble(2)
    act.begin('rush', 1, 3)
    act.input({ kind: 'down', x: 0 }); heard(act, 0.3)
    act.input({ kind: 'cancel', x: 0 })
    expect(heard(act, 3)).toEqual([])
    expect(act.size).toBe(0)
  })
})

describe('the rabbits in the hats', () => {
  const tap = (act: ReturnType<typeof createRabbits>, hole: number) => { act.input({ kind: 'down', x: holes[hole][0], y: holes[hole][1] }); return heard(act, dt) }
  const out = (act: ReturnType<typeof createRabbits>, raven: boolean) => { for (let i = 0; i < 900; i++) { const p = act.pops.find((p) => p.raven === raven && p.caught < 0 && act.clock >= p.from); if (p) return p; act.step(dt, () => {}) } return null }
  it('gives a bulb for a rabbit that is tapped while it looks out, and waits while one learns', () => {
    const act = createRabbits(4)
    act.begin('learn', 1, 0)
    const rabbit = out(act, false)!
    expect(heard(act, 20)).toEqual([])
    expect(tap(act, rabbit.hole)).toEqual(['good', 'bulb'])
    expect(tap(act, rabbit.hole)).toEqual([])
  })
  it('is lost when a rabbit goes back untouched, or a raven is tapped; an empty hat costs nothing', () => {
    const act = createRabbits(4)
    act.begin('rush', 1, 3)
    out(act, false)
    expect(tap(act, holes.findIndex((_, i) => !act.pops.some((p) => p.hole === i)))).toEqual([])
    expect(heard(act, 4)).toContain('miss')
    act.begin('rush', 1, 6)
    // Two rabbits are caught while waiting for the third out, which is a raven.
    for (let i = 0; i < 900 && !act.pops.some((p) => p.raven); i++) { const p = act.pops.find((p) => !p.raven && p.caught < 0); if (p) tap(act, p.hole); else act.step(dt, () => {}) }
    const raven = out(act, true)!
    expect(tap(act, raven.hole)).toEqual(['miss'])
  })
  it('is won after five quick rabbits, and can be played with the arrows and the space bar', () => {
    const act = createRabbits(4), all: Told[] = []
    act.begin('breath', 1, 9)
    for (let i = 0; i < 2000 && !all.includes('won'); i++) {
      const p = act.pops.find((p) => !p.raven && p.caught < 0 && act.clock >= p.from)
      if (p && i % 6 === 0) {
        const [col, row] = [p.hole % 3, Math.floor(p.hole / 3)], [at, up] = [act.cursor % 3, Math.floor(act.cursor / 3)]
        act.input(col !== at ? { kind: 'key', x: Math.sign(col - at), y: 0 } : row !== up ? { kind: 'key', x: 0, y: row < up ? 1 : -1 } : { kind: 'key', x: 0, y: 0 })
      }
      act.step(dt, (t) => all.push(t))
    }
    expect(all.filter((t) => t === 'good')).toHaveLength(4)
    expect(all.at(-1)).toBe('won')
  })
})

describe('the rings for the giraffe', () => {
  const throwAt = (act: ReturnType<typeof createGiraffe>, x: number, y: number) => { act.input({ kind: 'down', x, y }); act.step(dt, () => {}); act.input({ kind: 'up', x, y }); return heard(act, 1.6) }
  it('throws to where the finger is let go, and scores on the head', () => {
    const act = createGiraffe(3)
    act.begin('learn', 1, 0)
    expect(heard(act, 10)).toEqual([])
    expect(throwAt(act, act.headX, act.headY)).toEqual(['good', 'bulb'])
  })
  it('loses nothing while learning, and the ring later', () => {
    const act = createGiraffe(3)
    act.begin('learn', 1, 0)
    expect(throwAt(act, act.headX + 0.6, act.headY)).toEqual(['near'])
    act.begin('rush', 1, 3)
    expect(throwAt(act, -act.headX || 0.8, -0.3)).toEqual(['miss'])
  })
  it('stands still to learn, then sways, so that one throws ahead of it', () => {
    const act = createGiraffe(3), moved = (part: 'learn' | 'rush' | 'breath', bulbs: number) => { act.begin(part, 1, bulbs); const was = act.headX; heard(act, 0.7); return Math.abs(act.headX - was) }
    expect(moved('learn', 0)).toBe(0)
    expect(moved('rush', 4)).toBeGreaterThan(0.05)
    act.begin('rush', 1, 4)
    const [x, y] = act.where(act.flight)
    expect(throwAt(act, x, y)).toContain('good')
  })
  it('does not throw a touch that the phone took away, and takes the keys', () => {
    const act = createGiraffe(3)
    act.begin('rush', 1, 3)
    act.input({ kind: 'down', x: 0, y: 0 }); act.input({ kind: 'cancel', x: 0, y: 0 })
    expect(heard(act, 2)).toEqual([])
    act.input({ kind: 'key', x: 1 }); heard(act, 0.3); act.input({ kind: 'key', x: 0 })
    expect(act.aiming).toBe(true)
    act.input({ kind: 'key', x: 0, y: 0 })
    expect(act.thrown).toBeGreaterThanOrEqual(0)
  })
})
