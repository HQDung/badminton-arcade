import { afterAll, expect, it } from 'vitest'
import { areas, settleOver, useMap } from '../../../otherSide'
import { createGuard, openingHole, ring, type Guard } from './guard'
import { stepGuard } from './guard.hot'
import { holes, pack, warn } from './holes'
import { levels, matesFor } from './levels'
import { emptyFriends } from '../../../friends'

afterAll(() => useMap(1))
const level = levels.find(({ holes }) => holes)!
const run = (g: Guard, seconds: number) => { for (let t = 0; t < seconds; t += 1 / 30) stepGuard(g, 1 / 30) }

it('has its holes on open ground', () => {
  createGuard(level, [])
  for (const hole of holes) {
    const free = settleOver({ x: hole.x, z: hole.z })
    expect(Math.hypot(free.x - hole.x, free.z - hole.z), `${hole.x} ${hole.z}`).toBeLessThan(0.05)
  }
  for (const hole of holes) for (const { lamp } of areas) expect(Math.hypot(hole.x - lamp.x, hole.z - lamp.z), `${hole.x} ${hole.z}`).toBeGreaterThanOrEqual(9)
})

it('lights a hole and counts down before a pack climbs out of it', () => {
  const g = createGuard(level, matesFor(emptyFriends(), level.id), 3)
  expect(openingHole(g)).toBe(-1)
  ring(g)
  const first = openingHole(g)
  expect(first).toBe(g.opens[0])
  run(g, warn - 0.5)
  expect(g.foes.some(({ on }) => on)).toBe(false)
  run(g, 0.7)
  const foe = g.foes.find(({ on }) => on)!
  expect([foe.rise > 0, Math.hypot(foe.x - holes[first].x, foe.z - holes[first].z) < 0.6]).toEqual([true, true])
  expect(openingHole(g)).toBe(-1)
  // The whole pack out of the same hole, then the next one is lit.
  let lit = -1
  for (let t = 0; t < 30 && lit < 0; t += 0.1) { run(g, 0.1); lit = openingHole(g) }
  expect([g.sent, lit === g.opens[1], lit !== first]).toEqual([pack, true, true])
})

it('opens another hole each time, and never one twice running', () => {
  for (let seed = 1; seed < 20; seed++) {
    const { opens } = createGuard(level, [], seed)
    expect(opens).toHaveLength(Math.ceil(level.crowd.size / pack))
    expect(opens.every((hole, i) => hole !== opens[i - 1])).toBe(true)
  }
})
