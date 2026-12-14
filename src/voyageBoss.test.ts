import { expect, it } from 'vitest'
import { gear } from './fishingCharms'
import { pondRun } from './fishing'
import { diveMs, tapBoss, castFishing, fightCycle, fishingAimTarget, fishingFightCue, fishingRadius, stepFishing } from './fishing.hot'
import { pondStars } from './pond.hot'
import { bossSwimX, pinDuration, useTool } from './voyage.hot'
import { requiredPull, upcomingPull } from './voyageBoss.hot'

const fresh = { motor: false, album: 0 }

function fight(stage: number, seed = 10, ids?: number[]) {
  const run = pondRun(seed, fresh, stage, ids && gear(Array(100).fill(1), ids))
  const boss = run.fish[0]
  boss.offset = boss.speed = 0
  run.fish = [boss]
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
    expect(run.voyage!.rehookUntil - run.motion).toBe(3000)
    expect(tapBoss(run, 200, 0, 1)).toBe(false)
    if (!timely) stepFishing(run, 3000)
    run.angle = 0
    expect(fishingAimTarget(run)).toBe(0)
    if (timely) expect(tapBoss(run, 30, 0, 1)).toBe(true)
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
  stepFishing(run, run.voyage!.holdMs + 510)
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
  stepFishing(run, run.voyage!.holdMs + 490)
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

it('saves a short first pull on Leviathan and keeps the release penalty', () => {
  const run = fight(100,10,[3,13,16])
  const goal = requiredPull(fight(100))
  expect(requiredPull(run)).toBe(goal - 70)
  const held = Math.ceil((goal - 30)/10)*10
  run.held = true
  stepFishing(run, held)
  run.held = false
  stepFishing(run, fightCycle(run)-held)
  expect(run.cleanBeats).toBe(1)
  run.held = true
  stepFishing(run,run.voyage!.holdMs+540)
  expect(run.slips).toBe(0)
  stepFishing(run,10)
  expect(run.slips).toBe(1)
})

it('preserves the wave on a rehook 600ms past the original deadline only with Sail', () => {
  for (const sail of [false,true]) {
    const run = fight(100,10,sail ? [3,14,23] : [3,13,16])
    cleanPull(run)
    cleanPull(run)
    expect(run.voyage!.rehookUntil-run.motion).toBe(diveMs + (sail ? 3900 : 3000))
    expect(run.effects?.returnTide).toBe(sail)
    stepFishing(run,diveMs + 3600)
    run.angle = 0
    castFishing(run)
    stepFishing(run, 850)
    expect(run.phase).toBe('fight')
    expect(run.cleanBeats).toBe(sail ? 2 : 1)
    expect(run.effects?.returnTide).toBe(false)
  }
})

it('grants Abyss Ink on beat five without removing the red zone', () => {
  const run = fight(100,10,[10,13,24])
  cleanPull(run)
  cleanPull(run)
  stepFishing(run,diveMs)
  run.angle = 0
  castFishing(run)
  stepFishing(run,900)
  stepFishing(run,run.beatAt-run.motion)
  cleanPull(run)
  cleanPull(run)
  expect(run.cleanBeats).toBe(4)
  run.held = true
  stepFishing(run,run.voyage!.holdMs+520)
  expect(run.slips).toBe(0)
  stepFishing(run,10)
  expect(run.slips).toBe(1)
})

it.each([[250, 'perfect'], [260, 'good'], [590, 'good'], [600, null]])('grades a release after %i ms', (delay, grade) => {
  const run = fight(20)
  run.held = true
  stepFishing(run, run.voyage!.holdMs + Number(delay))
  run.held = false
  stepFishing(run, 10)
  expect(run.releaseGrade).toBe(grade)
  expect(run.slips).toBe(grade ? 0 : 1)
})
