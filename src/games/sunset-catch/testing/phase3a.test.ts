import { describe, expect, it } from 'vitest'
import { makeFishingRun, pondRun } from '../gameplay/fishing'
import {
  bossWarning,
  castFishing,
  fishingAimTarget,
  fishingFightCue,
  fishingLandingPercent,
  fishingLeadAngle,
  fishingMeterPercent,
  stepFishing,
  weakpointX,
  weakpointY,
  type FishingRun,
} from '../gameplay/fishing.hot'
import { powers, swimTime, usePower } from '../gameplay/fishingPowers.hot'
import { adventureHudSnapshot } from '../gameplay/fishingPrompt'
import { gear, rodPassiveInfo, rods } from '../gameplay/fishingRods'
import { recall } from '../modes/pond/pond.hot'

const unlockedAll = { motor: true, album: 31 }

function aimAt(stage: number, selector: (f: FishingRun['fish'][number]) => boolean, rodId = 0, seed = 7) {
  const run = pondRun(seed, unlockedAll, stage, gear(25, rodId))
  run.started = true
  run.waterScale = 2
  const idx = run.fish.findIndex(selector)
  if (idx < 0) throw new Error(`No matching fish on stage ${stage}`)
  const target = run.fish[idx]
  target.readyAt = 0
  target.speed = 0
  target.span = 0
  target.center = 320
  target.x = 320
  const tx = weakpointX(run, target)
  const ty = weakpointY(run, target)
  run.angle = Math.atan2(tx - 320, ty - 97)
  return { run, target, idx }
}

describe('Phase 3A · 6 Rod Passives & Combo-to-Power (Adventure only)', () => {
  it('exposes complete EN/VI passive metadata and HUD snapshot flags for Phase 3B', () => {
    expect(rods).toHaveLength(8)
    for (let id = 0; id < rods.length; id++) {
      const en = rodPassiveInfo(id, 'en')
      const vi = rodPassiveInfo(id, 'vi')
      expect(en.summary.length).toBeGreaterThan(5)
      expect(vi.summary.length).toBeGreaterThan(5)
      expect(en.short).not.toBe('')
      expect(vi.short).not.toBe('')
    }

    const clawRun = pondRun(1, unlockedAll, 19, gear(25, 5))
    const snap = adventureHudSnapshot(clawRun, 'vi')
    expect(snap.rodId).toBe(5)
    expect(snap.rodPassive).toBe(rodPassiveInfo(5, 'vi').summary)
    expect(snap.clawGuard).toBe(true)
    expect(snap.pendingPower).toBeNull()
    expect(snap.comboProgress).toBe(0)
    expect(snap.perfectProgress).toBe(0)
  })

  it('Big Crane (+15% boss pull, -30% slip drain) visibly increases retained pull on Armor & Tug bosses', () => {
    // Armor boss: ID 24 (Crown Wrasse)
    const bambooArmor = aimAt(24, f => f.kind === 'grouper', 0, 11).run
    const craneArmor = aimAt(24, f => f.kind === 'grouper', 1, 11).run
    for (const r of [bambooArmor, craneArmor]) {
      castFishing(r)
      stepFishing(r, 1200)
      stepFishing(r, Math.max(0, r.beatAt - r.motion) + 20)
      expect(r.phase).toBe('fight')
      r.held = true
      stepFishing(r, 400)
    }
    expect(craneArmor.beatPull).toBeCloseTo(bambooArmor.beatPull * 1.15, 2)
    expect(craneArmor.pulled).toBeCloseTo(bambooArmor.pulled * 1.15, 2)
    expect(fishingMeterPercent(craneArmor)).toBeGreaterThan(fishingMeterPercent(bambooArmor))
    expect(fishingLandingPercent(craneArmor)).toBeGreaterThanOrEqual(fishingLandingPercent(bambooArmor))

    // Tug-of-War boss: ID 64 (Polar Sturgeon) early release slip drain
    const bambooTug = aimAt(64, f => f.kind === 'grouper', 0, 17).run
    const craneTug = aimAt(64, f => f.kind === 'grouper', 1, 17).run
    for (const r of [bambooTug, craneTug]) {
      castFishing(r)
      stepFishing(r, 1200)
      stepFishing(r, Math.max(0, r.beatAt - r.motion) + 20)
      expect(r.phase).toBe('fight')
      r.held = true
      stepFishing(r, 300)
      r.held = false
      stepFishing(r, 200)
    }
    expect(craneTug.beatSlip!).toBeLessThan(bambooTug.beatSlip!)
    expect(craneTug.beatSlip!).toBeCloseTo(bambooTug.beatSlip! * 0.7, 2)
    expect(craneTug.pulled).toBeGreaterThan(bambooTug.pulled)
  })

  it('Grabby Hand (-12% aim sweep speed) keeps predictor and cast trajectory synchronized', () => {
    const base = pondRun(42, unlockedAll, 5, gear(25, 0))
    const hand = pondRun(42, unlockedAll, 5, gear(25, 2))
    base.started = hand.started = true
    base.waterScale = hand.waterScale = 2
    stepFishing(base, 400)
    stepFishing(hand, 400)
    expect(hand.aimPhase).toBeCloseTo(base.aimPhase * 0.88, 6)

    // Delay lead prediction still predicts exact cast collision on precision stages too
    const handPrecision = pondRun(42, unlockedAll, 6, gear(25, 2))
    handPrecision.started = true
    handPrecision.waterScale = 2
    const leadAngle = fishingLeadAngle(handPrecision, 50)
    expect(leadAngle).not.toBeNaN()

    let hitTested = false
    for (let t = 0; t < 3000; t += 10) {
      const idx = fishingAimTarget(handPrecision, 0, false)
      if (idx >= 0) {
        expect(castFishing(handPrecision)).toBe(true)
        stepFishing(handPrecision, 1200)
        expect(handPrecision.caught !== null || handPrecision.feedback !== 'miss').toBe(true)
        hitTested = true
        break
      }
      stepFishing(handPrecision, 10)
    }
    expect(hitTested).toBe(true)
  })

  it('Frogzilla (+18% cast and reel speed) casts further, recalls faster, and reels catches quicker', () => {
    const base = pondRun(19, unlockedAll, 5, gear(25, 0))
    const frog = pondRun(19, unlockedAll, 5, gear(25, 3))
    base.angle = frog.angle = 0
    castFishing(base)
    castFishing(frog)
    stepFishing(base, 200)
    stepFishing(frog, 200)
    expect(frog.distance).toBeCloseTo(base.distance * 1.18, 1)

    // Reel distance retracted in 80ms after recall is faster on Frogzilla
    const baseStart = base.distance
    const frogStart = frog.distance
    recall(base)
    recall(frog)
    stepFishing(base, 80)
    stepFishing(frog, 80)
    expect(frogStart - frog.distance).toBeGreaterThan(baseStart - base.distance)

    // Empty recall finishes sooner on Frogzilla than Bamboo
    stepFishing(frog, 60)
    expect(frog.phase).toBe('aim')
  })

  it('Alien Abduction (+25% timed power/tool duration) leaves use-count items untouched', () => {
    const alien = pondRun(15, unlockedAll, 30, gear(25, 4))
    alien.started = true
    alien.slots = ['fishFreeze', 'shield']
    expect(usePower(alien, 0)).toBe(true)
    expect(alien.iceUntil - alien.motion).toBe(5000)
    // Frozen swimTime holds across the extended 5000ms freeze duration
    const t0 = swimTime(alien, alien.motion, false)
    stepFishing(alien, 4500)
    const tDuring = swimTime(alien, alien.motion, false)
    expect(Math.abs(tDuring - t0)).toBeLessThan(2)

    // Shield remains single-use block (never multiplied)
    expect(usePower(alien, 1)).toBe(true)
    expect(alien.shield).toBe(true)

    // Magnet stays 2 casts, turbo/timeFreeze extend to 6250ms
    const alienPowers = pondRun(15, unlockedAll, 21, gear(25, 4))
    alienPowers.started = true
    alienPowers.slots = ['magnet', 'turbo']
    usePower(alienPowers, 0)
    expect(alienPowers.magnetCasts).toBe(2)
    usePower(alienPowers, 1)
    expect(alienPowers.turboUntil - alienPowers.motion).toBe(6250)

    const alienFreeze = pondRun(15, unlockedAll, 21, gear(25, 4))
    alienFreeze.started = true
    alienFreeze.slots = ['timeFreeze', null]
    usePower(alienFreeze, 0)
    expect(alienFreeze.pauseUntil - alienFreeze.motion).toBe(6250)

    // Timed Voyage tool (Stage 30 pin = 6500ms -> 8125ms) vs charge tool (Stage 42 sinker = 1)
    const pinRun = aimAt(30, f => Boolean(f.tool), 4, 9).run
    castFishing(pinRun)
    stepFishing(pinRun, 600)
    expect(pinRun.voyage!.until - pinRun.feedbackAt).toBe(8125)

    const sinkerRun = aimAt(42, f => Boolean(f.tool), 4, 9).run
    castFishing(sinkerRun)
    stepFishing(sinkerRun, 600)
    expect(sinkerRun.voyage!.charges).toBe(1)
  })

  it('Claw Machine saves the 1st ordinary miss, turns clawGuard off at once, ignores bombs, and never stacks with Lucky Knot', () => {
    // Ordinary miss preserves combo and disables clawGuard immediately
    const claw = pondRun(7, unlockedAll, 19, gear(25, 5))
    claw.started = true
    claw.combo = 2
    expect(claw.clawGuard).toBe(true)
    castFishing(claw)
    stepFishing(claw, 10)
    recall(claw)
    stepFishing(claw, 200)
    expect(claw.phase).toBe('aim')
    expect(claw.combo).toBe(2)
    expect(claw.clawGuard).toBe(false)
    expect(adventureHudSnapshot(claw).clawGuard).toBe(false)

    // Second ordinary miss resets combo
    castFishing(claw)
    stepFishing(claw, 10)
    recall(claw)
    stepFishing(claw, 200)
    expect(claw.combo).toBe(0)

    // Bomb miss never uses clawGuard and still breaks combo when unshielded
    const bombClaw = pondRun(7, unlockedAll, 2, gear(25, 5))
    bombClaw.started = true
    bombClaw.combo = 2
    const bomb = bombClaw.fish.find(f => f.kind === 'bomb')!
    bomb.readyAt = 0
    bomb.unlock = 0
    bomb.speed = 0
    bomb.span = 0
    bomb.center = 320
    bomb.x = 320
    bombClaw.fish = [bomb]
    bombClaw.angle = 0
    castFishing(bombClaw)
    stepFishing(bombClaw, 1000)
    expect(bombClaw.feedback).toBe('bomb')
    expect(bombClaw.combo).toBe(0)
    expect(bombClaw.clawGuard).toBe(true)

    // No double stacking with Stage 34 Lucky Knot
    const knotClaw = aimAt(34, f => f.tool === 'knot', 5, 3).run
    castFishing(knotClaw)
    stepFishing(knotClaw, 500)
    expect(knotClaw.voyage!.charges).toBe(1)
    knotClaw.combo = 2
    castFishing(knotClaw)
    recall(knotClaw)
    stepFishing(knotClaw, 200)
    expect(knotClaw.combo).toBe(2)
    expect(knotClaw.clawGuard).toBe(false)
    expect(knotClaw.voyage!.charges).toBe(0)
    // Second miss must break streak
    castFishing(knotClaw)
    recall(knotClaw)
    stepFishing(knotClaw, 200)
    expect(knotClaw.combo).toBe(0)
  })

  it('Combo-to-Power grants eligible slot items on 3 streak or 2 perfects, deduplicates simultaneous hits, and queues 1 pendingPower', () => {
    // 3 consecutive non-perfect catches on Stage 11 (Flash flood) -> slot[0] filled
    const run = pondRun(11, unlockedAll, 11, gear(25, 0))
    run.started = true
    run.waterScale = 2
    const stationary = { ...run.fish[0], kind: 'minnow' as const, readyAt: 0, speed: 0, span: 0, center: 320, x: 320, y: 222 }
    run.fish = [stationary]
    for (let i = 0; i < 3; i++) {
      stationary.readyAt = 0
      stationary.x = 320
      // Cast slightly off-centre to test non-perfect streak trigger
      run.angle = Math.atan2(14, stationary.y - 97)
      castFishing(run)
      stepFishing(run, 1800)
    }
    expect(run.combo).toBe(3)
    expect(run.slots[0]).not.toBeNull()
    expect(run.slots[0]).not.toBe('extraTime')
    expect(run.slots[1]).toBeNull()

    // Simultaneous 3-streak AND 2-perfect grants ONLY 1 power (fills slot[0], leaves slot[1] & pendingPower empty)
    const sim = pondRun(13, unlockedAll, 15, gear(25, 0))
    sim.started = true
    sim.waterScale = 2
    sim.combo = 2
    sim.perfects = 1
    const target = { ...sim.fish[0], kind: 'minnow' as const, readyAt: 0, speed: 0, span: 0, center: 320, x: 320, y: 222 }
    sim.fish = [target]
    sim.angle = 0
    castFishing(sim)
    stepFishing(sim, 2000)
    expect(sim.combo).toBe(3)
    expect(sim.perfects).toBe(2)
    expect(sim.slots[0]).not.toBeNull()
    expect(sim.slots[1]).toBeNull()
    expect(sim.pendingPower).toBeNull()

    // When both slots are full: does not overwrite, holds strictly 1 pendingPower, auto-loads on usePower
    const queued = pondRun(21, unlockedAll, 15, gear(25, 0))
    queued.started = true
    queued.slots = ['shield', 'magnet']
    queued.combo = 2
    const fishQ = { ...queued.fish[0], kind: 'minnow' as const, readyAt: 0, speed: 0, span: 0, center: 320, x: 320, y: 222 }
    queued.fish = [fishQ]
    queued.angle = 0
    castFishing(queued)
    stepFishing(queued, 2000)
    expect(queued.slots).toEqual(['shield', 'magnet'])
    expect(queued.pendingPower).not.toBeNull()
    const firstPending = queued.pendingPower!
    expect(adventureHudSnapshot(queued).pendingPower).toBe(firstPending)
    expect(queued.phase).toBe('aim')

    // Activating slot 0 immediately moves pendingPower into slot 0 and clears queue
    expect(usePower(queued, 0)).toBe(true)
    expect(queued.shield).toBe(true)
    expect(queued.slots[0]).toBe(firstPending)
    expect(queued.slots[1]).toBe('magnet')
    expect(queued.pendingPower).toBeNull()
  })

  it('keeps Free Arcade (stage 0) completely unchanged by rod passives and Combo-to-Power', () => {
    const arcade0 = makeFishingRun(42, unlockedAll, 'sea', 'bamboo')
    const arcadeClaw = makeFishingRun(42, unlockedAll, 'sea', 'bamboo')
    arcadeClaw.gear = gear(25, 5)
    arcade0.started = arcadeClaw.started = true
    arcade0.combo = arcadeClaw.combo = 2
    stepFishing(arcade0, 300)
    stepFishing(arcadeClaw, 300)
    expect(arcadeClaw.aimPhase).toBe(arcade0.aimPhase)
    expect(arcadeClaw.clawGuard).toBe(false)

    // Miss resets combo normally even if gear was attached
    castFishing(arcadeClaw)
    stepFishing(arcadeClaw, 100)
    arcadeClaw.phase = 'reel'
    arcadeClaw.caught = null
    stepFishing(arcadeClaw, 400)
    expect(arcadeClaw.combo).toBe(0)

    // 3rd catch in Free Arcade does not grant adventure slots or pendingPower
    const arcadeHit = makeFishingRun(42, unlockedAll, 'sea', 'bamboo')
    arcadeHit.started = true
    arcadeHit.combo = 2
    const minnow = arcadeHit.fish[0]
    minnow.readyAt = 0
    minnow.speed = 0
    minnow.span = 0
    minnow.center = 320
    minnow.x = 320
    arcadeHit.fish = [minnow]
    arcadeHit.angle = 0
    castFishing(arcadeHit)
    stepFishing(arcadeHit, 1800)
    expect(arcadeHit.slots).toEqual([null, null])
    expect(arcadeHit.pendingPower).toBeNull()
    expect(powers.extraTime.unlock).toBe(1)
    expect(typeof bossWarning).toBe('function')
    expect(typeof fishingFightCue).toBe('function')
  })
})
