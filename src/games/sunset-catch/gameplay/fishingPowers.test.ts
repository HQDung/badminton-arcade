import { expect, it } from 'vitest'
import { route } from '../modes/pond/adventure'
import { makeFishingRun, pondRun } from './fishing'
import { castFishing, fishAvailable, fishingAimTarget, fishingLeadAngle, hookRadius, rodX, rodY, stepFishing } from './fishing.hot'
import { powers, takePower, usePower, type Power } from './fishingPowers.hot'
import { pondStages, recall } from '../modes/pond/pond.hot'
import { createFishingStore } from '../save/fishingSave'

const festival = { album: 0, motor: false }
const stage = (n: number, seed = 73129) => pondRun(seed, festival, route[n - 1])

it('introduces each power on the displayed stage and deals unique, repeatable choices', () => {
  for (const [i, id] of route.entries()) {
    const run = stage(i + 1)
    const drops = run.fish.flatMap(f => f.power ? [f.power] : [])
    expect(new Set(drops).size).toBe(drops.length)
    expect(drops.length).toBeGreaterThanOrEqual(i < 2 ? 1 : 2)
    expect(drops.length).toBeLessThanOrEqual(3)
    expect(stage(i + 1).fish).toEqual(run.fish)
    for (const key of Object.keys(powers) as Power[]) {
      if (powers[key].unlock === i + 1) expect(drops).toContain(key)
      if (powers[key].unlock > i + 1) expect(drops).not.toContain(key)
    }
    if (pondStages[id - 1].boss) expect(drops, String(id)).not.toContain('turbo')
  }
  expect(makeFishingRun(7).fish.some(f => f.power)).toBe(false)
})

it('staggers drops across distinct depths within the cast arc and varies the layout on retry', () => {
  for (const seed of [7, 73129, 123456789]) {
    for (const id of route) {
      const { fish } = pondRun(seed, festival, id)
      const drops = fish.filter(f => f.power)
      for (const [i, item] of drops.entries()) {
        const delay = item.appearsAt! - (i ? drops[i - 1].appearsAt! : 0)
        expect(delay).toBeGreaterThanOrEqual(i ? 5000 : 4000)
        expect(delay).toBeLessThanOrEqual(i ? 7000 : 6000)
        for (const other of fish) {
          if (other !== item) expect(Math.abs(item.y - other.y), 'stage ' + id).toBeGreaterThan(other.power ? 50 : 15)
        }
        expect(Math.abs(item.center! - rodX) + item.span).toBeLessThan((item.y - rodY) * Math.tan(.91))
      }
    }
  }
  const layout = (seed: number) => stage(15, seed).fish.filter(f => f.power).map(f => [f.appearsAt, f.center, f.y])
  expect(layout(1)).not.toEqual(layout(2))
})

it('waits for play, freezes the schedule with the clock and never intercepts a cast in flight', () => {
  const run = stage(1)
  const item = run.fish.find(f => f.power)!
  item.center = 320
  item.speed = item.offset = 0
  run.fish = [item, { ...run.fish[0], center: 50, span: 0, y: 455 }]
  stepFishing(run, 15000)
  run.angle = 0
  expect(fishAvailable(run, item, 0)).toBe(false)
  expect(fishingAimTarget(run)).toBe(-1)
  expect(takePower(run, item)).toBe(false)
  castFishing(run)
  recall(run)
  stepFishing(run, item.appearsAt! - 10)
  run.slots[0] = 'timeFreeze'
  usePower(run, 0)
  stepFishing(run, 5000)
  expect(fishAvailable(run, item, 0)).toBe(false)
  run.angle = 0
  castFishing(run)
  stepFishing(run, 10)
  expect(fishAvailable(run, item, 0)).toBe(false)
  stepFishing(run, 2200)
  expect(run.limit).toBe(35000)
  expect(fishAvailable(run, item, 0)).toBe(true)
  run.angle = 0
  castFishing(run)
  stepFishing(run, 1200)
  expect(run.limit).toBe(40000)
  expect(fishAvailable(run, item, 0)).toBe(false)
})

it('catches a power with a normal cast and arms it only on tap, once', () => {
  const run = stage(3)
  const item = run.fish.find(f => f.power === 'shield')!
  run.fish = [item]
  run.started = true
  stepFishing(run, item.appearsAt!)
  for (let i = 0; i < 600 && fishingAimTarget(run) < 0; i++) stepFishing(run, 20)
  expect(fishingAimTarget(run)).toBe(0)
  castFishing(run)
  stepFishing(run, 1400)
  expect(run).toMatchObject({ shield: false, slots: ['shield', null], score: 0, perfects: 0, phase: 'aim' })
  expect(takePower(run, item)).toBe(false)
  expect(usePower(run, 0)).toBe(true)
  expect(usePower(run, 0)).toBe(false)
  run.combo = 2
  for (const combo of [2, 0]) {
    castFishing(run)
    recall(run)
    stepFishing(run, 20)
    expect(run.combo).toBe(combo)
    expect(run.shield).toBe(false)
  }
})

it('keeps two independent slots and leaves extra time available when full', () => {
  const run = stage(15)
  run.started = true
  const item = run.fish[0]
  const shield = { ...item, power: 'shield' as const }
  const bonus = { ...item, power: 'extraTime' as const }
  run.slots = ['fishFreeze', 'turbo']
  expect(fishAvailable(run, shield, 7)).toBe(false)
  expect(takePower(run, shield)).toBe(false)
  const limit = run.limit
  expect(takePower(run, bonus)).toBe(true)
  expect(run.limit).toBe(limit + 5000)
  expect(usePower(run, 0)).toBe(true)
  expect(fishAvailable(run, shield, 7)).toBe(true)
  expect(takePower(run, shield)).toBe(true)
  expect(run.slots).toEqual(['shield', 'turbo'])
  expect(usePower(run, 1)).toBe(true)
  expect(run.turboUntil).toBe(5000)
  expect(run.iceUntil).toBe(4000)
  run.phase = 'done'
  expect(usePower(run, 0)).toBe(false)
  expect(stage(15)).toMatchObject({ slots: [null, null], turboUntil: 0, iceUntil: 0, shield: false })
})

it('freezes the stage clock and frenzy while aim, catches and motion continue', () => {
  const run = stage(15)
  run.started = true
  run.elapsed = run.limit - 500
  run.frenzyUntil = run.elapsed + 100
  run.slots[0] = 'timeFreeze'
  usePower(run, 0)
  const angle = fishingLeadAngle(run, 300)
  stepFishing(run, 300)
  expect(run.angle).toBeCloseTo(angle)
  expect(run.angle).not.toBe(0)
  stepFishing(run, 4700)
  expect(run.motion).toBe(5000)
  expect(run.frenzyUntil - run.elapsed).toBe(100)
  expect(run.limit - run.elapsed).toBe(500)
  stepFishing(run, 500)
  expect(run.phase).toBe('done')
})

it('holds both fish coordinates, thaws smoothly and only slows a boss', () => {
  const run = stage(17)
  run.started = true
  stepFishing(run, 1370)
  const before = run.fish.filter(f => f.species).map(f => [f.x, f.y])
  run.slots[0] = 'fishFreeze'
  usePower(run, 0)
  stepFishing(run, 4000)
  expect(run.fish.filter(f => f.species).map(f => [f.x, f.y])).toEqual(before)
  expect(run.elapsed).toBe(5370)
  stepFishing(run, 10)
  expect(Math.abs(run.fish[0].x - before[0][0])).toBeLessThan(6)
  const slow = stage(20)
  const normal = stage(20)
  slow.started = normal.started = true
  slow.slots[0] = 'fishFreeze'
  usePower(slow, 0)
  stepFishing(slow, 1000)
  stepFishing(normal, 350)
  expect(slow.fish[0].x).toBeCloseTo(normal.fish[0].x)
})

it('spends magnet charges on exactly the next two casts, including recalls', () => {
  const run = stage(14)
  const fish = run.fish[0]
  const base = hookRadius(run, fish, 0)
  run.started = true
  run.slots[0] = 'magnet'
  usePower(run, 0)
  for (const extra of [22, 22, 0]) {
    castFishing(run)
    expect(hookRadius(run, fish, 0)).toBe(base + extra)
    recall(run)
    stepFishing(run, 20)
  }
})

it('triples the reel distance mid-pull and expires after five seconds', () => {
  const run = stage(14)
  run.started = true
  run.slots[0] = 'turbo'
  run.phase = 'reel'
  run.distance = 300
  const normal = { ...run }
  usePower(run, 0)
  stepFishing(run, 100)
  stepFishing(normal, 100)
  expect(300 - run.distance).toBeCloseTo(3 * (300 - normal.distance))
  stepFishing(run, 4900)
  run.phase = 'reel'
  run.distance = 300
  stepFishing(run, 10)
  expect(300 - run.distance).toBeCloseTo(run.reelSpeed * 10)
})

it('imports old rod unlocks without writing the removed equipment or the temporary bag', async () => {
  let raw = JSON.stringify({ version: 2, fishing: { pond: [3], ranks: Array(15).fill(1), rodSkin: 5, adventureLoadout: [1, 2] } })
  const store = createFishingStore()
  await store.init({ load: async () => raw, save: async data => { raw = data } })
  store.update({ best: 10 })
  await store.flush()
  const data = JSON.parse(raw).fishing
  expect(data).toMatchObject({ rodProgress: 15, rodSkin: 5 })
  expect(data.pond[0]).toBe(3)
  for (const key of ['ranks', 'adventureLoadout', 'slots']) expect(data).not.toHaveProperty(key)
})
