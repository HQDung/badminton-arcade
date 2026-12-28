// The rules of the sixth night: the wheel of balloons, the human cannonball, and the penguins on the trampoline.
import { describe, expect, it } from 'vitest'
import { createCannon, fireNow } from './cannon'
import { createPenguins, nextLanding } from './penguins'
import { createShow, inputShow, stepShow, type Act, type Input, type Show, type Told } from './show'
import { createWheel, throwNow } from './wheel'

const dt = 1 / 60
/** Whatever the player decides reaches the act a tenth of a second later. */
function perform<A extends Act>(act: A, decide: (s: Show<A>, send: (input: Input) => void) => void, most = 150) {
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
const fine = ({ s, time }: { s: Show; time: number }) => { expect(s.phase).toBe('won'); expect(s.falls).toBeLessThan(3); expect(time).toBeGreaterThan(20); expect(time).toBeLessThan(110) }
const parts = [['learn', 0], ['rush', 3], ['rush', 7], ['breath', 9]] as const
/** A tap whenever the light says so, and one that never stops tapping. */
const eager = <A extends Act>(now: (act: A) => boolean) => { let wait = 0; return ({ act }: Show<A>, send: (input: Input) => void) => { wait -= dt; if (now(act) && wait < 0) { send({ kind: 'down', x: 0 }); wait = 0.35 } } }
const wild = () => { let n = 0; return (_: unknown, send: (input: Input) => void) => { if (n++ % 11 === 0) send({ kind: 'down', x: 0 }) } }

describe('the wheel of balloons', () => {
  it('pops the balloon that comes by when the throw arrives', () => {
    const act = createWheel(3)
    act.begin('learn', 1, 0)
    for (let i = 0; i < 900 && !throwNow(act); i++) act.step(dt, () => {})
    act.input({ kind: 'down', x: 0 })
    expect(heard(act, 1.2)).toEqual(['good', 'bulb'])
  })
  it('sticks to the wood without harm while it is learnt, and comes back later on', () => {
    const act = createWheel(3), beside = () => { for (let i = 0; i < 900 && (throwNow(act) || i < 5); i++) act.step(dt, () => {}); act.input({ kind: 'down', x: 0 }); return heard(act, 0.5)[0] }
    act.begin('learn', 1, 0)
    expect(beside()).toBe('near')
    act.begin('rush', 1, 3)
    expect(beside()).toBe('miss')
  })
  it('hangs more balloons later on, well apart', () => {
    const act = createWheel(3)
    expect(parts.map(([part, bulbs]) => {
      act.begin(part, 1, bulbs)
      act.balloons.forEach((a, i) => act.balloons.forEach((b, k) => { if (i !== k) expect(Math.abs(Math.atan2(Math.sin(a.at - b.at), Math.cos(a.at - b.at)))).toBeGreaterThan(0.7) }))
      return act.balloons.length
    })).toEqual([1, 2, 2, 5])
  })
  it('is passed by a late hand, and not by throwing all the time', () => {
    for (const seed of [1, 2, 3, 4]) { fine(perform(createWheel(seed), eager(throwNow))); expect(perform(createWheel(seed), wild(), 60).s.falls).toBeGreaterThan(2) }
  })
})

describe('the human cannonball', () => {
  it('flies through the ring when fired while the arc of light runs through it', () => {
    const act = createCannon(2)
    act.begin('learn', 1, 0)
    for (let i = 0; i < 900 && !fireNow(act); i++) act.step(dt, () => {})
    act.input({ kind: 'down', x: 0 })
    expect(act.flown).toBe(0)
    expect(heard(act, 2)[0]).toBe('bulb')
  })
  it('flies past it at any other time, and never fires by itself', () => {
    const act = createCannon(2)
    act.begin('rush', 1, 3)
    expect(heard(act, 10)).toEqual([])
    for (let i = 0; i < 900 && Math.abs(act.aim - act.target) < act.gap * 1.1; i++) act.step(dt, () => {})
    act.input({ kind: 'down', x: 0 })
    expect(heard(act, 2)[0]).toBe('miss')
  })
  it('needs three flights for the last bulb', () => {
    const act = createCannon(2)
    expect(parts.map(([part, bulbs]) => { act.begin(part, 1, bulbs); return act.more })).toEqual([1, 1, 1, 3])
  })
  it('is passed by a late hand, and not by firing all the time', () => {
    for (const seed of [1, 2, 3, 4]) { fine(perform(createCannon(seed), eager(fireNow))); expect(perform(createCannon(seed), wild(), 60).s.falls).toBeGreaterThan(2) }
  })
})

describe('the penguins on the trampoline', () => {
  it('bounces a penguin across to the pool when the cloth is under it each time', () => {
    const act = createPenguins(2)
    act.begin('learn', 1, 0)
    const all: Told[] = []
    for (let i = 0; i < 900 && !all.includes('bulb'); i++) { const next = nextLanding(act); if (next) act.input({ kind: 'move', x: next.x }); act.step(dt, (t) => all.push(t)) }
    expect(all.filter((t) => t === 'good').length).toBe(3)
    expect(all.at(-1)).toBe('bulb')
  })
  it('lets it land on its belly when nobody is there', () => {
    const act = createPenguins(2)
    act.begin('learn', 1, 0)
    act.input({ kind: 'move', x: 1 })
    expect(heard(act, 6)[0]).toBe('miss')
  })
  it('never lets two come down at once, nor farther apart than one can run', () => {
    const act = createPenguins(2)
    for (const [part, bulbs] of parts) {
      act.begin(part, 1, bulbs)
      const all = act.birds.flatMap(({ from }) => [1, 2, 3].map((k) => ({ at: from + k * act.hop, x: act.spots[k - 1] }))).sort((a, b) => a.at - b.at)
      all.forEach(({ at, x }, i) => { if (i) expect((at - all[i - 1].at) / Math.max(0.3, Math.abs(x - all[i - 1].x))).toBeGreaterThan(0.5) })
    }
    expect(parts.map(([part, bulbs]) => { act.begin(part, 1, bulbs); return act.birds.length })).toEqual([1, 2, 2, 4])
  })
  it('is passed by a late finger and by the keys', () => {
    for (const seed of [1, 2, 3, 4]) for (const keys of [false, true]) fine(perform(createPenguins(seed), ({ act }, send) => {
      const next = nextLanding(act)
      if (!next) return
      if (!keys) send({ kind: 'move', x: next.x })
      else send({ kind: 'key', x: Math.abs(next.x - act.at) < 0.1 ? 0 : Math.sign(next.x - act.at) })
    }))
  })
})
