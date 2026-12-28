import { expect, it } from 'vitest'
import { layouts, otherSolids, settleOver, useMap, ways } from '../../../otherSide'
import { createGuard, reachNow, spawnGap, wayNow } from './guard'
import { levels } from './levels'

it('has three levels on each of the maps six to eight', () => {
  expect(levels.map((level) => level.id)).toEqual(Array.from({ length: 32 }, (_, i) => i + 1))
  expect(levels.slice(20, 29).map((level) => level.map)).toEqual([6, 6, 6, 7, 7, 7, 8, 8, 8])
})

it('leaves every way of them open to walk, with its lamp on it', () => {
  for (const map of [6, 7, 8] as const) {
    useMap(map)
    for (const way of ways) for (const p of way.slice(1)) expect(otherSolids.some((r) => p.x > r.x0 && p.x < r.x1 && p.z > r.z0 && p.z < r.z1), `${map}`).toBe(false)
    expect(layouts[map].areas).toHaveLength(3)
    expect(settleOver({ ...layouts[map].bed })).toEqual(layouts[map].bed)
  }
  useMap(1)
})

it('the wind makes a throw go further one wave and shorter the next', () => {
  const g = createGuard(levels[20], [])
  const at = (wave: number) => reachNow({ ...g, wave }, 'duaHau', 1)
  expect(at(0)).toBeGreaterThan(at(1))
  expect(reachNow({ ...g, level: levels[0] }, 'duaHau', 1)).toBe(7)
  useMap(1)
})

it('after the school bell they rush in by fours', () => {
  const g = createGuard(levels[23], [])
  const gaps = [1, 2, 3, 4].map((sent) => spawnGap({ ...g, sent }))
  expect(gaps.slice(0, 3).every((gap) => gap < g.level.gap)).toBe(true)
  expect(gaps[3]).toBeGreaterThan(g.level.gap)
  useMap(1)
})

it('the floating market opens other ways with every wave', () => {
  const g = createGuard(levels[26], [])
  const open = (wave: number) => g.level.ways.map((way) => wayNow({ ...g, wave }, way)).sort().join()
  expect(new Set([open(0), open(1), open(2)]).size).toBe(3)
  expect(wayNow({ ...g, level: levels[0], wave: 2 }, 1)).toBe(1)
  useMap(1)
})
