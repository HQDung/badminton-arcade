import { afterAll, describe, expect, it } from 'vitest'
import { otherSolids, otherX, useMap, ways } from '../../../otherSide'
import { createGuard, placeOpen, ring, wayOpen } from './guard'
import { stepGuard } from './guard.hot'
import { levels } from './levels'
import { farthest } from './roam'

afterAll(() => useMap(1))
const last = levels.filter(({ map }, i) => levels[i + 1]?.map !== map)

it('no level of a map comes the same way as another', () => {
  for (const { map } of last) {
    const here = levels.filter((level) => level.map === map), sets = here.map((level) => level.free ? 'free' : level.ways.join())
    expect(new Set(sets).size, `map ${map}`).toBe(here.length)
    expect(here.map(({ free }) => !!free)).toEqual(here.map((_, i) => i === here.length - 1))
    // The first has the fewest ways, the one before the last all of them.
    expect(here[0].ways.length).toBeLessThan(3)
    expect(here.at(-2)!.ways).toHaveLength(3)
  }
})

it('a level opens only the ways it uses and the places along them, all three with three ways or none', () => {
  for (const level of levels) {
    const g = createGuard(level, []), open = [0, 1, 2].filter((way) => wayOpen(g, way)), held = [0, 1, 2].filter((area) => placeOpen(g, area))
    expect(open, `level ${level.id}`).toEqual(level.free ? [] : [...level.ways])
    if (level.free || level.ways.length === 3) expect(held, `level ${level.id}`).toEqual([0, 1, 2])
    else expect(held.length, `level ${level.id}`).toBeGreaterThan(0)
  }
  // One way to one place at first, and no word of the other two.
  expect([0, 1, 2].filter((area) => placeOpen(createGuard(levels[0], []), area))).toEqual([0])
})

describe('the last level of a map', () => {
  it.each(last)('sends each zombie of level $id by a route of its own, clear of walls, another each time', (level) => {
    const total = level.crowd.size, routes = (seed: number) => { createGuard(level, [], seed); return ways }
    const a = routes(3)
    expect(a).toHaveLength(total)
    expect(new Set(a.map((way) => JSON.stringify(way))).size).toBe(total)
    expect(routes(4)).not.toEqual(a)
    expect(routes(3)).toEqual(a)
    for (const way of a) {
      expect(way.reduce((sum, p, i) => i ? sum + Math.hypot(p.x - way[i - 1].x, p.z - way[i - 1].z) : 0, 0)).toBeLessThan(farthest + 4)
      expect(way.at(-1)).toEqual({ x: otherX, z: -0.2 })
      for (const p of way) expect(otherSolids.some((r) => p.x > r.x0 && p.x < r.x1 && p.z > r.z0 && p.z < r.z1), `${p.x - otherX},${p.z}`).toBe(false)
    }
    // From the left, the middle and the right alike.
    expect(new Set(a.map(([{ x }]) => Math.sign(Math.round((x - otherX) / 24)))).size).toBe(3)
    // The next level with ways has those of its map again.
    createGuard(levels[1], [])
    expect(ways).toHaveLength(3)
  })

  it.each(last)('every zombie of level $id finds a place to bite, and all of them fall in good time', (level) => {
    for (let seed = 1; seed <= 5; seed++) {
      const g = createGuard(level, [], seed)
      expect(ring(g)).toBe(true)
      Object.assign(g.me, { x: otherX + 36, z: -2, down: 1e9 })
      for (let t = 0; t < 300 && g.phase === 'wave'; t += 1 / 30) stepGuard(g, 1 / 30)
      expect(g.phase, `seed ${seed} ${JSON.stringify(g.foes.filter((f) => f.on).map((f) => [f.kind, f.x - otherX, f.z, f.way, f.leg]))}`).toBe('lost')
    }
  }, 60_000)
})
