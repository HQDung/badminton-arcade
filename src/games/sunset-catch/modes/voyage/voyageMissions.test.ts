import { stepFishing } from '../../gameplay/fishing.hot'
import { expect, it } from 'vitest'
import { pondRun } from '../../gameplay/fishing'
import { pondCount, pondStars, precisionStars } from '../pond/pond.hot'
import { missionSide, openTarget, recordCatch, useTool } from './voyage.hot'
import { preparePull, requiredPull } from './voyageBoss.hot'

function mission(stage: number) {
  const run = pondRun(73129, { motor: false, album: 0 }, stage)
  const v = run.voyage!
  const [a, b] = run.fish
  function collect(t: number, x = 100) {
    run.motion = t
    const tool = run.fish.find(f => f.tool)!
    tool.x = x
    useTool(run, tool)
  }
  function land(t: number, x: number, fish = a, duration = 400) {
    v.contact = t
    v.pending = missionSide(run, fish, t, x)
    run.motion = t + duration
    recordCatch(run, fish)
  }
  return { run, v, a, b, collect, land }
}

it('counts at most one fish per lightning window and alternates reed banks', () => {
  const flash = mission(35)
  for (const t of [200, 900, 1500, 3050]) flash.land(t, 210)
  expect(flash.v.progress).toBe(2)
  const banks = mission(71)
  for (const x of [210, 240, 410, 365, 250]) banks.land(0, x)
  expect(banks.v.progress).toBe(3)
})

it('credits a distinct moon pair on contact and discards an expired half-pair', () => {
  const { collect, land, v, b } = mission(74)
  collect(0)
  land(500, 200)
  land(4500, 200)
  expect(v.progress).toBe(0)
  land(9490, 200, b)
  expect(v.progress).toBe(1)
  collect(11000)
  land(12000, 200)
  collect(21000)
  land(22000, 200, b)
  expect(v.progress).toBe(1)
})

it('moves the crescent on the four second boundary', () => {
  const { run, a, b } = mission(75)
  expect(openTarget(run, a, 3999, 320)).toBe(true)
  expect(openTarget(run, a, 4000, 320)).toBe(false)
  expect(openTarget(run, b, 4000, 320)).toBe(true)
})

it('keeps the key unavailable until its marked fish is rescued', () => {
  const { run, v, collect, land, a, b } = mission(78)
  const key = run.fish.find(f => f.tool)!
  collect(100)
  expect(key.readyAt).toBe(Infinity)
  land(1000, 200, v.marked === a ? b : a)
  expect(v.progress).toBe(0)
  land(5000, 200, v.marked!)
  expect(v.progress).toBe(1)
  expect(key.readyAt).toBeLessThan(Infinity)
  collect(6500)
  expect(v.gates).toEqual([Infinity, Infinity])
})

it('keeps the order after a wrong catch', () => {
  const { v, a, b, land } = mission(79)
  const first = v.marked!
  const second = v.nextMarked!
  expect(second).toBeDefined()
  land(500, 200, first === a ? b : a)
  expect(v.marked).toBe(first)
  land(1500, 200, first)
  expect(v.progress).toBe(1)
  expect(v.marked).toBe(second)
  land(4500, 200, first)
  expect(v.marked).toBe(second)
  land(8100, 200, second)
  expect(v.progress).toBe(2)
  expect(v.marked).not.toBe(v.nextMarked)
})

it('needs the outer edge of each open gate and allows reopening after expiry', () => {
  const { v, collect, land } = mission(82)
  collect(0)
  land(1200, 320)
  land(13000, 150)
  expect(v.progress).toBe(0)
  collect(14000)
  land(15000, 150)
  collect(18000)
  land(19000, 150)
  expect(v.progress).toBe(1)
  land(20000, 470)
  expect(v.progress).toBe(2)
})

it('requires peak flow, then a fish, and counts both current directions independently', () => {
  const pin = mission(86)
  pin.collect(0)
  pin.land(1000, 200)
  expect(pin.v.progress).toBe(0)
  pin.collect(2800)
  pin.land(3100, 200)
  pin.land(3900, 200)
  expect(pin.v.progress).toBe(1)
  const tide = mission(87)
  for (const t of [0, 1000, 2000, 3000, 9000, 10500]) tide.land(t, 200)
  expect(tide.v.progress).toBe(4)
})

it('scores powered leaps only, with the apex belonging to the falling half', () => {
  const { run, v, a } = mission(98)
  a.offset = 0
  expect(missionSide(run, a, 700, 320)).toBe(0)
  v.powered = true
  expect(missionSide(run, a, 749, 320)).toBe(1)
  expect(missionSide(run, a, 750, 320)).toBe(2)
  expect(missionSide(run, a, 1500, 320)).toBe(0)
})

it('keeps the fast clean route and requires two stars for the Perfect route', () => {
  const { run, v } = mission(69)
  v.landings = 8
  expect(pondCount(run)).toBe(8)
  expect(pondStars(run)).toBe(3)
  v.errors = 1
  expect(pondStars(run)).toBe(2)
  run.perfects = precisionStars(69)
  run.elapsed = run.limit - 11000
  expect(pondStars(run)).toBe(3)
  run.elapsed++
  expect(pondStars(run)).toBe(1)
})

it.each([68, 72, 76, 80, 84, 88, 92, 96, 100])('leaves 290ms to begin each pull in stage %i', stage => {
  const { run, v } = mission(stage)
  for (run.cleanBeats = 0; run.cleanBeats < v.coast.pulls; run.cleanBeats++) {
    run.beats = run.cleanBeats
    preparePull(run)
    expect(v.holdMs - requiredPull(run)).toBeGreaterThanOrEqual(290)
  }
})

it('retains the first relay after a second-leg miss', () => {
  const { run } = mission(67)
  run.started = true
  run.phase = 'reel'
  run.caught = run.fish[0]
  run.combo = 2
  stepFishing(run, 10)
  expect(pondCount(run)).toBe(3)
  run.combo = 1
  run.phase = 'reel'
  stepFishing(run, 10)
  expect(pondCount(run)).toBe(3)
})

it.each([74, 86])('keeps the tool out of the path until stage %i credit or expiry', stage => {
  const { run, v, b, collect, land } = mission(stage)
  const tool = run.fish.find(f => f.tool)!
  collect(2800)
  const end = v.until
  expect(tool.readyAt).toBe(end)
  land(3100, 200)
  if (stage === 74) {
    expect(tool.readyAt).toBe(end)
    land(4700, 200, b)
  }
  expect(v.progress).toBe(1)
  expect(tool.readyAt).toBe(run.motion + 250)
  expect(tool.readyAt).toBeLessThan(end)
})
