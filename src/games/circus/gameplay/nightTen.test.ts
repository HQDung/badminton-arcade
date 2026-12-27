// The rules of the tenth night: the magic cards, the drums of the panda, the mirrors that lead the light.
import { describe, expect, it } from 'vitest'
import { createBeams, lit, traced, type Beams } from './beams'
import { createDrums, sides, type Drums } from './drums'
import { createPairs, spotOf, type Pairs } from './pairs'
import { createShow, stepShow, type Act, type Show, type Told } from './show'

const dt = 1 / 60
function perform<A extends Act>(act: A, play: (s: Show<A>) => void, most = 150) {
  const s = createShow(act)
  let time = 0
  while (s.phase !== 'won' && time < most) { if (s.phase === 'play') play(s); stepShow(s, dt); time += dt }
  return { s, time }
}
const heard = (act: Act, seconds: number) => { const all: Told[] = []; for (let i = 0; i < seconds * 60; i++) act.step(dt, (t) => all.push(t)); return all }
const until = (act: Act, done: () => boolean) => { for (let i = 0; i < 1800 && !done(); i++) act.step(dt, () => {}) }

const turnUp = (act: Pairs, card: number) => { const [x, y] = spotOf(act, card); act.input({ kind: 'down', x, y }) }
const mate = (act: Pairs, card: number) => act.cards.findIndex((c, i) => i !== card && c.face === act.cards[card].face)
const other = (act: Pairs, card: number) => act.cards.findIndex((c) => !c.got && c.face !== act.cards[card].face)
describe('the magic cards', () => {
  it('shows every face first, and takes no card until they are turned down', () => {
    const act = createPairs(2)
    act.begin('learn', 1, 0)
    expect(act.cards).toHaveLength(6)
    expect(act.stage).toBe('peek')
    turnUp(act, 0); expect(act.open).toEqual([])
    until(act, () => act.stage === 'pick')
    turnUp(act, 0); expect(act.open).toEqual([0])
  })
  it('lights a bulb for two alike, and keeps them', () => {
    const act = createPairs(2)
    act.begin('learn', 1, 0)
    until(act, () => act.stage === 'pick')
    turnUp(act, 0); turnUp(act, mate(act, 0))
    expect(heard(act, 1)).toEqual(['bulb'])
    expect(act.cards[0].got).toBe(true)
  })
  it('turns two unlike down again; the third time after learning is a fall', () => {
    const act = createPairs(2)
    act.begin('rush', 1, 3)
    until(act, () => act.stage === 'pick')
    const all: Told[] = []
    for (let n = 0; n < 3; n++) { turnUp(act, 0); turnUp(act, other(act, 0)); all.push(...heard(act, 1.2)) }
    expect(all).toEqual(['near', 'near', 'miss'])
  })
  it('is done for one who remembers', () => {
    let wait = 0
    const { s, time } = perform(createPairs(5), ({ act }) => {
      if (act.stage !== 'pick' || (wait -= dt) > 0) return
      const card = act.open.length ? mate(act, act.open[0]) : act.cards.findIndex((c) => !c.got)
      turnUp(act, card); wait = 0.3
    })
    expect(s.phase).toBe('won'); expect(s.falls).toBe(0); expect(time).toBeLessThan(90)
  })
})

const beat = (act: Drums) => act.notes.find((n) => n.hit < 0 && Math.abs(act.clock - n.at) < 0.06)
describe('the drums of the panda', () => {
  it('hears a beat on the drum the note has reached', () => {
    const act = createDrums(3)
    act.begin('learn', 1, 0)
    until(act, () => !!beat(act))
    const note = beat(act)!
    act.input({ kind: 'down', x: sides[note.side] })
    expect(heard(act, 0.05)).toEqual(['good'])
    expect(note.hit).toBeGreaterThan(0)
  })
  it('counts a note let by, and a drum struck for nothing: harmless while learning, a fall after', () => {
    for (const [part, told] of [['learn', 'near'], ['rush', 'miss']] as const) {
      const act = createDrums(3)
      act.begin(part, 1, 3)
      expect(heard(act, 5)[0]).toBe(told)
      const empty = createDrums(3)
      empty.begin(part, 1, 3)
      empty.input({ kind: 'down', x: -0.5 })
      expect(heard(empty, 0.05)).toEqual([told])
    }
  })
  it('is played through by one with a fair ear', () => {
    const { s, time } = perform(createDrums(3), ({ act }) => { const n = beat(act); if (n) act.input({ kind: 'down', x: sides[n.side] }) })
    expect(s.phase).toBe('won'); expect(s.falls).toBe(0); expect(time).toBeGreaterThan(20); expect(time).toBeLessThan(60)
  })
  it('is not played by drumming on both all the time', () => {
    let n = 0
    const { s } = perform(createDrums(3), ({ act }) => { if (n++ % 6 === 0) act.input({ kind: 'down', x: sides[n % 2] }) }, 60)
    expect(s.phase).not.toBe('won')
  })
})

/** The first mirror on the way of the light that stands wrong. */
const wrong = (act: Beams) => act.mirrors.findIndex((m) => m.need !== null && m.lean !== m.need)
const tapOn = (act: Beams, i: number) => { const [x, y] = act.spot(act.mirrors[i].cell); act.input({ kind: 'down', x, y }) }
describe('the mirrors that lead the light', () => {
  it('never sets a board that is lit already, and lights it once every mirror on the way stands right', () => {
    for (let seed = 1; seed < 30; seed++) for (const [part, bulbs] of [['learn', 0], ['rush', 3], ['breath', 9]] as const) {
      const act = createBeams(seed)
      act.begin(part, 1, bulbs)
      expect(lit(act)).toBe(false)
      for (let i = wrong(act); i >= 0; i = wrong(act)) { tapOn(act, i); act.step(dt, () => {}) }
      expect(lit(act)).toBe(true)
      expect(traced(act).length).toBeGreaterThan(1)
    }
  })
  it('turns a mirror at a tap on it', () => {
    const act = createBeams(4)
    act.begin('learn', 1, 0)
    const before = act.mirrors[0].lean
    tapOn(act, 0); act.step(dt, () => {})
    expect(act.mirrors[0].lean).not.toBe(before)
  })
  it('waits while one learns, and burns out after that', () => {
    const learn = createBeams(4)
    learn.begin('learn', 1, 0)
    expect(heard(learn, 40)).toEqual([])
    const act = createBeams(4)
    act.begin('rush', 1, 3)
    expect(heard(act, 16)).toEqual(['miss'])
  })
  it('is solved by one who thinks a moment before each tap', () => {
    let wait = 1
    const { s, time } = perform(createBeams(6), ({ act }) => {
      if ((wait -= dt) > 0 || act.solvedAt >= 0) return
      const i = wrong(act)
      if (i >= 0) { tapOn(act, i); wait = 0.8 }
    })
    expect(s.phase).toBe('won'); expect(s.falls).toBe(0); expect(time).toBeLessThan(90)
  })
})
