import { afterAll, expect, it } from 'vitest'
import { damFoot, floodEnds, floodWarn, mounds, moundWide } from '../../../flood'
import { areas, floodNow, inWater, otherX, useMap } from '../../../otherSide'
import { actAt } from '../app/houseGuard.hot'
import { callOff, canStand, createGuard, floatPad, goesUnder, lift, pick, putDown, ring, risesIn, type Guard } from './guard'
import { stepGuard } from './guard.hot'
import { levels, prices } from './levels'

afterAll(() => useMap(1))
const level = levels.find(({ dam }) => dam)!
const melon = [{ id: 'duaHau', hearts: 1, lent: false }] as const
const far = { x: otherX + 26, z: -56 }
const place = (g: Guard, x: number, z: number) => { expect(pick(g, 'duaHau')).toBe(true); expect(putDown(g, x, z, 0)).toBe(true); return g.posts.findIndex((p) => p.on && p.x === x && p.z === z) }
/** To the breath after the rush that is on, with nobody left to bite anything. */
function quiet(g: Guard) {
  g.sent = g.ends[g.turn]
  g.wait = floodWarn
  for (const foe of g.foes) foe.on = false
}
const rise = (g: Guard) => { quiet(g); const from = g.turn; for (let t = 0; t < floodWarn + 1 && g.turn === from; t += 1 / 30) stepGuard(g, 1 / 30) }

it('is the last level of the flooded park, with a rise after every rush but the last', () => {
  expect(levels.filter(({ map }) => map === 3).at(-1)).toBe(level)
  expect([level.free, level.rushes]).toEqual([true, floodEnds.length + 1])
  // The seconds of warning are in the round itself.
  const g = createGuard(level, [])
  for (const end of g.ends.slice(0, -1)) expect(g.gaps[end]).toBe(floodWarn)
})

it('comes nearer step by step and leaves the mounds, every place to hold and the ground before the gate dry', () => {
  const g = createGuard(level, melon)
  expect([floodNow(), inWater(far.x, far.z)]).toEqual([0, false])
  ring(g)
  for (const [i, end] of floodEnds.entries()) {
    expect(inWater(otherX + 21, end - 1)).toBe(false)
    rise(g)
    expect(floodNow()).toBe(i + 1)
    expect(inWater(otherX + 21, end - 1)).toBe(true)
    expect(inWater(otherX + 21, end + 1)).toBe(false)
    for (const { lamp } of areas) expect(inWater(lamp.x, lamp.z)).toBe(false)
  }
  for (const { x, z } of mounds) for (const a of [0, 1.6, 3.1, 4.7]) {
    expect(inWater(x + Math.cos(a) * (moundWide - 0.2), z + Math.sin(a) * (moundWide - 0.2))).toBe(false)
    expect(inWater(x + Math.cos(a) * (moundWide + 0.3), z + Math.sin(a) * (moundWide + 0.3))).toBe(true)
  }
  expect(inWater(otherX, -8)).toBe(false)
  expect(damFoot).toBeLessThan(floodEnds[0])
})

it('counts down first, and says whose ground goes under', () => {
  const g = createGuard(level, melon)
  expect(risesIn(g)).toBe(0)
  ring(g)
  stepGuard(g, 1 / 30)
  expect(risesIn(g)).toBe(0)
  quiet(g)
  expect(risesIn(g)).toBe(floodWarn)
  expect([goesUnder(g, far.x, far.z), goesUnder(g, otherX, -8), goesUnder(g, mounds[0].x, mounds[0].z)]).toEqual([true, false, false])
  // After the last rise nothing more is told.
  for (let i = 0; i < floodEnds.length; i++) rise(g)
  quiet(g)
  expect(risesIn(g)).toBe(0)
})

it('sends whoever stands in it home with all their light, and floats whoever stands on a lily pad', () => {
  const g = createGuard({ ...level, light: 999 }, melon)
  const wet = place(g, far.x, far.z), dry = place(g, otherX, -8)
  // On the lake, which was water before.
  Object.assign(g.me, { x: otherX - 8, z: -51 + 1.6, yaw: 0 })
  expect(floatPad(g)).toBe(true)
  const afloat = place(g, otherX - 8, -51)
  ring(g)
  const { light } = g
  quiet(g)
  g.wait = 0.01
  stepGuard(g, 1 / 30)
  const held = 3 * 10
  expect([g.posts[wet].on, g.posts[dry].on, g.posts[afloat].on, g.washed]).toEqual([false, true, true, 1])
  expect(g.light).toBe(light + prices.duaHau + held)
  expect(canStand(g, far.x, far.z)).toBe(false)
})

it('lets one carry a friend to dry ground in the fight, but swings while a zombie is close', () => {
  const g = createGuard(level, melon), at = place(g, far.x, far.z)
  ring(g)
  Object.assign(g.me, { x: far.x, z: far.z + 1, yaw: 0 })
  expect(actAt(g, false)).toBe(2)
  Object.assign(g.foes[0], { on: true, hp: 5, x: far.x + 1, z: far.z })
  expect(actAt(g, false)).toBe(0)
  g.foes[0].on = false
  const { light } = g
  expect(lift(g, at)).toBe(true)
  expect(g.carrying).toBe('duaHau')
  expect(putDown(g, otherX, -8, 0)).toBe(true)
  expect(g.light).toBe(light)
  // Nowhere else in a fight.
  const other = createGuard(levels.find(({ map, dam }) => map === 3 && !dam)!, melon), stood = place(other, otherX, -8)
  ring(other)
  expect(lift(other, stood)).toBe(false)
})

it('falls back when the round is called off or another level is laid out', () => {
  const g = createGuard(level, melon)
  ring(g)
  rise(g)
  expect(floodNow()).toBe(1)
  callOff(g)
  expect([floodNow(), g.turn, g.phase]).toEqual([0, 0, 'calm'])
  createGuard(levels[0], [])
  expect(floodNow()).toBe(-1)
})
