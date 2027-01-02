import { expect, it } from 'vitest'
import { blowOf, charged, createGuard, gun, join, swing, type Guard } from './guard'
import { stepGuard } from './guard.hot'
import { heroes, plain, wear, type Hero } from './heroes'
import { readState, writeState } from './houseState'
import { levels } from './levels'

/** One zombie on each of these spots, that many metres ahead and to the side, in the dry safari, where nothing stands in between. */
function meet(spots: readonly [ahead: number, side: number][], hero: Hero = heroes.harry, full = true) {
  const g: Guard = createGuard(levels[12], [], 3)
  g.light = 0
  g.phase = 'wave'
  g.wait = 1e9
  wear(g.me, hero)
  Object.assign(g.me, { x: 408, z: -20, yaw: 0, safe: 99, charge: full ? gun.again : 0 })
  spots.forEach(([ahead, side], i) => Object.assign(g.foes[i], { on: true, kind: 'thuong', hp: 50, armor: 0, linked: 0, x: g.me.x + side, z: g.me.z - ahead, still: 99, rise: 0, safe: 0 }))
  return g
}
const lost = (g: Guard, i: number) => 50 - g.foes[i].hp
const run = (g: Guard, seconds: number) => { for (let t = 0; t < seconds; t += 0.05) stepGuard(g, 0.05) }
const { blow, gun: bullet } = heroes.harry as Required<Pick<Hero, 'blow' | 'gun'>>

it('shoots one bullet at the nearest one all round, as far as it goes', () => {
  const g = meet([[6, 0], [-4, 0.5], [9, 0]], heroes.harry, false)
  expect([swing(g), swing(g)]).toEqual([true, false])
  run(g, gun.rest)
  expect([0, 1, 2].map((i) => lost(g, i))).toEqual([0, blow, 0])
  const far = meet([[gun.far + 0.5, 0]], heroes.harry, false)
  swing(far)
  run(far, gun.rest)
  expect(lost(far, 0)).toBe(0)
})

it('has three golden ones on the same button once they are charged, then single ones until they are back', () => {
  const g = meet([[4, 0], [5, 1], [6, -1], [7, 0]])
  expect(blowOf(g.me)).toBe('shots')
  swing(g)
  expect(blowOf(g.me)).toBe('shot')
  run(g, gun.rest)
  expect([0, 1, 2, 3].map((i) => lost(g, i))).toEqual([bullet, bullet, bullet, 0])
  swing(g)
  run(g, gun.rest)
  expect([0, 1].map((i) => lost(g, i)).sort()).toEqual([bullet, bullet + blow])
  run(g, gun.again)
  expect(charged(g.me)).toBe(true)
  expect(bullet).toBeGreaterThan(blow)
})

it('wastes none of them: the nearest take what is left over', () => {
  const g = meet([[4, 0]])
  swing(g)
  run(g, gun.rest)
  expect(lost(g, 0)).toBe(bullet * gun.bullets)
})

it('begins every level with single ones, and nobody else ever has it', () => {
  const g = meet([])
  wear(g.me, heroes.harry)
  expect(blowOf(g.me)).toBe('shot')
  for (const hero of [plain, heroes.goku]) {
    wear(g.me, hero)
    g.me.charge = 99
    expect(charged(g.me)).toBe(false)
  }
})

it('is seen by everybody in the room', () => {
  const g = meet([]), other = join(g, [])!
  wear(other, heroes.harry)
  const seen = meet([])
  wear(join(seen, [])!, heroes.harry)
  Object.assign(other, { charge: 2, triple: true })
  readState(seen, writeState(g, [{ at: 0, seq: 0 }, { at: 0, seq: 0 }], 1, 1), 0)
  expect(seen.people[1]).toMatchObject({ charge: 2, triple: true })
})

it('gives every skin a skill of its own', () => {
  for (const [name, hero] of Object.entries(heroes)) {
    const me = meet([], hero).me
    expect(blowOf(me), name).not.toBe('racket')
  }
})
