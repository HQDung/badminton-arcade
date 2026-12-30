import { afterAll, expect, it } from 'vitest'
import { emptyFriends } from '../../../friends'
import { areas, otherGate, useMap } from '../../../otherSide'
import { canStand, createGuard, goodSpot, needsFriend, reachOf } from './guard'
import { demoLevel, levels, matesFor } from './levels'

afterAll(() => useMap(1))

it('every level asks for a friend first, has one to give, and a good spot for it', () => {
  for (const level of levels.filter(({ free }) => !free)) {
    const g = createGuard(level, matesFor(emptyFriends(), level.id)), spot = goodSpot(g)
    expect(needsFriend(g), `level ${level.id}`).toBe(true)
    expect(spot, `level ${level.id}`).not.toBeNull()
    expect(canStand(g, spot!.x, spot!.z)).toBe(true)
  }
})

it('the good spot lies before a place to hold, between it and the zombies, never behind it', () => {
  for (const level of [demoLevel, ...levels.filter(({ free }) => !free)]) {
    const spot = goodSpot(createGuard(level, matesFor(emptyFriends(), level.id)))!, far = (at: { x: number; z: number }) => Math.hypot(at.x - otherGate.x, at.z - otherGate.z)
    const { lamp } = areas.reduce((a, b) => Math.hypot(b.lamp.x - spot.x, b.lamp.z - spot.z) < Math.hypot(a.lamp.x - spot.x, a.lamp.z - spot.z) ? b : a)
    expect(far(spot), `level ${level.id}`).toBeGreaterThan(far(lamp) + 1.5)
    expect(Math.hypot(lamp.x - spot.x, lamp.z - spot.z), `level ${level.id}`).toBeLessThan(level === demoLevel ? 9 : 8)
  }
})

it('in the lesson no ring lies over another: the lamp, both plots and the circle of a friend', () => {
  const g = createGuard(demoLevel, matesFor(emptyFriends(), 1)), first = goodSpot(g)!, { lamp } = areas[0], apart = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z)
  // The ring of a place to hold, and a plot with the arrows round it, as guardArt draws them.
  const ring = 2.2, plot = 3
  expect(apart(first, lamp)).toBeGreaterThan(ring + reachOf('chuoi', 1))
  Object.assign(g.posts[0], { on: true, id: 'chuoi', x: first.x, z: first.z })
  const second = goodSpot(g)!
  expect(apart(second, lamp)).toBeGreaterThan(ring + reachOf('chuoi', 1))
  expect(apart(second, first)).toBeGreaterThan(plot + 1.24)
})
