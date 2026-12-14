import { nextAdventure as suggestedStage, route as activeRoute } from './adventure'
import { gear, charmRanks } from './fishingCharms'
import { active } from './voyage.hot'
import type { FishingRun } from './fishing.hot'
import { expect, it } from 'vitest'
import { pondRun } from './fishing'
import { createFishingStore } from './fishingSave'
import { fishingMeterPercent, bossWarning, fightCycle, fishingLeadAngle, releasePercent, rescuePercent, rescueMs, dodgeMs, isDebris, isGiant, castFishing, fishingAimTarget, fishingFightCue, stepFishing, tugRod, stealMs } from './fishing.hot'
import { pondStars, recall, pondStages, pullCount, regions } from './pond.hot'

const fresh = { album: 0, motor: false }

it.each([
  [3, 366, 405], [7, 405, 443], [9, 444, 474], [15, 444, 493],
])('opens deeper fish and reward lanes in stage %i', (stage, deep, bonus) => {
  const { fish } = pondRun(1, fresh, stage)
  expect(Math.max(...fish.filter(f => !f.visitor).map(f => f.y))).toBe(deep)
  expect(fish.find(f => f.visitor)?.y).toBe(bonus)
})

it('keeps the tutorial bomb between the two pufferfish', () => {
  const { fish } = pondRun(1, fresh, 2)
  const [first, second] = fish.filter(f => f.kind === 'puffer')
  const bomb = fish.find(f => f.kind === 'bomb')!
  expect(bomb.y).toBeGreaterThan(first.y)
  expect(bomb.y).toBeLessThan(second.y)
})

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
      if (run.phase === 'fight') run.held = fishingFightCue(run) === 'pull'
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

it('allows a 180 ms reaction to the stage 19 aim ring on both phone layouts', () => {
  let clears = 0
  for (let seed = 1; seed <= 20; seed++) {
    const run = pondRun(seed * 7919, fresh, 19)
    run.waterScale = seed % 2 ? 1.94 : 2.67
    for (let t = 0; t < 70000 && run.phase !== 'done'; t += 20) {
      if (run.phase === 'aim' && chooseTarget(run)) {
        stepFishing(run, 180)
        castFishing(run)
      }
      stepFishing(run, 20)
    }
    if (pondStars(run)) clears++
  }
  expect(clears).toBeGreaterThanOrEqual(16)
})

function chooseTarget(run: FishingRun) {
  const level = pondStages[run.stage - 1]
  const v = run.voyage
  const needsTool = v?.tool && !v.marked && (!active(v, run.motion) || run.stage === 38 || run.stage === 50)
  const perfect = level.metric === 'perfect' || (v?.tool === 'pearl' && run.stage === 66 && !needsTool)
  const fish = run.fish[fishingAimTarget(run, 0, perfect)]
  if (!fish) return false
  if (needsTool) return fish.tool === v.tool
  return !fish.visitor && !isDebris(fish.kind) && fish.kind !== 'shield' &&
    (level.boss ? isGiant(fish.kind) : ['combo', 'fish', 'perfect', 'task'].includes(level.metric) || fish.kind === level.metric)
}

function earnedRanks(stage: number) {
  const index = activeRoute.indexOf(stage)
  // Keep legacy encounters covered with the kit available on the original route.
  if (index < 0) return Array(Math.floor((stage - 1) / 4)).fill(1)
  const prior = activeRoute.slice(0, index)
  return charmRanks(pondStages.map((_, i) => Number(prior.includes(i + 1))))
}

const route = pondStages.map((level, i) => ({ level, stage: i + 1, equipped: false }))
const charmRoute = route.slice(4).map(row => ({ ...row, equipped: true }))
const idealRoute = [
  ...route.map(row => ({ ...row, mode: 'original' })),
  ...charmRoute.map(row => ({ ...row, mode: 'empty' })),
  ...charmRoute.map(row => ({ ...row, mode: 'earned' })),
]
it.each(idealRoute)('clears adventure stage $stage on both phone layouts ($mode)', ({ level, stage, equipped, mode }) => {
  // New slots receive their milestone reward.
  const kit = equipped ? gear(earnedRanks(stage), mode === 'empty' ? [] : [1,3,6]) : undefined
  let best = 0
  for (let seed = 1; seed <= 20; seed++) {
    const run = pondRun(seed * 7919, fresh, stage, kit)
    expect(run.spot).toBe(regions[Math.floor((stage - 1) / 4)].spot)
    run.waterScale = level.coast ? (seed % 2 ? 1.94 : 2.67) : seed % 2 ? 2.1 : 2.83
    for (let i = 0; i < 3600 && run.phase !== 'done'; i++) {
      if (run.phase === 'aim') {
        if (chooseTarget(run)) {
          castFishing(run)
        }
      }
      if (run.phase === 'fight') run.held = fishingFightCue(run) === 'pull'
      stepFishing(run, 20)
    }
    expect(pondStars(run), 'seed ' + seed).toBeGreaterThan(0)
    best = Math.max(best, pondStars(run))
    if (level.boss) expect(run.cleanBeats).toBe(pullCount(run))
  }
  expect(best).toBe(3)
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
  expect(restored.read().pond).toEqual([3, 2, 1, 1, ...Array(11).fill(0), 3, ...Array(pondStages.length - 16).fill(0)])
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

it.each(activeRoute.filter(id => pondStages[id - 1].boss))('resets the hold meter for every boss rhythm in stage %i', id => {
  const run = aimAt(id, pondStages[id - 1].boss!)
  castFishing(run)
  stepFishing(run, 1000)
  stepFishing(run, run.beatAt - run.motion)
  for (let beat = 0; beat < 2; beat++) {
    expect(run.phase).toBe('fight')
    expect(run.cleanBeats).toBe(beat)
    expect(fishingMeterPercent(run)).toBe(0)
    const hold = run.voyage?.holdMs || pondStages[id - 1].rhythm![beat * 2 + 1] + 800
    const cycle = fightCycle(run)
    run.held = true
    const half = Math.floor(hold / 20) * 10
    stepFishing(run, half)
    expect(fishingMeterPercent(run)).toBeCloseTo(50, -1)
    stepFishing(run, hold - half - 10)
    expect(bossWarning(run)).toBe(true)
    expect(fishingMeterPercent(run)).toBe(99)
    stepFishing(run, 10)
    expect(fishingFightCue(run)).toBe('release')
    expect(fishingMeterPercent(run)).toBe(100)
    run.held = false
    stepFishing(run, cycle - hold)
  }
})

it('waits for the first Koi release without spending the star budget', () => {
  const run = aimAt(4, 'grouper')
  castFishing(run)
  run.held = true
  stepFishing(run, 1000)
  stepFishing(run, run.beatAt - run.motion + 1210)
  expect(bossWarning(run)).toBe(false)
  stepFishing(run, 10)
  expect(bossWarning(run)).toBe(true)
  stepFishing(run, 400)
  expect(bossWarning(run)).toBe(false)
  expect(fishingFightCue(run)).toBe('release')
  const elapsed = run.elapsed
  stepFishing(run, 5000)
  expect(run.elapsed).toBe(elapsed)
  expect(run.slips).toBe(0)
  run.held = false
  stepFishing(run, 10)
  expect(run.releaseGrade).toBe('good')
  stepFishing(run, 990)
  expect(run.elapsed - elapsed).toBe(530)
  expect(run.cleanBeats).toBe(1)
  run.held = true
  stepFishing(run, 1270 + 350)
  expect(releasePercent(run)).toBe(50)
  stepFishing(run, 350)
  expect(run.slips).toBe(1)
})

it('keeps the boosted opening sweep in sync with cast prediction', () => {
  const run = pondRun(1, fresh, 4)
  const start = run.aimPhase
  const predicted = fishingLeadAngle(run, 1000)
  stepFishing(run, 1000)
  expect(run.aimPhase - start).toBeCloseTo(0.46)
  expect(run.angle).toBeCloseTo(predicted)
})

it.each(regions.map((_, i) => (i + 1) * 4))('does not reward holding through red or fighting past the deadline in stage %i', stage => {
  const kind = pondStages[stage - 1].boss!
  const run = aimAt(stage, kind)
  castFishing(run)
  stepFishing(run, 1000)
  stepFishing(run, run.beatAt - run.motion)
  if (run.stage === 4) stepFishing(run, fightCycle(run))
  run.held = true
  for (let i = 0; i < 800 && run.phase === 'fight'; i++) stepFishing(run, 10)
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

it('finishes the route before recommending the lowest-rated stage for replay', () => {
  const stars = pondStages.map(() => 3)
  expect(suggestedStage(stars)).toBe(100)
  stars[1] = 2
  stars[5] = 1
  stars[6] = 1
  stars[15] = 0 // archived boss
  stars[13] = 0
  expect(suggestedStage(stars)).toBe(14)
  stars[13] = 3
  expect(suggestedStage(stars)).toBe(6)
  stars[5] = stars[6] = 3
  expect(suggestedStage(stars)).toBe(2)
})

it.each([dodgeMs, dodgeMs + 10, rescueMs - 10, rescueMs])('ties rescue cues and penalties to game time at %i ms', delay => {
  const run = aimAt(3, 'boot')
  castFishing(run)
  stepFishing(run, 2000)
  expect(run.phase).toBe('rescue')
  stepFishing(run, run.feedbackAt + stealMs - run.motion)
  expect(rescuePercent(run)).toBe(100)
  stepFishing(run, delay)
  expect(rescuePercent(run)).toBe(Math.ceil(100 * (rescueMs - delay) / rescueMs))
  for (let i = 0; i < 5; i++) expect(tugRod(run)).toBe(delay < rescueMs)
  expect(rescuePercent(run)).toBe(0)
  stepFishing(run, 1000)
  expect(run.inkLeft > 0).toBe(delay > dodgeMs)
  expect(run.limit).toBe(delay === rescueMs ? 37000 : 40000)
})

it('keeps the third-star penalty after re-hooking a boss resets fight lives', () => {
  const run = aimAt(4, 'grouper')
  castFishing(run)
  stepFishing(run, 1000)
  stepFishing(run, run.beatAt - run.motion)
  if (run.stage === 4) stepFishing(run, fightCycle(run))
  run.held = true
  for (let i = 0; i < 800 && run.phase === 'fight'; i++) stepFishing(run, 10)
  expect(run.lostGrip).toBe(true)
  stepFishing(run, 5000)
  run.angle = 0
  expect(castFishing(run)).toBe(true)
  for (let i = 0; i < 400 && run.phase !== 'done'; i++) {
    if (run.phase === 'fight') run.held = fishingFightCue(run) !== 'release'
    stepFishing(run, 20)
  }
  expect(run.slips).toBe(0)
  expect(run.bossLanded).toBe(true)
  expect(run.limit - run.elapsed).toBeGreaterThanOrEqual(12000)
  expect(pondStars(run)).toBe(2)
})

function playDelayed(run: FishingRun, seed: number) {
  const level = pondStages[run.stage - 1]
  run.waterScale = level.coast ? (seed % 2 ? 1.94 : 2.67) : 2.83
  let castAt = -1
  let changedAt = 0
  let holding = false
  for (let t = 0; t < 80000 && run.phase !== 'done'; t += 20) {
    if (run.phase === 'aim' && castAt === t) {
      castFishing(run)
      castAt = -1
    } else if (run.phase === 'aim' && castAt < 0 && t % 80 === 0) {
      if (chooseTarget(run)) {
        castAt = t + 120
      }
    }
    if (run.phase === 'fight') {
      const pull = fishingFightCue(run) === 'pull'
      if (holding !== pull) {
        holding = pull
        changedAt = t
      }
      if (t >= changedAt + 160) run.held = holding
    }
    stepFishing(run, 20)
  }
}

// A reproducible timing regression check, not an estimate of human win rates.
it.each([...route, ...charmRoute])('keeps stage $stage playable with delayed input (rod $equipped)', ({ level, stage, equipped }) => {
  const kit = equipped ? gear(earnedRanks(stage), []) : undefined
  let wins = 0
  for (let seed = 1; seed <= 60; seed++) {
    const run = pondRun(seed * 7919, fresh, stage, kit)
    playDelayed(run, seed)
    if (pondStars(run)) wins++
  }
  if (process.env.CHARM_REPORT) process.stdout.write([stage,level.name,level.metric,level.target,level.seconds,level.hazard,level.tool,level.pulls,wins,equipped].join(',') + '\n')
  expect(wins).toBeGreaterThanOrEqual(30)
})

it.each([16, 64, 68, 100])('restores a %i-stage route and resumes at the right region or star hunt', async count => {
  const stars = Array(count).fill(3)
  stars[7] = 1
  const store = createFishingStore()
  const raw = JSON.stringify({ version: 1, fishing: { pond: stars, festival: { album: 7, motor: true } } })
  await store.init({ load: async () => raw, save: async () => {} })
  const saved = store.read()
  expect(saved.pond).toEqual([...stars, ...Array(pondStages.length - count).fill(0)])
  expect(saved.festival).toEqual({ album: 7, motor: true })
  expect(suggestedStage(saved.pond!)).toBe(count === pondStages.length ? 100 : count + 1)
})

it('gives every coast its own species and boss and keeps tools out of boss fights', () => {
  expect(pondStages).toHaveLength(100)
  expect(new Set(regions.map(r => r.name)).size).toBe(25)
  const extra = pondStages.slice(16)
  expect(new Set(extra.map(s => s.coast?.species)).size).toBe(21)
  expect(new Set(extra.filter(s => s.boss).map(s => s.name)).size).toBe(21)
  expect(new Set(extra.map(s => s.tool).filter(Boolean)).size).toBe(10)
  for (const [i, stage] of extra.entries()) {
    const run = pondRun(5, fresh, i + 17)
    expect(run.fish[0].species).toBe(stage.boss ? stage.name : stage.coast?.species)
    expect(run.fish.filter(f => f.tool)).toHaveLength(i % 4 === 1 ? 1 : 0)
  }
})

it.each(pondStages.flatMap((s, i) => s.tool ? [i + 1] : []))('respawns the tool in stage %i without scoring it as a fish', stage => {
  const run = aimAt(stage, 'visitor')
  const item = run.fish[0]
  expect(fishingAimTarget(run)).toBe(0)
  castFishing(run)
  stepFishing(run, 400)
  expect(run.feedback).toBe('tool')
  expect(run.voyage!.landings).toBe(0)
  expect(run.score).toBe(0)
  expect(item.readyAt).toBeGreaterThan(run.motion)
  stepFishing(run, stage === 30 ? 6500 : stage === 74 ? 9500 : 3700)
  expect(item.readyAt).toBe(0)
  expect(run.phase).toBe('aim')
})

it('consumes the knot once and counts a protected miss against the third star', () => {
  const run = aimAt(34, 'visitor')
  run.combo = 2
  castFishing(run)
  stepFishing(run, 400)
  for (const expected of [2, 0]) {
    castFishing(run)
    recall(run)
    stepFishing(run, 50)
    expect(run.combo).toBe(expected)
    expect(run.voyage!.charges).toBe(0)
    expect(run.lostGrip).toBe(true)
  }
})

it('uses the Sinker for exactly one cast and restores normal speed on recall', () => {
  const run = aimAt(42, 'visitor')
  castFishing(run)
  stepFishing(run, 400)
  run.fish = [pondRun(1, fresh, 42).fish[0]]
  for (const distance of [54.6, 42]) {
    castFishing(run)
    stepFishing(run, 100)
    expect(run.distance).toBeCloseTo(distance)
    recall(run)
    stepFishing(run, 400)
  }
})

it.each(pondStages.flatMap((s, i) => s.tool ? [i + 1] : []))('requires its tool before awarding stage %i progress', stage => {
  const run = pondRun(393, fresh, stage)
  run.fish = run.fish.filter(f => !f.tool)
  for (let i = 0; i < 800 && run.voyage!.landings < 2; i++) {
    if (run.phase === 'aim' && fishingAimTarget(run) >= 0) castFishing(run)
    stepFishing(run, 20)
  }
  expect(run.voyage!.landings).toBeGreaterThan(0)
  expect(run.voyage!.progress).toBe(0)
  expect(pondStars(run)).toBe(0)
})

it('takes a photo at contact and treats the trench jelly as a hazard', () => {
  for (const stage of [25, 59]) {
    const run = pondRun(100, fresh, stage)
    const jelly = run.fish.find(f => f.species === 'Jellyfish')!
    jelly.offset = jelly.speed = 0
    run.fish = [jelly]
    run.motion = 900
    const limit = run.limit
    castFishing(run)
    stepFishing(run, 700)
    expect(run.phase).toBe('aim')
    expect(run.voyage!.landings).toBe(stage === 25 ? 1 : 0)
    expect(run.limit).toBe(stage === 25 ? limit + 1000 : limit - 1500)
  }
})

it.each([17, 18, 19])('keeps resting mudskippers facing their last hop in stage %i', stage => {
  const run = pondRun(73129, fresh, stage)
  let idleTurns = 0
  let movingTurns = 0
  for (let i = 0; i < 1200; i++) {
    const before = run.fish.map(f => ({ x: f.x, direction: f.direction }))
    stepFishing(run, 10)
    run.fish.forEach((f, j) => {
      if (f.species !== 'Mudskipper' || before[j].direction === f.direction) return
      if (Math.abs(f.x - before[j].x) < 1e-6) idleTurns++
      else movingTurns++
    })
  }
  expect(idleTurns).toBe(0)
  expect(movingTurns).toBeGreaterThan(0)
})

// Compare the same delayed decisions on the same fish layouts.
it.each([
  [25, [1,2,4], [2,4,6]],
  [27, [1,2,4], [2,4,6]],
  [31, [2,4,7], [1,2,4]],
  [35, [1,2,7], [2,4,6]],
  [43, [2,4,7], [4,7,10]],
  [47, [1,5,8], [2,9,11]],
  [48, [1,3,10], [3,7,10]],
  [51, [2,4,12], [4,5,7]],
  [52, [1,3,10], [3,10]],
  [56, [3,10,13], [3,7,13]],
  [60, [3,10,13], [1,3,10]],
  [63, [1,8,15], [2,9,11]],
  [64, [3,10,13], [1,3,10]],
  [67, [1,5,8], [2,9,11]],
  [71, [1,7,17], [2,4,6]],
  [72, [3,13,16], [1,3,10]],
  [75, [2,9,18], [1,4,7]],
  [76, [3,13,16], [3,10,14]],
  [79, [2,7,18], [2,4,6]],
  [80, [3,13,16], [1,3,10]],
  [83, [4,6,12], [4,7,20]],
  [84, [3,13,16], [1,3,10]],
  [87, [1,7,18], [2,9,15]],
  [88, [3,13,16], [1,3,10]],
  [92, [3,10,14], [3,13,16]],
  [95, [1,5,8], [2,9,22]],
  [96, [3,13,16], [1,3,10]],
  [99, [4,6,12], [2,4,7]],
  [34, [1,5,8], [2,4,6]],
  [39, [1,2,9], [1,4,8]],
  [55, [1,5,8], [1,4,6]],
  [59, [1,2,9], [4,6,12]],
  [68, [3,13,16], [3,10,14]],
  [74, [2,9,18], [1,4,7]],
  [91, [4,7,12], [4,21,22]],
  [98, [2,19,20], [1,4,7]],
  [100, [3,13,16], [3,14,23]],
] as const)('compares earned gear on stage %i', (stage, a, b) => {
  const pond = earnedRanks(stage)
  const results: number[] = []
  const base = new Map<number, number>()
  for (const ids of [[], a, b]) {
    const paired: number[] = []
    const equipment = gear(pond, ids)
    expect(equipment.ids.filter(Boolean)).toEqual(ids)
    const remaining: number[] = []
    for (let seed = 1; seed <= 60; seed++) {
      const run = pondRun(seed * 7919, fresh, stage, equipment)
      playDelayed(run, seed)
      if (pondStars(run)) {
        const left = run.limit - run.elapsed
        remaining.push(left)
        if (!ids.length) base.set(seed, left)
        else if (base.has(seed)) paired.push(left - base.get(seed)!)
      }
    }
    results.push(remaining.length)
    paired.sort((x,y) => x-y)
    remaining.sort((x,y) => x-y)
    if (process.env.CHARM_REPORT) process.stdout.write([stage, ids.join('+'), remaining.length, remaining[remaining.length >> 1], paired[paired.length >> 1]].join(',') + '\n')
    expect(remaining.length).toBeGreaterThanOrEqual(30)
  }
  if (stage === 55) expect(Math.min(results[1], results[2]) - results[0]).toBeGreaterThanOrEqual(6)
}, 30000)
