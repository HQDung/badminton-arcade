import { expect, it } from 'vitest'
import { moreWays } from './moreWays'
import { allWays, areaAt, areas, brokenNow, extraNow, inWater, mapNow, nestSpots, otherSolids, settleOver, useMap, ways, type MapId } from './otherSide'
import { forMany } from './games/zombie-door/gameplay/forMany'
import { createGuard, mostPlaces, passes, placeOpen, ring } from './games/zombie-door/gameplay/guard'
import { stepGuard } from './games/zombie-door/gameplay/guard.hot'
import { startLook, stepLook, type Look } from './games/zombie-door/app/houseLook.hot'
import { levels } from './games/zombie-door/gameplay/levels'

const lay = (id: number, people: number) => createGuard(forMany(levels[id - 1], people), [], 5)

it('opens three ways for two and three people, and a way and a place more for the fourth', () => {
  for (const { id, map } of levels) for (const people of [2, 3, 4]) {
    const g = lay(id, people), held = g.areas.filter((_, i) => placeOpen(g, i))
    expect([mapNow(), held.length, extraNow()], `level ${id} for ${people}`).toEqual([map, people === 4 ? 4 : 3, people === 4 ? 1 : 0])
  }
  // From the fifth person on several share a place.
  for (const { id } of levels) for (const people of [5, 8]) {
    const g = lay(id, people)
    expect(g.areas.filter((_, i) => placeOpen(g, i)), `level ${id} for ${people}`).toHaveLength(mostPlaces)
  }
  useMap(1)
})

it('leaves every level as it was for one alone', () => {
  for (const level of levels) {
    expect(forMany(level, 1)).toBe(level)
    createGuard(level, [], 5)
    expect(areas).toHaveLength(3)
  }
  useMap(1)
})

it('every further way is clear for a metre on both sides, and past its own place only', () => {
  for (const map of Object.keys(moreWays).map(Number) as MapId[]) moreWays[map].forEach((more, n) => {
    const { id } = levels.find((level) => level.map === map && !level.free)!, g = lay(id, 4), way = allWays(map)[3 + n]
    expect(ways[3 + n], `map ${map}`).toEqual(way)
    expect(passes[3 + n].map(({ area }) => area), `map ${map}`).toEqual([3 + n])
    // No other way leads past it, so whoever holds it holds it alone.
    for (let w = 0; w < 3; w++) expect(passes[w].some(({ area }) => area === 3 + n), `map ${map} way ${w}`).toBe(false)
    expect(areas[3 + n]).toBe(more.area)
    // Each place still lies in its own land.
    areas.forEach(({ lamp }, i) => expect(areaAt(lamp.x, lamp.z), `map ${map} place ${i}`).toBe(i))
    for (let i = 1; i < way.length - 2; i++) for (let t = 0; t <= 1; t += 0.05) {
      const a = way[i - 1], b = way[i], long = Math.hypot(b.x - a.x, b.z - a.z), x = a.x + (b.x - a.x) * t, z = a.z + (b.z - a.z) * t
      for (const side of [-1, 0, 1]) {
        const at = { x: x - (b.z - a.z) / long * side, z: z + (b.x - a.x) / long * side }
        for (const r of otherSolids) expect(at.x > r.x0 && at.x < r.x1 && at.z > r.z0 && at.z < r.z1, `map ${map} at ${(at.x - 400).toFixed(1)}, ${at.z.toFixed(1)}`).toBe(false)
      }
      const stood = settleOver({ x, z })
      expect(Math.hypot(stood.x - x, stood.z - z), `map ${map} at ${(x - 400).toFixed(1)}, ${z.toFixed(1)}`).toBeLessThan(0.01)
    }
    expect(g.areas).toHaveLength(4)
  })
  useMap(1)
})

it('is held in the last level of a map too, on dry ground, with a nest of its own in the safari', () => {
  for (const { id, map } of levels.filter(({ free }) => free)) {
    const g = lay(id, 4), { lamp } = areas[3], stood = settleOver({ ...lamp })
    expect(brokenNow()).toBe(map === 1)
    expect(Math.hypot(stood.x - lamp.x, stood.z - lamp.z), `level ${id}`).toBe(0)
    if (map === 5) expect(g.nests).toHaveLength(4)
    expect(areaAt(lamp.x, lamp.z)).toBe(3)
    ring(g)
    for (let i = 0; i < 1600 && g.phase === 'wave'; i++) stepGuard(g, 0.1)
    // Not one of them stands there for ever.
    expect(g.phase, `level ${id}`).toBe('lost')
    expect(inWater(lamp.x, lamp.z), `level ${id}`).toBe(false)
  }
  expect(nestSpots).toHaveLength(4)
  useMap(1)
})

it('is flown past in the tour like any other place, and the eye never loses its way', () => {
  for (const { id } of levels) for (const people of [1, 2, 3, 4, 8]) {
    const g = createGuard(forMany(levels[id - 1], people), [], 5), seen = new Set<number>()
    const look: Look = { on: 0, beat: 0, t: 0, share: 0, cut: false, eyeX: 0, eyeY: 0, eyeZ: 0, atX: 0, atY: 0, atZ: 0, drawn: 0, place: -1 }
    startLook(look, g, 1)
    let steps = 0
    for (; look.on && steps < 600; steps++) {
      stepLook(look, g, 0.05)
      if (look.place >= 0) seen.add(look.place)
      expect([look.eyeX, look.eyeY, look.eyeZ, look.atX, look.atY, look.atZ, look.share].every(Number.isFinite), `level ${id} for ${people}`).toBe(true)
    }
    expect(look.on, `level ${id} for ${people} ends`).toBe(0)
    expect(seen.size, `level ${id} for ${people}`).toBe(g.areas.filter((_, i) => placeOpen(g, i)).length)
  }
  useMap(1)
})
