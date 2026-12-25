import { expect, it } from 'vitest'
import { pondRun } from '../../gameplay/fishing'
import { lineLoad, diveMs, tapBoss, bossFeint, castFishing, fightCycle, fishingAimTarget, fishingFightCue, fishingRadius, stepFishing, rehookDuration, rehookZone, weakpointX, rodX, rodY } from '../../gameplay/fishing.hot'
import { pondStars } from '../pond/pond.hot'
import { bossSwimX, pinDuration, useTool } from './voyage.hot'
import { requiredPull, upcomingPull } from './voyageBoss.hot'

const fresh = { motor: false, album: 0 }

function fight(stage: number, seed = 10) {
  const run = pondRun(seed, fresh, stage)
  const boss = run.fish[0]
  boss.offset = boss.speed = 0
  run.fish = [boss]
  const tx = weakpointX(run, boss, 320, boss.direction)
  if (tx !== 320) run.angle = Math.atan2(tx - rodX, boss.y - rodY)
  castFishing(run)
  stepFishing(run, 1000)
  expect(run.phase).toBe('fight')
  stepFishing(run, run.beatAt - run.motion)
  return run
}

function cleanPull(run: ReturnType<typeof fight>) {
  const cycle = fightCycle(run)
  const hold = run.voyage!.holdMs
  run.held = true
  stepFishing(run, hold)
  expect(fishingFightCue(run)).toBe('release')
  run.held = false
  stepFishing(run, cycle - hold)
}

it('matches smaller voyage targets and keeps the tool radius', () => {
  const run = pondRun(1, fresh, 30)
  expect(fishingRadius(run.fish[0], 0)).toBe(23)
  expect(fishingRadius(run.fish.find(f => f.tool)!, 0)).toBe(32)
  expect(fishingRadius(pondRun(1, fresh, 25).fish[0], 0)).toBe(25)
  expect(fishingRadius(pondRun(1, fresh, 32).fish[0], 0)).toBe(36)
})

it('ends the pin challenge after the third effect expires', () => {
  const run = pondRun(1, fresh, 30)
  const pin = run.fish.find(f => f.tool)!
  run.started = true
  for (let i = 2; i >= 0; i--) {
    useTool(run, pin)
    expect(run.voyage!.pins).toBe(i)
    stepFishing(run, pinDuration - 10)
    expect(run.phase).toBe('aim')
    stepFishing(run, 10)
  }
  expect(pin.readyAt).toBe(Infinity)
  expect(run.phase).toBe('done')
  expect(pondStars(run)).toBe(0)
})

it.each(Array.from({length: 21}, (_, i) => 20 + 4 * i))('rejects automatic 800ms pulls on boss %i', stage => {
  const run = fight(stage)
  for (let i = 0; i < 1200 && run.phase === 'fight'; i++) {
    const age = run.motion - run.beatAt
    run.held = age >= 160 && age < 960
    stepFishing(run, 20)
  }
  expect(run.feedback).toBe('escaped')
  expect(run.bossLanded).toBe(false)
})

it.each([20, 48, 56, 68, 76, 92, 100])('keeps two pulls on tap and one on timeout for boss %i', stage => {
  for (const timely of [true, false]) {
    const run = fight(stage)
    cleanPull(run)
    cleanPull(run)
    expect(run).toMatchObject({ phase: 'aim', cleanBeats: 2, caught: null })
    const elapsed = run.elapsed
    stepFishing(run, diveMs - 10)
    expect(tapBoss(run, 0, 0, 1)).toBe(false)
    expect(castFishing(run)).toBe(false)
    stepFishing(run, 10)
    expect(run.elapsed).toBe(elapsed)
    const dur = rehookDuration(run)
    expect(run.voyage!.rehookUntil - run.motion).toBe(dur)
    expect(tapBoss(run, 200, 0, 1)).toBe(false)
    if (!timely) stepFishing(run, dur)
    else while (rehookZone(run) === 'early') stepFishing(run, 10)
    const tx = weakpointX(run, run.fish[0], 320, run.fish[0].direction)
    run.angle = tx !== 320 ? Math.atan2(tx - rodX, run.fish[0].y - rodY) : 0
    expect(fishingAimTarget(run)).toBe(0)
    if (timely) expect(tapBoss(run, 30, 0, 1.75)).toBe(true)
    else castFishing(run)
    stepFishing(run, 900)
    expect(run).toMatchObject({ phase: 'fight', cleanBeats: timely ? 2 : 1 })
    expect(run.voyage!.rehookUntil).toBe(0)
  }
})

it('varies seeded holds and rejects an underfilled armor break', () => {
  const run = fight(24)
  expect(run.voyage!.holdMs).toBe(fight(24).voyage!.holdMs)
  expect(run.voyage!.holdMs).not.toBe(fight(24, 31).voyage!.holdMs)
  const duration = requiredPull(run) - 10
  run.held = true
  stepFishing(run, duration)
  run.held = false
  stepFishing(run, fightCycle(run) - duration)
  expect(run.cleanBeats).toBe(0)
  expect(run.voyage!.shortPull).toBe(true)
})

it('refreezes a partial break, cools a hot line and drains line upstream', () => {
  for (const stage of [40, 44, 64]) {
    const run = fight(stage)
    run.held = true
    stepFishing(run, 600)
    const heat = run.voyage!.heat
    run.held = false
    stepFishing(run, 100)
    if (stage === 40) expect(run.beatPull).toBe(0)
    if (stage === 44) expect(run.voyage!.heat).toBeLessThan(heat)
    if (stage === 64) expect(run.beatPull).toBeCloseTo(530)
  }
})

it('loses a clean pull to the claw on a late release', () => {
  const run = fight(52)
  cleanPull(run)
  expect(run.cleanBeats).toBe(1)
  run.held = true
  stepFishing(run, run.voyage!.holdMs + 600)
  expect(run).toMatchObject({ cleanBeats: 0, slips: 1 })
})

it('does not highlight or score the striped blocker as a Perfect in stage 31', () => {
  const run = pondRun(12, fresh, 31)
  const blocker = run.fish.find(f => !f.species && f.kind === 'minnow')!
  blocker.offset = blocker.speed = 0
  run.fish = [blocker]
  stepFishing(run, 10)
  run.angle = 0
  expect(fishingAimTarget(run)).toBe(0)
  expect(fishingAimTarget(run, 0, true)).toBe(-1)
  castFishing(run)
  stepFishing(run, 800)
  expect(run).toMatchObject({ feedback: 'decoy', perfects: 0, voyage: { errors: 1, landings: 0 } })
})

it('keeps a release grace period at full heat', () => {
  const run = fight(44)
  run.held = true
  stepFishing(run, run.voyage!.holdMs + 290)
  expect(run.voyage!.heat).toBe(100)
  expect(run.slips).toBe(0)
  stepFishing(run, 10)
  expect(run.slips).toBe(1)
})

it('keeps the dragon inside the water during a lateral surge', () => {
  const run = fight(32)
  run.distance = 320
  run.angle = 0.7
  stepFishing(run, fightCycle(run) / 2)
  expect(run.hookX).toBeLessThanOrEqual(556)
})

it('requires a mistake-free trip for the third voyage star', () => {
  const run = pondRun(12, fresh, 33)
  run.voyage!.landings = 5
  expect(pondStars(run)).toBe(3)
  run.voyage!.errors++
  expect(pondStars(run)).toBe(2)
})

it.each([76, 92, 100])('surfaces on the forecast marker in stage %i', stage => {
  const run = fight(stage)
  const fish = run.caught!
  fish.speed = 0.002
  cleanPull(run)
  cleanPull(run)
  const x = bossSwimX(run, fish, fish.readyAt)
  expect(fish.readyAt - run.motion).toBe(diveMs)
  stepFishing(run, diveMs)
  expect(fish.x).toBeCloseTo(x)
  expect(fish.readyAt).toBe(0)
  if (stage === 92) {
    expect(x).toBeLessThan(320)
    for (let i = 0; i < 25; i++) {
      stepFishing(run, 100)
      expect(fish.x).toBeLessThan(320)
      expect(fish.x).toBeGreaterThan(120)
    }
  }
  stepFishing(run, run.voyage!.rehookUntil - run.motion + 10)
  expect(run.voyage!.mistake).toBe('rehook')
})

it('withdraws the next phase warning on a slip and penalizes holding through red', () => {
  const run = fight(88)
  cleanPull(run)
  cleanPull(run)
  run.held = true
  stepFishing(run, run.voyage!.holdMs + 290)
  expect(upcomingPull(run)).toBe(3)
  expect(run.slips).toBe(0)
  stepFishing(run, 10)
  expect(upcomingPull(run)).toBe(2)
  expect(run.voyage!.mistake).toBe('late')
  stepFishing(run, fightCycle(run) * 2)
  expect(run.slips).toBe(2)
  expect(run.bossLanded).toBe(false)
})

it.each([-1, 1])('stops the sweep and surfaces on the opposite reef bank (%i)', side => {
  const run = fight(92)
  run.caught!.x = 320 + side * 100
  run.aimPhase = side > 0 ? 0.2 : Math.PI + 0.2
  run.angle = 0.91 * Math.sin(run.aimPhase)
  const angle = run.angle
  cleanPull(run)
  cleanPull(run)
  expect(run.angle).toBeCloseTo(angle)
  expect(0.91 * Math.sin(run.aimPhase)).toBeCloseTo(angle)
  stepFishing(run, 100)
  expect(run.angle).toBe(angle)
  expect((run.fish[0].x - 320) * side).toBeLessThan(0)
})

it.each([[180, 'perfect'], [220, 'perfect'], [230, null]])('grades a release on stage 20 after %i ms', (delay, grade) => {
  const run = fight(20)
  run.held = true
  stepFishing(run, run.voyage!.holdMs + Number(delay))
  run.held = false
  stepFishing(run, 10)
  expect(run.releaseGrade).toBe(grade)
  expect(run.slips).toBe(grade ? 0 : 1)
})

it.each([[250, 'perfect'], [260, 'good'], [300, 'good'], [315, null]])('grades a release on stage 68 after %i ms', (delay, grade) => {
  const run = fight(68)
  run.held = true
  stepFishing(run, run.voyage!.holdMs + Number(delay))
  run.held = false
  stepFishing(run, 10)
  expect(run.releaseGrade).toBe(grade)
  expect(run.slips).toBe(grade ? 0 : 1)
})

it('triggers purple feint only on Ch 5+ alternating bosses (ID 36 & 88) without showing release, and never on ID 4', () => {
  for (const stage of [36, 88]) {
    const run = fight(stage)
    cleanPull(run)
    expect(run.beats).toBe(1)
    let sawFeint = false
    for (let t = 0; t < run.voyage!.holdMs; t += 10) {
      if (bossFeint(run)) {
        sawFeint = true
        expect(fishingFightCue(run)).toBe('pull')
      }
      stepFishing(run, 10)
    }
    expect(sawFeint).toBe(true)
  }
  const koi = fight(4)
  for (let b = 0; b < 2; b++) {
    for (let t = 0; t < 1600; t += 10) {
      expect(bossFeint(koi)).toBe(false)
      stepFishing(koi, 10)
    }
  }
})

it('applies decoy penalty (-1.5s & error) on Celestial Ray ID 68 rehook and records upstream/reed drain on ID 64 & 72', () => {
  const ray = fight(68)
  cleanPull(ray)
  cleanPull(ray)
  stepFishing(ray, diveMs)
  while (rehookZone(ray) === 'early') stepFishing(ray, 10)
  const beforeLimit = ray.limit
  const decoyDx = 640 - 2 * ray.fish[0].x
  expect(tapBoss(ray, decoyDx, 0, 1.75)).toBe(false)
  expect(ray.lastOutcome).toBe('decoy')
  expect(ray.voyage!.errors).toBe(1)
  expect(ray.limit).toBe(beforeLimit - 1500)

  const reed = fight(72)
  cleanPull(reed)
  reed.held = true
  stepFishing(reed, 500)
  reed.held = false
  const beforePull = reed.beatPull
  stepFishing(reed, 200)
  expect(reed.beatPull).toBeLessThan(beforePull)
  expect(reed.lastOutcome).toBe('slip')
})

function checkIdlePull(run: ReturnType<typeof fight>) {
  expect(run.releasedAt).toBeUndefined()
  expect(fishingFightCue(run)).toBe('pull')
  for (let i = 0; i < 20; i++) {
    for (const delay of [0, 38, 82, 115]) {
      expect(Number.isFinite(lineLoad(run, delay))).toBe(true)
    }
    stepFishing(run, 10)
  }
}

it.each([4, 12, 20, 32, 40, 48, 56, 64, 68, 76, 92, 100])('keeps idle pull finite on boss %i', stage => {
  checkIdlePull(fight(stage))
})

it.each([20, 48, 56, 68, 76, 92, 100])('keeps idle pull finite after rehook on boss %i', stage => {
  const run = fight(stage)
  cleanPull(run)
  cleanPull(run)
  stepFishing(run, diveMs)
  while (rehookZone(run) === 'early') stepFishing(run, 10)
  expect(tapBoss(run, 0, 0, 1.75)).toBe(true)
  stepFishing(run, run.beatAt - run.motion)
  checkIdlePull(run)
})

it.each([4, 12, 20, 32, 40, 48, 56, 64, 68, 76, 92, 100])('eases the first clean transition on boss %i', async stage => {
  const { hookBlend } = await import('../../rendering/art/fishingArt.hot')
  const run = fight(stage)
  const cycle = fightCycle(run)
  for (let i = 0; i < cycle + 20 && !run.cleanBeats; i += 10) {
    run.held = fishingFightCue(run) === 'pull'
    stepFishing(run, 10)
  }
  expect(run.cleanBeats).toBe(1)
  expect(hookBlend(run)).toBe(0)
  stepFishing(run, 180)
  expect(hookBlend(run)).toBeCloseTo(.5)
  stepFishing(run, 180)
  expect(hookBlend(run)).toBe(1)
})

it.each([4, 12, 20, 32, 40, 48, 56, 64, 68, 76, 92, 100])('winds up from contact and first pull on boss %i', async stage => {
  const { hookBlend } = await import('../../rendering/art/fishingArt.hot')
  const run = pondRun(10, fresh, stage)
  const boss = run.fish[0]
  boss.offset = boss.speed = 0
  run.fish = [boss]
  const tx = weakpointX(run, boss, 320, boss.direction)
  if (tx !== 320) run.angle = Math.atan2(tx - rodX, boss.y - rodY)
  castFishing(run)
  while (run.phase === 'cast') stepFishing(run, 10)
  expect(run.phase).toBe('fight')
  function checkStart(run: ReturnType<typeof fight>) {
    for (const at of [run.fightAt, run.beatAt]) {
      stepFishing(run, at - run.motion)
      const x = run.hookX, y = run.hookY
      stepFishing(run, 10)
      const blend = hookBlend(run)
      expect(run.settleX).toBe(x)
      expect(run.settleY).toBe(y)
      expect(Math.hypot(run.hookX - x, run.hookY - y) * blend).toBeLessThan(1)
      stepFishing(run, 170)
      expect(hookBlend(run)).toBe(1)
    }
  }
  checkStart(run)
  if ([20, 48, 56, 68, 76, 92, 100].includes(stage)) {
    const resumed = fight(stage)
    cleanPull(resumed)
    cleanPull(resumed)
    stepFishing(resumed, diveMs)
    while (rehookZone(resumed) === 'early') stepFishing(resumed, 10)
    expect(tapBoss(resumed, 0, 0, 1.75)).toBe(true)
    checkStart(resumed)
  }
})
