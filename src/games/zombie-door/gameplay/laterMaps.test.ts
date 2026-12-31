import { afterEach, expect, it } from 'vitest'
import { emptyFriends } from '../../../friends'
import { areas, inWater, layouts, mapNow, otherSolids, otherX, settleOver, useMap, ways } from '../../../otherSide'
import { canStand, createGuard, floatPad, kindle, nestAt, ring, seenAt } from './guard'
import { stepGuard } from './guard.hot'
import { levels, matesFor } from './levels'

afterEach(() => useMap(1))
const of = (map: number) => levels.filter((level) => level.map === map)

it('has three levels on each of the maps three to five', () => {
  expect(levels.slice(0, 15).map(({ id }) => id)).toEqual(Array.from({ length: 15 }, (_, i) => i + 1))
  for (const map of [3, 4, 5]) expect(of(map)).toHaveLength(3)
  expect(of(3)[0].crowd.fast).toBeGreaterThan(0)
  expect(of(5)[0].crowd.big).toBeGreaterThan(0)
  expect(levels[14].crowd.boss).toBe(1)
})

it('keeps every way, lamp and bed of the new maps clear, with a route from street to gate', () => {
  for (const map of [3, 4, 5]) {
    createGuard(of(map)[0], [])
    expect(mapNow()).toBe(map)
    for (const way of ways) for (const p of way.slice(1)) expect(otherSolids.some((r) => p.x > r.x0 && p.x < r.x1 && p.z > r.z0 && p.z < r.z1), `${map}: ${p.x - otherX},${p.z}`).toBe(false)
    areas.forEach(({ lamp }) => expect(Math.abs(lamp.x - otherX)).toBeLessThan(36))
    expect(settleOver({ ...layouts[map as 3].bed })).toEqual(layouts[map as 3].bed)
  }
})

it('walks every zombie of the new maps in to the gate when nobody guards it', () => {
  for (const level of levels.slice(6)) {
    const g = createGuard(level, matesFor(emptyFriends(), level.id))
    ring(g)
    g.me.x = otherX + 37
    g.me.z = -2
    for (let i = 0; i < 60 * 120 && g.phase === 'wave'; i++) stepGuard(g, 1 / 60)
    expect(g.phase, `level ${level.id}`).toBe('lost')
  }
})

it('takes a friend on the water only on a lily pad, and wades zombies slowly', () => {
  const g = createGuard(of(3)[0], matesFor(emptyFriends(), 7))
  const x = otherX - 8, z = -40
  expect(inWater(x, z)).toBe(true)
  g.carrying = 'duaHau'
  expect(canStand(g, x, z)).toBe(false)
  g.carrying = null
  Object.assign(g.me, { x, z: z + 1.6, yaw: 0 })
  const light = g.light
  expect(floatPad(g)).toBe(true)
  expect(g.light).toBeLessThan(light)
  g.carrying = 'duaHau'
  expect(canStand(g, x, z)).toBe(true)
  // A pad under a friend who was kept there comes back by itself.
  const again = createGuard(of(3)[0], matesFor(emptyFriends(), 7), 1, [{ id: 'duaHau', x, z, yaw: 0 }])
  expect(again.posts.filter((p) => p.on)).toHaveLength(1)
})

it('hides zombies in the dark of the cemetery until a stone lantern is lit', () => {
  const g = createGuard(of(4)[0], [])
  const [stone] = layouts[4].stones
  Object.assign(g.me, { x: otherX + 30, z: -5 })
  expect(seenAt(g, stone.x + 3, stone.z)).toBe(false)
  Object.assign(g.me, { x: stone.x + 1, z: stone.z })
  expect(kindle(g)).toBe(true)
  Object.assign(g.me, { x: otherX + 30, z: -5 })
  expect(seenAt(g, stone.x + 3, stone.z)).toBe(true)
  // Other maps are never dark.
  expect(seenAt(createGuard(of(3)[0], []), otherX, -60)).toBe(true)
})

it('lets the racket break a nest, and they come from the nests that are left, until all rise again after a rush', () => {
  const g = createGuard(of(5)[0], [])
  ring(g)
  const nest = nestAt(g, 0)
  Object.assign(g.me, { x: nest.x, z: nest.z + 1.4, yaw: 0 })
  for (let n = 0; n < 8; n++) { g.me.swing = 0; for (let i = 0; i < 12; i++) stepGuard(g, 1 / 60); Object.assign(g.me, { x: nest.x, z: nest.z + 1.4, yaw: 0, down: 0, power: 3 }) }
  expect(g.nests[0]).toBe(0)
  g.me.x = otherX + 37
  const before = new Set(g.foes.flatMap((f, i) => f.on ? [i] : []))
  for (let i = 0; i < 60 * 8; i++) stepGuard(g, 1 / 60)
  expect(g.foes.filter((f, i) => f.on && !before.has(i)).every((f) => f.way !== 0)).toBe(true)
  g.nests.fill(0)
  g.foes.forEach((f) => { f.on = false })
  stepGuard(g, 1 / 60)
  // Nobody else comes in this stretch; then there is a breath, and the nests are whole again.
  expect([g.sent, g.phase]).toEqual([g.ends[g.turn], 'wave'])
  for (let i = 0; i < 60 * 20 && !g.turn; i++) stepGuard(g, 1 / 60)
  expect([g.turn, g.nests[0] > 0, g.nests[2]]).toEqual([1, true, 0])
})

it('keeps walking when the last place falls while a zombie looks for another way', () => {
  const g = createGuard(of(3)[2], [])
  ring(g)
  Object.assign(g.me, { x: otherX + 37, z: -2 })
  for (let i = 0; i < 60 * 3; i++) stepGuard(g, 1 / 60)
  const foe = g.foes.find(({ on }) => on)!
  // It had come far along the way it left, and nothing stands to go for any more.
  Object.assign(foe, { goal: 0, trail: null, leg: 40 })
  for (const place of g.areas) place.hold = 0
  expect(() => stepGuard(g, 1 / 60)).not.toThrow()
})
