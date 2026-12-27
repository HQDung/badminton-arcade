import { expect, it } from 'vitest'
import { useMap } from '../../../otherSide'
import { createGuard, pick, pull, putDown, ring } from './guard'
import { levels, prices } from './levels'

const mates = [{ id: 'duaHau', hearts: 1, lent: true }] as const
it('takes a friend away for all its light, even in the middle of a wave', () => {
  const g = createGuard(levels[0], mates)
  g.me.z = -14
  expect(pick(g, 'duaHau') && putDown(g, g.me.x, -15.6, 0)).toBe(true)
  const spent = g.light
  ring(g)
  expect(pull(g, g.posts.findIndex((p) => p.on))).toBe(true)
  expect(g.light).toBe(spent + prices.duaHau)
  expect(g.posts.some((p) => p.on)).toBe(false)
  expect(g.carrying).toBeNull()
  expect(pull(g, 0)).toBe(false)
  useMap(1)
})

it('starts every level with about a fifth less light than before', () => {
  expect(levels.slice(0, 4).map((level) => level.light)).toEqual([475, 400, 350, 425])
  expect(Math.max(...levels.map((level) => level.light))).toBeLessThanOrEqual(575)
})
