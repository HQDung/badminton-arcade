// The rules of the fourth night: the chest with its locks, the ball of steel, the rings of light.
import { describe, expect, it } from 'vitest'
import { createChest, gapTo } from './chest'
import { createGlobe, way, type Globe } from './globe'
import { createHoops } from './hoops'
import { createShow, inputShow, stepShow, type Act, type Show, type Told } from './show'

const dt = 1 / 60
/** Plays an act to its end; `play` is asked before every step and answers late, as a hand does. */
function perform<A extends Act>(act: A, play: (s: Show<A>) => void, most = 150) {
  const s = createShow(act)
  let time = 0
  while (s.phase !== 'won' && time < most) { if (s.phase === 'play') play(s); stepShow(s, dt); time += dt }
  return { s, time }
}
const heard = (act: Act, seconds: number) => { const all: Told[] = []; for (let i = 0; i < seconds * 60; i++) act.step(dt, (t) => all.push(t)); return all }

describe('the chest', () => {
  const point = (angle: number) => ({ x: Math.sin(angle) * 0.6, y: Math.cos(angle) * 0.6 })
  it('glows the more the nearer the key is, and opens where it stays in the keyhole', () => {
    const act = createChest(3)
    act.begin('learn', 1, 0)
    act.input({ kind: 'down', ...point(act.target + 1.2) }); act.step(dt, () => {})
    const far = act.close
    act.input({ kind: 'move', ...point(act.target + 0.5) }); act.step(dt, () => {})
    expect(act.close).toBeGreaterThan(far)
    act.input({ kind: 'move', ...point(act.target) })
    expect(heard(act, 1.6)).toEqual(['good', 'bulb'])
  })
  it('does not open for a finger that only runs past, and never by itself', () => {
    const act = createChest(3)
    act.begin('learn', 1, 0)
    for (let i = 0; i < 200; i++) { act.input({ kind: 'move', ...point(i * 0.12) }); act.step(dt, (t) => { throw new Error(t) }) }
    act.begin('learn', 1, 0)
    expect(heard(act, 20)).toEqual([])
  })
  it('takes one ring after the other, up to three for the last lock, and runs out of light in the end', () => {
    const act = createChest(3)
    expect(([['learn', 0], ['rush', 3], ['rush', 7], ['breath', 9]] as const).map(([part, bulbs]) => { act.begin(part, 1, bulbs); return act.rings })).toEqual([1, 1, 2, 3])
    const all = heard(act, 40)
    expect(all.slice(0, 2)).toEqual(['near', 'miss'])
  })
  it('shows its keyhole, which stands still to learn and then slides round, to and fro in the finale', () => {
    const act = createChest(3), moved = (part: 'learn' | 'rush' | 'breath', bulbs: number) => {
      act.begin(part, 1, bulbs)
      const ways: number[] = []
      for (let i = 0; i < 150; i++) { const was = act.target; act.step(dt, () => {}); ways.push(Math.round((act.target - was) * 1e4) / 1e4) }
      return new Set(ways.map(Math.sign))
    }
    expect(moved('learn', 0)).toEqual(new Set([0]))
    expect(moved('rush', 3).size).toBe(1)
    expect(moved('rush', 3).has(0)).toBe(false)
    expect(moved('breath', 9)).toEqual(new Set([1, -1]))
  })
  it('is passed by a finger that follows the keyhole, and by the keys', () => {
    for (const seed of [1, 2, 3, 4]) {
      let angle = 0
      const { s, time } = perform(createChest(seed), ({ act }) => {
        angle += Math.max(-2.6 * dt, Math.min(2.6 * dt, Math.atan2(Math.sin(act.target - angle), Math.cos(act.target - angle))))
        act.input({ kind: 'move', ...point(angle) })
      })
      expect(s.phase).toBe('won'); expect(s.falls).toBe(0); expect(time).toBeGreaterThan(12); expect(time).toBeLessThan(80)
      const keys = perform(createChest(seed), ({ act }) => { const d = gapTo(act); act.input({ kind: 'key', x: Math.abs(d) < 0.06 ? 0 : d > 0 ? 1 : -1 }) })
      expect(keys.s.falls).toBe(0)
    }
  })
})

/** The finger held out towards a place on the round. */
const towards = (act: Globe, angle: number) => act.input({ kind: 'move', x: Math.cos(angle) * 0.8, y: Math.sin(angle) * 0.8 })
/** Rides for the star, and gets out of the red when it is nearly time. */
const drive = (act: Globe) => {
  const wave = act.waves[0]
  let goal = act.star
  if (wave && wave.at - act.clock < 1.1) {
    const free = (a: number) => wave.spots.every((spot) => Math.abs(way(a, spot)) > act.zone + 0.12)
    if (!free(goal)) for (let k = 1; k < 32; k++) { const a = act.angle + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 0.2; if (free(a)) { goal = a; break } }
  }
  towards(act, goal)
}
describe('the ball of steel', () => {
  it('rides round after the finger, either way, and coasts to a stop when it is lifted', () => {
    for (const side of [1, -1]) {
      const act = createGlobe(3)
      act.begin('learn', 1, 0)
      const from = act.angle
      towards(act, from + side * 1.5)
      heard(act, 1.2)
      expect(way(act.angle, from) * side).toBeGreaterThan(1.3)
      act.input({ kind: 'up', x: 0 })
      heard(act, 1.5)
      expect(Math.abs(act.speed)).toBeLessThan(0.1)
    }
  })
  it('goes all the way round after a finger that circles', () => {
    const act = createGlobe(3)
    act.begin('learn', 1, 0)
    let far = 0
    for (let i = 0; i < 300; i++) { towards(act, act.angle + 1.5); const before = act.angle; act.step(dt, () => {}); far += act.angle - before }
    expect(far).toBeGreaterThan(Math.PI * 2)
  })
  it('picks a star by riding through it, and hangs the next one well away', () => {
    const act = createGlobe(3)
    act.begin('learn', 1, 0)
    const picked = act.star
    towards(act, picked)
    expect(heard(act, 1.5)).toEqual(['bulb'])
    expect(act.gotAngle).toBe(picked)
    expect(Math.abs(way(act.star, picked))).toBeGreaterThan(1)
  })
  it('is run into by whoever stays in the red: a bump while learning, a fall after', () => {
    for (const [part, told] of [['learn', 'near'], ['rush', 'miss']] as const) {
      const act = createGlobe(3)
      act.begin(part, 1, 3)
      expect(heard(act, 5.2)[0]).toBe(told)
    }
  })
  it('lets one who rides out of the red go by', () => {
    const act = createGlobe(3)
    act.begin('rush', 1, 3)
    while (!act.waves.length) act.step(dt, () => {})
    towards(act, act.waves[0].spots[0] + Math.PI / 2)
    expect(heard(act, 2.3)).not.toContain('miss')
  })
  it('is done at the tenth star for one who drives well, however slow the hand is to answer', () => {
    for (const every of [1, 9]) {
      let n = 0
      const { s, time } = perform(createGlobe(3), ({ act }) => { if (n++ % every === 0) drive(act) })
      expect(s.phase).toBe('won'); expect(s.falls).toBeLessThan(2); expect(time).toBeGreaterThan(8); expect(time).toBeLessThan(60)
    }
  })
  it('is not passed by a finger left where it is', () => {
    const { s } = perform(createGlobe(3), ({ act }) => towards(act, 1), 60)
    expect(s.phase).not.toBe('won')
  })
})

describe('the rings of light', () => {
  const tap = (act: Act, way: number) => act.input({ kind: 'down', x: [0.7, 0, -0.7, 0][way], y: [0, 0.7, 0, -0.7][way] })
  it('shows a song, and lights a bulb when it is given back in its order', () => {
    const act = createHoops(4)
    act.begin('learn', 1, 0)
    const shown: number[] = []
    let last = -1
    for (let i = 0; i < 300 && act.phase === 'show'; i++) { act.step(dt, () => {}); if (act.lit !== last && act.lit >= 0) shown.push(act.lit); last = act.lit }
    expect(shown).toEqual(act.song)
    for (const way of act.song) { tap(act, way); act.step(dt, () => {}) }
    expect(heard(act, 0.6)).toEqual(['bulb'])
  })
  it('shows it once more after a wrong touch while it is learnt, and lets the rings fall later on', () => {
    const act = createHoops(4), wrong = () => { while (act.phase !== 'play') act.step(dt, () => {}); tap(act, (act.song[0] + 1) % 4); return heard(act, 0.1) }
    act.begin('learn', 1, 0)
    expect(wrong()).toEqual(['near']); expect(act.phase).toBe('show')
    act.begin('rush', 1, 4)
    expect(wrong()).toEqual(['miss'])
  })
  it('grows from two to six, never the same ring twice running', () => {
    const act = createHoops(9), long = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((bulbs) => { act.begin(bulbs < 3 ? 'learn' : bulbs < 9 ? 'rush' : 'breath', 1, bulbs); act.song.forEach((way, i) => { if (i) expect(way).not.toBe(act.song[i - 1]) }); return act.song.length })
    expect(long).toEqual([2, 2, 3, 3, 3, 4, 4, 5, 5, 6])
  })
  it('is passed by whoever remembers, by touch and by keys', () => {
    for (const keys of [false, true]) {
      let wait = 0
      const ways = [[1, 0], [0, 1], [-1, 0], [0, -1]]
      const { s, time } = perform(createHoops(7), (show) => { const { act } = show; wait -= dt; if (act.phase !== 'play' || wait > 0) return; const way = act.song[act.done]; if (way === undefined) return; if (keys) inputShow(show, { kind: 'key', x: ways[way][0], y: ways[way][1] }); else tap(act, way); wait = 0.4 })
      expect([s.phase, s.falls]).toEqual(['won', 0]); expect(time).toBeGreaterThan(30); expect(time).toBeLessThan(100)
    }
  })
})
