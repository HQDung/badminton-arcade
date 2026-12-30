import { afterEach, expect, it } from 'vitest'
import { emptyFriends } from '../../../friends'
import { areaAt, areas, brothFlood, cart, layouts, mapNow, otherRoute, otherSolids, otherX, settleOver, useMap, ways } from '../../../otherSide'
import { createGuard, pour, ring, togo } from './guard'
import { stepGuard } from './guard.hot'
import { levels, matesFor } from './levels'

afterEach(() => useMap(1))

it('has levels 4 to 8 on the pho street, with hats and buckets among them', () => {
  expect(levels.slice(0, 8).map(({ id }) => id)).toEqual([1, 2, 3, 4, 5, 6, 7, 8])
  expect(levels.slice(0, 8).map(({ map }) => map)).toEqual([1, 1, 1, 2, 2, 2, 2, 2])
  expect(levels[3].crowd.hat).toBeGreaterThan(0)
  expect(levels[7].crowd.bucket).toBeGreaterThan(0)
})

it('takes the whole layout of whichever map a fight is on', () => {
  createGuard(levels[1], [])
  const house = otherSolids.length
  createGuard(levels[3], [])
  expect(mapNow()).toBe(2)
  expect(otherSolids.length).not.toBe(house)
  // Two alleys meet before the gate, and the side alley comes in below them.
  expect(ways[0].at(-1)).toEqual({ x: otherX, z: -0.2 })
  for (const way of ways) for (const p of way.slice(1)) expect(otherSolids.some((r) => p.x > r.x0 && p.x < r.x1 && p.z > r.z0 && p.z < r.z1), `${p.x - otherX},${p.z}`).toBe(false)
  expect(togo[0][0]).toBeGreaterThan(60)
  areas.forEach(({ lamp }, i) => expect(areaAt(lamp.x, lamp.z)).toBe(i))
  expect(otherRoute({ x: otherX, z: -1.5 }, { x: otherX - 20, z: -16 }).length).toBeGreaterThan(0)
  createGuard(levels[1], [])
  expect(otherSolids.length).toBe(house)
})

it('walks every zombie of the street in to the gate', () => {
  for (const level of levels.slice(3, 8)) {
    const g = createGuard(level, matesFor(emptyFriends(), level.id))
    ring(g)
    g.me.x = otherX + 30
    let most = 0
    for (let i = 0; i < 60 * 90 && g.phase === 'wave'; i++) { stepGuard(g, 1 / 60); most = Math.max(most, g.foes.filter((f) => f.on).length) }
    expect(most).toBeGreaterThan(0)
    expect(g.phase, `level ${level.id}`).toBe('lost')
  }
})

it('lets a hat take the falling melon twice, and a bucket take every blow until the chilli burns it off', async () => {
  const { hurt } = await import('./guard.hot')
  const g = createGuard(levels[7], [])
  const foe = g.foes[0]
  Object.assign(foe, { on: true, kind: 'non', hp: 3, armor: 2, linked: 0 })
  hurt(g, foe, 1, 'duaHau'); hurt(g, foe, 1, 'duaHau')
  expect([foe.hp, foe.armor]).toEqual([3, 0])
  Object.assign(foe, { armor: 2 }); hurt(g, foe, 1, 'chuoi')
  expect([foe.hp, foe.armor]).toEqual([2, 2])
  Object.assign(foe, { kind: 'xo', hp: 3, armor: 5 }); hurt(g, foe, 1, 'duaHau'); hurt(g, foe, 1, 'chuoi')
  expect([foe.hp, foe.armor]).toEqual([3, 3])
  hurt(g, foe, 1, 'ot')
  expect(foe.armor).toBe(0)
})

it('lies open like the house: a street right across the bottom, and ways between the shop houses', () => {
  createGuard(levels[3], [])
  const seen = new Set(['0,-7']), todo = [[0, -7]]
  while (todo.length) {
    const [x, z] = todo.pop()!
    for (const [a, b] of [[x + 1, z], [x - 1, z], [x, z + 1], [x, z - 1]]) {
      const at = settleOver({ x: otherX + a, z: b })
      if (seen.has(`${a},${b}`) || Math.hypot(at.x - otherX - a, at.z - b) > 0.01) continue
      seen.add(`${a},${b}`)
      todo.push([a, b])
    }
  }
  // Both ends of the bottom street, the far side of either row and the end of the side alley.
  for (const [x, z] of [[-36, -70], [36, -70], [-24, -44], [24, -44], [24, -21], [-36, -17]]) expect(seen.has(`${x},${z}`), `${x},${z}`).toBe(true)
  // Whatever stands there leaves the ways open, and a friend finds room beside every lamp.
  for (const { lamp } of areas) expect([...seen].map((s) => s.split(',').map(Number)).some(([x, z]) => Math.hypot(x + otherX - lamp.x, z - lamp.z) < 1.6)).toBe(true)
  expect(settleOver({ ...layouts[2].bed })).toEqual(layouts[2].bed)
})

it('pours the broth out once in a fight, and whoever wades through it is slow for a while', () => {
  const g = createGuard(levels[3], [])
  expect(pour(g)).toBe(false)
  ring(g)
  const walked = (poured: boolean) => {
    const foe = g.foes[0]
    for (const other of g.foes) other.on = false
    Object.assign(foe, { on: true, kind: 'thuong', hp: 9, way: 0, leg: 5, x: brothFlood.x, z: -15, side: 0, linked: 0, still: 0, best: Infinity, stuck: 0, goal: -1, trail: null })
    g.me.x = otherX + 12
    if (poured) expect(pour(g)).toBe(true)
    for (let i = 0; i < 60; i++) stepGuard(g, 1 / 60)
    // Either way: back up the street if that is where the next place stands.
    return Math.abs(foe.z + 15)
  }
  const dry = walked(false)
  expect(walked(true)).toBeLessThan(dry * 0.6)
  expect(pour(g)).toBe(false)
  g.broth.left = 0
  expect(walked(false)).toBeCloseTo(dry, 1)
  // Another map has no pot.
  const home = createGuard(levels[0], [])
  ring(home)
  expect(pour(home)).toBe(false)
})

it('makes one well again beside the broth cart', () => {
  const g = createGuard(levels[3], [])
  g.me.power = 1
  Object.assign(g.me, { x: cart.x0 - 0.8, z: cart.z0 - 0.6 })
  for (let i = 0; i < 60 * 3; i++) stepGuard(g, 1 / 60)
  expect(g.me.power).toBe(2)
})
