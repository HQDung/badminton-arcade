// The rules of the fifth night: the monkey and the rings, the elephant and the fire, the lady in the air.
import { describe, expect, it } from 'vitest'
import { createElephant } from './elephant'
import { createLady, nextRing } from './lady'
import { createMonkey, jumpNow } from './monkey'
import { createShow, inputShow, stepShow, type Act, type Input, type Show, type Told } from './show'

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

describe('the monkey on the ball', () => {
  it('jumps through a ring when told in time, and wears it round the neck when not', () => {
    const act = createMonkey(3)
    act.begin('learn', 1, 0)
    for (let i = 0; i < 600 && !jumpNow(act); i++) act.step(dt, () => {})
    act.input({ kind: 'down', x: 0 })
    expect(heard(act, 1.2)[0]).toBe('bulb')
    act.begin('learn', 1, 1)
    expect(heard(act, 6)[0]).toBe('miss')
  })
  it('lands and can jump again after a jump that was too early', () => {
    const act = createMonkey(3)
    act.begin('learn', 1, 0)
    act.input({ kind: 'down', x: 0 }); act.step(dt, () => {})
    expect(act.height).toBeGreaterThan(0)
    heard(act, 0.9)
    expect(act.height).toBe(0)
  })
  it('sends more rings in one go later on, each far enough from the last to be jumped by itself', () => {
    const act = createMonkey(3)
    expect(([['learn', 0], ['rush', 3], ['rush', 7], ['breath', 9]] as const).map(([part, bulbs]) => {
      act.begin(part, 1, bulbs)
      for (let i = 0; i < 200 && !act.rings.length; i++) act.step(dt, () => {})
      act.rings.forEach(({ at }, i) => { if (i) expect(at - act.rings[i - 1].at).toBeGreaterThan(0.75) })
      return act.rings.length
    })).toEqual([1, 2, 3, 6])
  })
  it('is passed by a late hand, and not by tapping all the time', () => {
    for (const seed of [1, 2, 3, 4]) {
      let wait = 0
      fine(perform(createMonkey(seed), ({ act }, send) => { wait -= dt; if (jumpNow(act) && wait < 0) { send({ kind: 'down', x: 0 }); wait = 0.3 } }))
      let n = 0
      expect(perform(createMonkey(seed), (_, send) => { if (n++ % 6 === 0) send({ kind: 'down', x: 0 }) }, 60).s.falls).toBeGreaterThan(2)
    }
  })
})

describe('the elephant and the fire', () => {
  it('puts a torch out when the water stays on it, and only then', () => {
    const act = createElephant(2)
    act.begin('learn', 1, 0)
    expect(heard(act, 8)).toEqual([])
    act.input({ kind: 'move', x: act.fires[0].x })
    expect(heard(act, 2.4)).toEqual(['good', 'bulb'])
  })
  it('lights more torches later on, never one on top of the other, and they burst when left alone', () => {
    const act = createElephant(2)
    expect(([['learn', 0], ['rush', 3], ['rush', 7], ['breath', 9]] as const).map(([part, bulbs]) => {
      act.begin(part, 1, bulbs)
      const xs = act.fires.map(({ x }) => x).sort((a, b) => a - b)
      xs.forEach((x, i) => { expect(Math.abs(x)).toBeLessThanOrEqual(1); if (i) expect(x - xs[i - 1]).toBeGreaterThan(0.4) })
      return act.fires.length
    })).toEqual([1, 2, 3, 4])
    // The water points at the middle, where nothing burns.
    act.fires.forEach((fire, i) => { fire.x = i % 2 ? 0.9 : -0.9 })
    act.input({ kind: 'move', x: 0 })
    expect(heard(act, 20).slice(0, 2)).toEqual(['near', 'miss'])
  })
  it('is passed by a finger and by the keys', () => {
    for (const seed of [1, 2, 3, 4]) for (const keys of [false, true]) {
      fine(perform(createElephant(seed), ({ act }, send) => {
        const fire = act.fires.filter(({ heat }) => heat > 0).sort((a, b) => a.left - b.left || Math.abs(a.x - act.aim) - Math.abs(b.x - act.aim))[0]
        if (!fire) return
        if (!keys) send({ kind: 'move', x: fire.x })
        else send({ kind: 'key', x: Math.abs(fire.x - act.aim) < 0.12 ? 0 : Math.sign(fire.x - act.aim) })
      }))
    }
  })
})

describe('the lady in the air', () => {
  it('rises while held and sinks when let go, and never leaves the stage', () => {
    const act = createLady(4)
    act.begin('learn', 1, 0)
    const start = act.y
    act.input({ kind: 'down', x: 0 }); heard(act, 0.5)
    expect(act.y).toBeGreaterThan(start)
    act.input({ kind: 'up', x: 0 }); heard(act, 1.2)
    expect(act.y).toBeLessThan(start + 0.3)
    act.input({ kind: 'down', x: 0 }); heard(act, 4)
    expect(act.y).toBeLessThanOrEqual(1)
  })
  it('lets a ring pass by once more while it is learnt, and drops her onto the pillows later', () => {
    const act = createLady(4), away = () => { for (let i = 0; i < 900; i++) { const ring = nextRing(act); act.input({ kind: ring && ring.y > 0.5 ? 'up' : 'down', x: 0 }); let said: Told | undefined; act.step(dt, (t) => { said = t }); if (said) return said } return null }
    act.begin('learn', 1, 0)
    expect(away()).toBe('near')
    act.begin('rush', 1, 3)
    expect(away()).toBe('miss')
  })
  it('is passed by a late hand, and never by doing nothing', () => {
    for (const seed of [1, 2, 3, 4, 5]) {
      let held = false
      fine(perform(createLady(seed), ({ act }, send) => {
        const ring = nextRing(act), want = !!ring && act.y + act.speed * 0.2 < ring.y
        if (want !== held) { held = want; send({ kind: held ? 'down' : 'up', x: 0 }) }
      }))
      expect(perform(createLady(seed), () => {}, 60).s.bulbs).toBeLessThan(4)
    }
  })
})
