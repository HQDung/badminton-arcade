import { expect, it } from 'vitest'
import { encodeAppearance, readAppearance } from '../../../characterAppearance'
import { beam, createGuard, swing, type Guard } from './guard'
import { stepGuard } from './guard.hot'
import { change, heroes, heroOf, plain, wear } from './heroes'
import { levels } from './levels'

/** One zombie of each of these spots, that many metres ahead and to the side of somebody in the dry safari, where nothing stands in between. */
function meet(beams: boolean, spots: readonly [ahead: number, side: number][]) {
  const g: Guard = createGuard(levels[12], [], 3)
  g.light = 0
  g.phase = 'wave'
  g.wait = 1e9
  wear(g.me, beams ? heroes.goku : plain)
  Object.assign(g.me, { x: 408, z: -20, yaw: 0, safe: 99 })
  spots.forEach(([ahead, side], i) => Object.assign(g.foes[i], { on: true, kind: 'thuong', hp: 50, armor: 0, linked: 0, x: g.me.x + side, z: g.me.z - ahead, still: 99, rise: 0, safe: 0 }))
  return g
}
const lost = (g: Guard, i: number) => 50 - g.foes[i].hp
const run = (g: Guard, seconds: number) => { for (let t = 0; t < seconds; t += 0.05) stepGuard(g, 0.05) }

it('is thrown by whoever wears Goku, and by nobody else', () => {
  expect(heroOf(encodeAppearance({ ...readAppearance(null), character: 'goku' }))).toBe(heroes.goku)
  expect(heroOf(encodeAppearance({ ...readAppearance(null), character: 'harry' }))).toBe(heroes.harry)
  for (const look of [null, undefined, '', encodeAppearance(readAppearance(null))]) expect(heroOf(look)).toBe(plain)
  expect(createGuard(levels[0], [], 1).me.hero).toBe(plain)
})

it('strikes everybody along ten metres, where the racket reaches only who is close', () => {
  const spots = [[1.2, 0], [5, 0.3], [9, -0.3], [12, 0], [5, 3]] as const
  const goku = meet(true, spots as never), racket = meet(false, spots as never)
  expect(swing(goku)).toBe(true)
  expect(swing(racket)).toBe(true)
  run(goku, beam.rest)
  run(racket, beam.rest)
  for (const i of [0, 1, 2]) expect(lost(goku, i), `foe ${i}`).toBe(6)
  for (const i of [3, 4]) expect(lost(goku, i), `foe ${i}`).toBe(0)
  expect(lost(racket, 0)).toBe(1)
  for (const i of [1, 2, 3, 4]) expect(lost(racket, i)).toBe(0)
})

it('turns to the nearest one all round, with the beam and with the racket', () => {
  const g = meet(true, [[6, 4], [-7.5, 0]])
  swing(g)
  expect(g.me.yaw).toBeCloseTo(Math.atan2(-4, 6))
  run(g, 1.9)
  expect(lost(g, 0)).toBeGreaterThan(0)
  expect(lost(g, 1)).toBe(0)
  for (const beams of [true, false]) {
    const behind = meet(beams, [[6, 4], [-1.2, 0.3]])
    swing(behind)
    run(behind, 1.9)
    expect(lost(behind, 1), `${beams}`).toBeGreaterThan(0)
    expect(lost(behind, 0), `${beams}`).toBe(0)
  }
  // Nobody within reach of the racket: one goes on looking where one looked.
  const far = meet(false, [[-3, 0]])
  swing(far)
  expect(far.me.yaw).toBe(0)
})

it('charges first, rests after, and ends with whoever is knocked over', () => {
  const g = meet(true, [[4, 0]])
  swing(g)
  run(g, 0.5)
  expect(lost(g, 0)).toBe(0)
  expect(swing(g)).toBe(false)
  g.me.down = 5
  run(g, 1)
  expect(lost(g, 0)).toBe(0)
})

it('makes every skin tougher and stronger than the plain player, and stronger still once transformed', () => {
  for (const hero of Object.values(heroes)) {
    expect(hero.power).toBeGreaterThan(plain.power)
    expect(hero.blow).toBeGreaterThan(plain.blow)
  }
  const g = meet(true, [[4, 0]])
  expect(change(g.me)).toBe(true)
  expect(change(g.me)).toBe(false)
  swing(g)
  run(g, beam.rest)
  expect(lost(g, 0)).toBe(9)
  expect(change(meet(false, []).me)).toBe(false)
})

it('never heals whoever changes their skin in a fight', () => {
  const g = meet(false, [])
  g.me.power = 2
  wear(g.me, heroes.goku, false)
  expect(g.me.power).toBe(2)
  wear(g.me, heroes.goku)
  wear(g.me, plain, false)
  expect(g.me.power).toBe(plain.power)
})
