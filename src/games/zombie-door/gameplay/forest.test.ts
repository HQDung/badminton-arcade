import { afterEach, expect, it } from 'vitest'
import { emptyFriends } from '../../../friends'
import { areas, layouts, mapNow, otherSolids, otherX, settleOver, useMap, ways } from '../../../otherSide'
import { culmFalls, culmHurts, culmNear, culms, fell, gustEvery, gustFirst, gustNext, gustOrder, gustWarn, underCulm, upright } from './culms'
import { breathe, calmed, createGuard, pick, ring, seenAt, swing, type Guard, type Level } from './guard'
import { stepGuard } from './guard.hot'
import { climbsDown, lanternLight, lanternNear, perchLeg, perchOf, setLantern, takeLantern, treeLit, treeWarn } from './jungle'
import { levels, matesFor } from './levels'

afterEach(() => useMap(1))
const of = (map: number) => levels.filter((level) => level.map === map)
const run = (g: Guard, seconds: number) => { for (let t = 0; t < seconds; t += 1 / 30) stepGuard(g, 1 / 30) }
const quiet = (level: Level): Level => ({ ...level, gap: 999 })

it('keeps every way, lamp, bed and lantern of the bamboo forest and the jungle clear', () => {
  for (const map of [10, 11] as const) for (const level of of(map)) {
    const g = createGuard(level, [])
    expect(mapNow()).toBe(map)
    for (const way of layouts[map].ways) for (let i = 1; i < way.length; i++) for (let t = 0; t <= 1; t += 0.05) {
      const x = way[i - 1].x + (way[i].x - way[i - 1].x) * t, z = way[i - 1].z + (way[i].z - way[i - 1].z) * t
      if (!level.free && !level.ways.includes(layouts[map].ways.indexOf(way))) continue
      expect(otherSolids.some((r) => x > r.x0 - 0.3 && x < r.x1 + 0.3 && z > r.z0 - 0.3 && z < r.z1 + 0.3) && z < -1, `${map}: ${x - otherX},${z}`).toBe(false)
    }
    for (const { x, z } of [...areas.map(({ lamp }) => lamp), layouts[map].bed, ...g.lanterns]) expect(settleOver({ x, z })).toEqual({ x, z })
  }
})

it('brings bamboo down on whoever is under it, and it stands again after the rush', () => {
  const g = createGuard(quiet(of(10)[1]), matesFor(emptyFriends(), 29)), [first] = culms
  Object.assign(g.me, { x: first.x - first.dx, z: first.z - first.dz })
  expect(culmNear(g)).toBe(0)
  // Only in a fight, or it would lie there before anybody comes.
  expect(fell(g)).toBe(false)
  ring(g)
  const under = { x: first.x + first.dx * 3, z: first.z + first.dz * 3 }
  Object.assign(g.foes[0], calmed, { on: true, kind: 'toc', hp: 6, armor: 0, still: 9, ...under })
  Object.assign(g.foes[1], calmed, { on: true, kind: 'toc', hp: 6, armor: 0, still: 9, x: first.x - first.dx * 3, z: first.z - first.dz * 3 })
  Object.assign(g.posts[0], { on: true, id: 'duaHau', hearts: 1, ...under, hx: under.x, hz: under.z, wait: 99 })
  expect(fell(g)).toBe(true)
  expect(fell(g)).toBe(false)
  run(g, culmFalls + 0.1)
  expect([g.foes[0].hp, g.foes[1].hp, g.posts[0].asleep]).toEqual([6 - culmHurts, 6, true])
  breathe(g)
  expect([g.culms[0], g.posts[0].asleep]).toEqual([upright, false])
})

it('slows whoever climbs over bamboo that lies there', () => {
  const walked = (down: boolean) => {
    const g = createGuard(quiet(of(10)[1]), [])
    ring(g)
    if (down) g.culms[0] = 5
    const [a, b] = ways[0]
    Object.assign(g.foes[0], calmed, { on: true, kind: 'thuong', hp: 3, armor: 0, way: 0, leg: 1, side: 0, still: 0, x: a.x + (b.x - a.x) * 0.66, z: a.z + (b.z - a.z) * 0.66 })
    const { x, z } = g.foes[0]
    expect(underCulm(0, x, z)).toBe(true)
    run(g, 0.5)
    return Math.hypot(g.foes[0].x - x, g.foes[0].z - z)
  }
  expect(walked(true)).toBeLessThan(walked(false) * 0.6)
})

it('the storm lights each bamboo before it brings it down for good, and only in the last level', () => {
  const g = createGuard(quiet(of(10)[2]), [])
  expect([...gustOrder].sort()).toEqual(culms.map((_, i) => i))
  ring(g)
  g.me.x = otherX + 37
  run(g, gustFirst - 0.5)
  expect(gustNext(g)).toBe(-1)
  run(g, 1)
  expect([gustNext(g), g.culms[gustOrder[0]]]).toEqual([gustOrder[0], upright])
  run(g, gustWarn)
  expect([gustNext(g), g.culms[gustOrder[0]] >= 0]).toEqual([-1, true])
  run(g, gustEvery)
  expect(g.culms.filter((one) => one !== upright)).toHaveLength(2)
  breathe(g)
  expect(g.culms.filter((one) => one !== upright)).toHaveLength(2)
  const before = createGuard(quiet(of(10)[1]), [])
  ring(before)
  run(before, 20)
  expect(before.culms.every((one) => one === upright)).toBe(true)
})

it('every third zombie of the jungle climbs down a tree that was lit before', () => {
  for (const level of of(11).slice(0, 2)) {
    const g = createGuard({ ...level, light: 0 }, [], 4)
    ring(g)
    g.me.x = otherX + 37
    let seen = 0, longest = 0, sent = 0
    for (let i = 0; i < 30 * 40 && seen < 3 && g.phase === 'wave'; i++) {
      const way = g.order[g.sent], lit = treeLit(g, way), due = climbsDown(g, g.sent)
      for (const one of level.ways) longest = Math.max(longest, treeLit(g, one))
      stepGuard(g, 1 / 30)
      if (g.sent === sent) continue
      sent = g.sent
      if (!due) continue
      seen++
      expect(lit).toBeGreaterThanOrEqual(0)
      const at = perchOf(way)
      expect(g.foes.some((foe) => foe.on && foe.down && foe.leg === perchLeg(way) + 1 && Math.hypot(foe.x - at.x, foe.z - at.z) < 0.8)).toBe(true)
    }
    expect([seen, longest > treeWarn - 0.1]).toEqual([3, true])
  }
  // There is room and time between the tree and what is held.
  for (let way = 0; way < 3; way++) for (const { lamp } of layouts[11].areas) expect(Math.hypot(perchOf(way).x - lamp.x, perchOf(way).z - lamp.z)).toBeGreaterThan(11)
})

it('at night only what a lantern lights is seen, and one carries it about', () => {
  const night = of(11)[2], g = createGuard(night, matesFor(emptyFriends(), night.id)), far = { x: otherX + 6, z: -56 }
  g.me.x = otherX + 37
  expect(seenAt(g, far.x, far.z)).toBe(false)
  expect(takeLantern(g)).toBe(false)
  Object.assign(g.me, { x: g.lanterns[0].x + 1, z: g.lanterns[0].z })
  expect(lanternNear(g)).toBe(0)
  expect(takeLantern(g)).toBe(true)
  // Both hands are full.
  expect(swing(g)).toBe(false)
  Object.assign(g.me, { x: far.x, z: far.z + lanternLight - 1 })
  run(g, 0.1)
  expect(setLantern(g)).toBe(true)
  Object.assign(g.me, { x: otherX + 37, z: -5 })
  run(g, 0.1)
  expect(seenAt(g, far.x, far.z)).toBe(true)
  // Taking a guardian in hand sets the lantern down.
  Object.assign(g.me, { x: g.lanterns[1].x, z: g.lanterns[1].z })
  takeLantern(g)
  expect([g.bearing, pick(g, 'duaHau'), g.bearing]).toEqual([1, true, -1])
  // The levels before it are played by day.
  expect([createGuard(of(11)[1], []).lanterns.length, seenAt(createGuard(of(11)[1], []), far.x, far.z)]).toEqual([0, true])
})
