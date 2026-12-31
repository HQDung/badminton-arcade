import { expect, it } from 'vitest'
import { layouts, otherSolids, settleOver, useMap, ways } from '../../../otherSide'
import { createGuard, reachNow, ring, storming } from './guard'
import { stepGuard } from './guard.hot'
import { levels, matesFor } from './levels'

const first = () => levels.find((level) => level.id === 25)!

it('has three levels on the desert, with every way open to walk', () => {
  expect(levels.filter((level) => level.map === 9).map((level) => level.id)).toEqual([25, 26, 27])
  useMap(9)
  for (const way of ways) for (const p of way.slice(1)) expect(otherSolids.some((r) => p.x > r.x0 && p.x < r.x1 && p.z > r.z0 && p.z < r.z1)).toBe(false)
  expect(layouts[9].areas).toHaveLength(3)
  expect(settleOver({ ...layouts[9].bed })).toEqual(layouts[9].bed)
  useMap(1)
})

it('a sandstorm blows now and then while a wave is on', () => {
  const g = createGuard(first(), [])
  expect(storming(g)).toBe(false)
  ring(g)
  const seen: boolean[] = []
  for (let i = 0; i < 400; i++) { g.phase = 'wave'; stepGuard(g, 0.05); seen.push(storming(g)) }
  expect(seen[0]).toBe(false)
  expect(seen).toContain(true)
  expect(seen.slice(seen.indexOf(true))).toContain(false)
  g.phase = 'calm'
  expect(storming(g)).toBe(false)
  useMap(1)
})

it('halves how far friends reach in it, but not those who suit the desert', () => {
  const g = createGuard(first(), [])
  g.phase = 'wave'
  g.blown = 0
  const melon = reachNow(g, 'duaHau', 1), camel = reachNow(g, 'animal:lacda', 1)
  g.blown = 12
  expect(storming(g)).toBe(true)
  expect(reachNow(g, 'duaHau', 1)).toBe(melon / 2)
  expect(reachNow(g, 'animal:lacda', 1)).toBe(camel)
  useMap(1)
})

it('blows nowhere else', () => {
  const g = createGuard(levels[0], [])
  g.phase = 'wave'
  g.blown = 12
  expect(storming(g)).toBe(false)
})

it('takes the desert friends to the desert, and back to earlier maps as well', () => {
  const save = { open: true, plays: 0, watered: {}, hearts: { 'animal:lacda': 1 } } as never
  expect(matesFor(save, 25).some((mate) => mate.id === 'animal:lacda')).toBe(true)
  expect(matesFor(save, 24).some((mate) => mate.id === 'animal:lacda')).toBe(true)
})
