import { expect, it } from 'vitest'
import { pondRun } from './fishing'
import { createFishingStore } from './fishingSave'
import { isDebris, isGiant, castFishing, fishingAimTarget, fishingFightCue, stepFishing, tugRod, stealMs } from './fishing.hot'
import { pondStars, recall, pondStages, pullCount, regions } from './pond.hot'

const fresh = { album: 0, motor: false }

it.each([1, 2, 3, 4])('can clear pond stage %i with timed casts on mobile', stage => {
  for (let seed = 1; seed <= 15; seed++) {
    const run = pondRun(seed, fresh, stage)
    run.waterScale = seed % 2 ? 1.2 : 2.25
    for (let i = 0; i < 3500 && run.phase !== 'done'; i++) {
      if (run.phase === 'aim') {
        const fish = run.fish[fishingAimTarget(run)]
        if (fish && !fish.visitor && (stage === 4 ? fish.kind === 'grouper' : stage === 2 ? fish.kind === 'puffer' :
          fish.kind !== 'boot')) castFishing(run)
      }
      if (run.phase === 'fight') run.held = ['pull', 'warning'].includes(fishingFightCue(run))
      stepFishing(run, 20)
    }
    expect(run.phase).toBe('done')
    expect(pondStars(run), 'seed ' + seed).toBeGreaterThan(0)
    expect(run.count.grouper).toBe(0)
  }
})

it('recalls an empty hook, spends time and breaks the streak', () => {
  const run = pondRun(4, fresh, 3)
  run.combo = 2
  castFishing(run)
  stepFishing(run, 100)
  expect(recall(run)).toBe(true)
  stepFishing(run, 200)
  expect(run).toMatchObject({ phase: 'aim', combo: 0, elapsed: 300 })
})

it.each([0, 1500, 2100])('punishes slow rescue after %i ms', delay => {
  const run = pondRun(5, fresh, 3)
  run.started = true
  run.phase = 'rescue'
  run.feedback = 'octopus'
  run.feedbackAt = 0
  stepFishing(run, stealMs + delay)
  if (delay) for (let i = 0; i < 5; i++) expect(tugRod(run)).toBe(true)
  stepFishing(run, delay ? 1000 : 2500)
  expect(run.elapsed).toBeGreaterThan(stealMs)
  expect(run.phase).toBe('aim')
  expect(run.limit).toBe(delay ? 40000 : 37000)
  expect(run.inkLeft > 0).toBe(delay !== 1500)
})

it('leaves open water for untimed casts in Puff Patrol', () => {
  let hits = 0
  for (let i = 1; i <= 1000; i++) {
    const run = pondRun(i, fresh, 2)
    run.waterScale = i % 2 ? 1.2 : 2.25
    run.started = true
    run.elapsed = (i * 7919) % 30000
    run.motion = run.elapsed + (i * 1723) % 10000
    run.angle = 0.91 * Math.sin(i * 2.39996)
    const target = run.fish[fishingAimTarget(run)]
    if (target && target.kind !== 'bomb') hits++
  }
  expect(hits).toBeGreaterThan(200)
  expect(hits).toBeLessThan(350)
})

it('settles the last hooked fish but rejects new casts after time runs out', () => {
  const run = pondRun(7, fresh, 1)
  run.started = true
  run.phase = 'reel'
  run.count.minnow = 2
  run.caught = run.fish[0]
  run.distance = 200
  run.elapsed = run.limit - 10
  stepFishing(run, 20)
  expect(run.phase).toBe('reel')
  stepFishing(run, 500)
  expect(pondStars(run)).toBe(1)
  expect(castFishing(run)).toBe(false)
})

it('deducts four seconds for a bomb and gives five for treasure', () => {
  for (const stage of [2, 3]) {
    const run = pondRun(11, fresh, stage)
    const item = run.fish.at(-1)!
    item.offset = item.speed = 0
    run.fish = [item]
    castFishing(run)
    stepFishing(run, 3000)
    expect(run.limit).toBe(stage === 2 ? 31000 : 45000)
  }
})

it.each(pondStages.map((level, i) => ({ level, stage: i + 1 })))('clears adventure stage $stage on both phone layouts', ({ level, stage }) => {
  for (let seed = 1; seed <= 20; seed++) {
    const run = pondRun(seed * 7919, fresh, stage)
    expect(run.spot).toBe(regions[Math.floor((stage - 1) / 4)])
    run.waterScale = seed % 2 ? 2.1 : 2.83
    for (let i = 0; i < 3600 && run.phase !== 'done'; i++) {
      if (run.phase === 'aim') {
        const fish = run.fish[fishingAimTarget(run, 0, level.metric === 'perfect')]
        if (fish && !fish.visitor && !isDebris(fish.kind) && fish.kind !== 'shield' &&
          (level.boss ? isGiant(fish.kind) : ['combo', 'fish', 'perfect'].includes(level.metric) || fish.kind === level.metric)) {
          castFishing(run)
        }
      }
      if (run.phase === 'fight') run.held = ['pull', 'warning'].includes(fishingFightCue(run))
      stepFishing(run, 20)
    }
    expect(pondStars(run), 'seed ' + seed).toBeGreaterThan(0)
    if (level.boss) expect(run.cleanBeats).toBe(pullCount(run))
  }
})

it('preserves four-stage saves and later regional stars', async () => {
  const store = createFishingStore()
  let raw = JSON.stringify({ version: 1, fishing: { pond: [3, 2, 1, 1] } })
  const adapter = { load: async () => raw, save: async (data: string) => { raw = data } }
  await store.init(adapter)
  const pond = [...store.read().pond!]
  expect(pond.indexOf(0)).toBe(4)
  pond[15] = 3
  store.update({ pond })
  const restored = createFishingStore()
  await restored.init(adapter)
  expect(restored.read().pond).toEqual([3, 2, 1, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 3])
})

function aimAt(stage: number, kind: string) {
  const run = pondRun(10, fresh, stage)
  const item = run.fish.find(f => kind === 'visitor' ? f.visitor : f.kind === kind)!
  item.offset = item.speed = 0
  run.fish = [item]
  return run
}

it('consumes the magnet on the next cast without inflating the perfect zone', () => {
  const run = aimAt(7, 'visitor')
  castFishing(run)
  stepFishing(run, 2100)
  expect(run.magnet).toBe(true)
  const fish = pondRun(10, fresh, 1).fish[0]
  fish.center = 360
  fish.offset = fish.speed = 0
  run.fish = [fish]
  run.angle = 0
  expect(fishingAimTarget(run)).toBe(0)
  castFishing(run)
  stepFishing(run, 1200)
  expect(run.magnet).toBe(false)
  expect(run.perfects).toBe(0)
  expect(run.count.minnow).toBe(1)
})

it.each([[5, 'bomb'], [11, 'boot']] as const)('blocks a hazard once in stage %i', (stage, hazard) => {
  const run = aimAt(stage, hazard)
  run.shield = true
  const limit = run.limit
  castFishing(run)
  stepFishing(run, 800)
  expect(run.shield).toBe(false)
  expect(run.phase).toBe('aim')
  expect(run.limit).toBe(limit)
  expect(run.blockedAt).toBeGreaterThan(0)
  expect(run.inkLeft).toBe(0)
})

it('gives clock time without a catch or perfect and counts prism fish once', () => {
  const run = aimAt(6, 'visitor')
  castFishing(run)
  stepFishing(run, 2400)
  expect(run.limit).toBe(47000)
  expect(run.count.minnow).toBe(0)
  expect(run.perfects).toBe(0)
  const rare = pondRun(10, fresh, 6).fish[2]
  rare.offset = rare.speed = 0
  run.fish = [rare]
  run.angle = 0
  castFishing(run)
  stepFishing(run, 5000)
  expect(run.rareCaught).toBe(true)
  expect(rare.rare).toBe(false)
  expect(run.perfects).toBe(1)
  expect(run.limit).toBe(48000)
  expect(run.awarded).toBe(270)
})

it.each([4, 8, 12, 16])('does not reward holding through red or fighting past the deadline in stage %i', stage => {
  const kind = pondStages[stage - 1].boss!
  const run = aimAt(stage, kind)
  castFishing(run)
  run.held = true
  stepFishing(run, 6400)
  expect(run.phase).toBe('splash')
  expect(run.slips).toBe(2)
  expect(pondStars(run)).toBe(0)
  const late = aimAt(stage, kind)
  late.elapsed = late.limit - 1600
  castFishing(late)
  stepFishing(late, 1500)
  expect(late.phase).toBe('fight')
  stepFishing(late, 100)
  expect(late.phase).toBe('done')
  expect(pondStars(late)).toBe(0)
})

it('reserves the third boss star for clean wins and scores time boundaries', () => {
  const run = pondRun(1, fresh, 16)
  run.bossLanded = true
  run.elapsed = run.limit - 12000
  expect(pondStars(run)).toBe(3)
  run.slips = 1
  expect(pondStars(run)).toBe(2)
  run.elapsed = run.limit - 5000
  expect(pondStars(run)).toBe(2)
  run.elapsed += 10
  expect(pondStars(run)).toBe(1)
})
