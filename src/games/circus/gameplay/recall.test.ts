// What the player is told while an act is one to remember: look, or do it now, and how long the pattern is.
import { describe, expect, it } from 'vitest'
import { createHats } from './hats'
import { createHoops } from './hoops'
import { createJuggling } from './juggling'
import { recallOf } from './recall'
import { createSeals, seatAt } from './seals'
import { ways } from './seesaw'
import type { Act } from './show'

const dt = 1 / 60
const until = (act: Act, done: () => boolean) => { for (let i = 0; i < 1200 && !done(); i++) act.step(dt, () => {}) }

describe('what to remember', () => {
  it('counts the rings as they are shown, and again as they are touched', () => {
    const act = createHoops(1)
    act.begin('learn', 1, 0)
    expect(recallOf('hoops', act)).toEqual({ doing: false, total: 2, done: 0 })
    until(act, () => act.lit >= 0)
    expect(recallOf('hoops', act)).toEqual({ doing: false, total: 2, done: 1 })
    until(act, () => act.phase === 'play')
    expect(recallOf('hoops', act)).toEqual({ doing: true, total: 2, done: 0 })
    const [x, y] = ways[act.song[0]]
    act.input({ kind: 'key', x, y }); act.step(dt, () => {})
    expect(recallOf('hoops', act)).toEqual({ doing: true, total: 2, done: 1 })
  })
  it('does the same for the tune of the sea lions', () => {
    const act = createSeals(1)
    act.begin('learn', 1, 1)
    expect(recallOf('seals', act)).toEqual({ doing: false, total: 2, done: 0 })
    until(act, () => act.stage === 'answer')
    act.input({ kind: 'down', x: seatAt(act.order[0]) }); act.step(dt, () => {})
    expect(recallOf('seals', act)).toEqual({ doing: true, total: 2, done: 1 })
  })
  it('says to look while the hats move, and to choose once they stand', () => {
    const act = createHats(1)
    act.begin('learn', 1, 0)
    expect(recallOf('hats', act)).toEqual({ doing: false, total: 0, done: 0 })
    until(act, () => act.stage === 'choose')
    expect(recallOf('hats', act)).toEqual({ doing: true, total: 0, done: 0 })
  })
  it('says nothing for an act with nothing to remember', () => {
    expect(recallOf('juggling', createJuggling())).toBeNull()
  })
})
