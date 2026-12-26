// The rules of the seventh night: the sea lion band, the sleeping lion, and the strongman.
import { describe, expect, it } from 'vitest'
import { createLion, walkNow, type Lion } from './lion'
import { createSeals, seatAt, type Seals } from './seals'
import { createShow, inputShow, stepShow, type Act, type Input, type Show, type Told } from './show'
import { createStrong, type Strong } from './strong'

const dt = 1 / 60
/** Whatever the player decides reaches the act a tenth of a second later. */
function perform<A extends Act>(act: A, decide: (s: Show<A>, send: (input: Input) => void) => void, most = 170) {
  const s = createShow(act), later: { at: number; input: Input }[] = []
  let time = 0
  while (s.phase !== 'won' && time < most) {
    if (s.phase === 'play') decide(s, (input) => later.push({ at: time + 0.1, input }))
    while (later.length && later[0].at <= time) inputShow(s, later.shift()!.input)
    stepShow(s, dt); time += dt
  }
  return { s, time }
}
const heard = (act: Act, seconds: number) => { const all: Told[] = []; for (let i = 0; i < seconds * 60; i++) act.step(dt, (t) => all.push(t)); return all }
const fine = ({ s, time }: { s: Show; time: number }) => { expect(s.phase).toBe('won'); expect(s.falls).toBe(0); expect(time).toBeGreaterThan(20); expect(time).toBeLessThan(120) }
const until = (act: Act, there: () => boolean) => { for (let i = 0; i < 3000 && !there(); i++) act.step(dt, () => {}); expect(there()).toBe(true) }
const tap = (x = 0): Input => ({ kind: 'down', x })

describe('the sea lion band', () => {
  const answered = (act: Seals) => until(act, () => act.stage === 'answer')
  it('plays its tune first, one sea lion at a time, and then waits as long as it takes', () => {
    const act = createSeals(4), lit: number[] = []
    act.begin('rush', 1, 6)
    let at = act.litAt
    while (act.stage === 'show') { act.step(dt, () => {}); if (act.litAt !== at) { at = act.litAt; lit.push(act.lit) } }
    expect(lit).toEqual(act.order)
    expect(lit).toHaveLength(4)
    expect(heard(act, 30)).toEqual([])
    expect(act.stage).toBe('answer')
  })
  it('lights a bulb for the same tune, by finger and by key', () => {
    for (const where of [(i: number) => seatAt(i), (i: number) => i - 1]) {
      const act = createSeals(2)
      act.begin('rush', 1, 3)
      answered(act)
      const told: Told[] = []
      for (const i of [...act.order]) { act.input(tap(where(i))); told.push(...heard(act, 0.1)) }
      told.push(...heard(act, 1))
      expect(told).toEqual([...act.order.slice(0, 0), 'good', 'good', 'good', 'bulb'])
    }
  })
  it('plays the same tune again after a mistake while it is learnt, and falls later on', () => {
    const act = createSeals(2), wrong = () => act.input(tap(seatAt((act.order[0] + 1) % 3)))
    act.begin('learn', 1, 0); answered(act)
    const tune = [...act.order]
    wrong()
    expect(heard(act, 0.1)).toEqual(['near'])
    expect(act.stage).toBe('show'); expect(act.order).toEqual(tune)
    act.begin('rush', 1, 3); answered(act); wrong()
    expect(heard(act, 1)).toEqual(['miss'])
  })
  it('answers a touch during the tune without counting it', () => {
    const act = createSeals(2)
    act.begin('rush', 1, 3)
    act.input(tap(seatAt(2)))
    expect(act.poked).toBe(2)
    expect(heard(act, 0.2)).toEqual([])
  })
  it('gets longer towards the end', () => {
    const long = ([part, bulbs]: readonly ['learn' | 'rush' | 'breath', number]) => { const act = createSeals(1); act.begin(part, 1, bulbs); return act.order.length }
    expect(([['learn', 0], ['learn', 1], ['rush', 3], ['rush', 7], ['breath', 9]] as const).map(long)).toEqual([1, 2, 3, 4, 5])
  })
  it('can be passed by listening, and not by tapping one of them', () => {
    let wait = 0
    fine(perform(createSeals(5), ({ act }, send) => { wait -= dt; if (act.stage === 'answer' && wait < 0) { send(tap(seatAt(act.order[act.at]))); wait = 0.4 } }))
    let n = 0
    expect(perform(createSeals(5), (_, send) => { if (n++ % 20 === 0) send(tap(0)) }).s.phase).not.toBe('won')
  })
})

describe('the sleeping lion', () => {
  const careful = () => { let held = false; return ({ act }: Show<Lion>, send: (input: Input) => void) => { const go = walkNow(act); if (go !== held) { held = go; send({ kind: go ? 'down' : 'up', x: 0 }) } } }
  it('goes on tiptoe only while held', () => {
    const act = createLion(1)
    act.begin('learn', 1, 0)
    heard(act, 1); expect(act.at).toBe(0)
    act.input(tap()); heard(act, 0.3)
    const got = act.at
    expect(got).toBeGreaterThan(0)
    act.input({ kind: 'up', x: 0 }); heard(act, 1)
    expect(act.at).toBeCloseTo(got, 5)
  })
  it('stirs before it opens its eyes, long enough to stand still', () => {
    for (const [part, bulbs] of [['learn', 0], ['rush', 3], ['rush', 8], ['breath', 9]] as const) {
      const act = createLion(3)
      act.begin(part, 1, bulbs); act.input(tap())
      until(act, () => act.eye === 'stir')
      let warned = 0
      act.input({ kind: 'up', x: 0 })
      while (act.eye === 'stir') { act.step(dt, () => {}); warned += dt }
      expect(warned).toBeGreaterThan(0.5)
      expect(act.eye).toBe('open')
      expect(heard(act, 3)).toEqual([])
      expect(act.eye).toBe('sleep')
    }
  })
  it('sends whoever walks on under its eyes back while it is learnt, and catches them later on', () => {
    const walkOn = (part: 'learn' | 'rush') => { const act = createLion(3); act.begin(part, 1, part === 'learn' ? 0 : 3); act.input(tap()); let first: Told | null = null; for (let i = 0; i < 900 && !first; i++) act.step(dt, (t) => { first ??= t }); return { first, act } }
    const learnt = walkOn('learn')
    expect(learnt.first).toBe('near'); expect(learnt.act.stage).toBe('back')
    expect(walkOn('rush').first).toBe('miss')
  })
  it('counts a touch the phone took away as standing still', () => {
    const act = createLion(1)
    act.begin('rush', 1, 3); act.input(tap()); heard(act, 0.2); act.input({ kind: 'cancel', x: 0 })
    const got = act.at
    heard(act, 0.5)
    expect(act.at).toBe(got)
  })
  it('can be passed with care, and never by just holding on', () => {
    for (const seed of [1, 2, 3]) fine(perform(createLion(seed), careful()))
    let n = 0
    expect(perform(createLion(2), (_, send) => { if (n++ % 10 === 0) send(tap()) }).s.phase).not.toBe('won')
  })
})

describe('the strongman', () => {
  const tapping = (every: number) => { let wait = 0; return (_: Show<Strong>, send: (input: Input) => void) => { wait -= dt; if (wait < 0) { wait = every; send(tap()) } } }
  it('goes up with each tap and sinks a little between', () => {
    const act = createStrong()
    act.begin('rush', 1, 3)
    act.input(tap()); act.step(dt, () => {})
    const up = act.lift
    expect(up).toBeGreaterThan(0.05)
    heard(act, 0.2)
    expect(act.lift).toBeLessThan(up)
  })
  it('never falls while it is learnt, but gets tired later on', () => {
    const act = createStrong()
    act.begin('learn', 1, 0)
    expect(heard(act, 40)).toEqual([])
    act.begin('rush', 1, 3)
    expect(heard(act, 20)[0]).toBe('miss')
  })
  it('counts one tap at a time, not two in the same moment', () => {
    const once = createStrong(), twice = createStrong()
    for (const act of [once, twice]) act.begin('rush', 1, 3)
    once.input(tap()); twice.input(tap()); twice.input(tap())
    once.step(dt, () => {}); twice.step(dt, () => {})
    expect(twice.lift).toBe(once.lift)
  })
  it('can be passed with four taps a second, and not with two', () => {
    fine(perform(createStrong(), tapping(0.25)))
    expect(perform(createStrong(), tapping(0.5)).s.phase).not.toBe('won')
  })
})
