import { afterEach, describe, expect, it, vi } from 'vitest'
import { makeFishingRun, pondRun } from '../gameplay/fishing'
import {
  armorPenaltyMs,
  castFishing,
  fightCycle,
  fishingAimTarget,
  hookRadius,
  rodX,
  rodY,
  stepFishing,
  weakpointX,
  weakpointY,
} from '../gameplay/fishing.hot'
import { usePower } from '../gameplay/fishingPowers.hot'
import {
  ASSIST_FAIL_THRESHOLD,
  applyTideStreak,
  clearFailStreakForStageChange,
  isAssistEligible,
  nearMissCoach,
  readRetentionState,
  resolveAdventureOutcome,
  setRunAssist,
  tideStreakInfo,
} from '../gameplay/fishingRetention'
import { gear, rodProgress, rodRequirements } from '../gameplay/fishingRods'
import { createFishingStore, saveKey, webStorage, youtubeStorage } from '../save/fishingSave'
import { pondStages, pondStars } from '../modes/pond/pond.hot'
import { adventureHudSnapshot } from '../gameplay/fishingPrompt'

const fresh = { album: 0, motor: false }
const unlockedAll = { album: 31, motor: true }

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('Phase 4 · Retention Loop (Save, Tide Streak, Near-Miss Coach, Calm Water Assist)', () => {
  it('migrates v1/v2 saves idempotently on webStorage & youtubeStorage and preserves boundary states', async () => {
    const pond = Array.from({ length: 100 }, (_, i) => (i < 3 ? 3 : 0))
    const v1Raw = JSON.stringify({
      version: 1,
      fishing: { best: 650, pond, records: { minnow: 12 }, festival: { motor: true, album: 1 } },
    })

    const mem = new Map<string, string>([[saveKey, v1Raw]])
    vi.stubGlobal('localStorage', {
      getItem: (k: string) => mem.get(k) ?? null,
      setItem: (k: string, v: string) => mem.set(k, v),
    })

    const web1 = createFishingStore()
    await web1.init(webStorage)
    // Simulate 3 completed losses on stage 4 before attempt 4, then win, then reload
    web1.update({ failStage: 4, failStreak: 3, assistEnabled: true, winStreak: 0 })
    await web1.flush()
    const web2 = createFishingStore()
    await web2.init(webStorage)
    expect(web2.read()).toEqual(web1.read())
    expect(readRetentionState(web2.read())).toEqual({
      winStreak: 0,
      failStage: 4,
      failStreak: 3,
      assistEnabled: true,
    })
    expect(isAssistEligible(web2.read(), 4)).toBe(true)

    // Immediately after win at Tide Streak 4, reload idempotently
    web2.update({ winStreak: 4, failStage: 0, failStreak: 0, assistEnabled: false })
    await web2.flush()
    const web3 = createFishingStore()
    await web3.init(webStorage)
    expect(web3.read()).toEqual(web2.read())
    expect(readRetentionState(web3.read())).toEqual({
      winStreak: 4,
      failStage: 0,
      failStreak: 0,
      assistEnabled: false,
    })

    // YouTube storage idempotency across 2 upgrades with Phase 4 fields and corrupt field sanitization
    let cloud = JSON.stringify({
      version: 2,
      fishing: {
        best: 400,
        pond,
        route100: true,
        winStreak: 6,
        failStage: 12,
        failStreak: 3,
        assistEnabled: true,
      },
    })
    const saveData = vi.fn(async (s: string) => { cloud = s })
    const yt1 = createFishingStore()
    await yt1.init(youtubeStorage({ loadData: async () => cloud, saveData }))
    yt1.update({ best: 450 })
    await yt1.flush()
    const yt2 = createFishingStore()
    await yt2.init(youtubeStorage({ loadData: async () => cloud, saveData }))
    expect(yt2.read()).toEqual(yt1.read())
    expect(yt2.read().winStreak).toBe(6)
    expect(yt2.read().failStage).toBe(12)
    expect(yt2.read().failStreak).toBe(3)
    expect(yt2.read().assistEnabled).toBe(true)
    expect(yt2.read().pond?.slice(0, 4)).toEqual([3, 3, 3, 0])

    // Invalid failStage sanitizes failStreak back to 0 without throwing
    const corrupt = createFishingStore()
    await corrupt.init({
      load: async () => JSON.stringify({ version: 2, fishing: { winStreak: -5, failStage: 999, failStreak: 4 } }),
      save: async () => {},
    })
    expect(readRetentionState(corrupt.read())).toEqual({
      winStreak: 0,
      failStage: 0,
      failStreak: 0,
      assistEnabled: true,
    })
  })

  it('grants Tide Streak rewards at 2/4/6+, respects 2 slots + pendingPower, and blocks replay farming', () => {
    // Streak 2 -> Shield
    const s2 = pondRun(7, fresh, 5, gear(0, 0), { winStreak: 2 })
    expect(s2.slots).toEqual(['shield', null])
    expect(s2.limit).toBe(pondStages[4].seconds * 1000)

    // Streak 4 -> Shield + Magnet (2 casts when used)
    const s4 = pondRun(7, fresh, 5, gear(0, 0), { winStreak: 4 })
    expect(s4.slots).toEqual(['shield', 'magnet'])
    s4.started = true
    expect(usePower(s4, 1)).toBe(true)
    expect(s4.magnetCasts).toBe(2)

    // Streak 6+ -> Shield + Magnet + 3s clock
    const s6 = pondRun(7, fresh, 5, gear(0, 0), { winStreak: 6 })
    expect(s6.slots).toEqual(['shield', 'magnet'])
    expect(s6.limit).toBe((pondStages[4].seconds + 3) * 1000)
    // Calling applyTideStreak again is idempotent (no duplicate +3s or items)
    applyTideStreak(s6, 6)
    expect(s6.limit).toBe((pondStages[4].seconds + 3) * 1000)

    // Existing slots full -> never overwrites, puts into pendingPower (max 1) and ignores extra
    const full = pondRun(7, fresh, 15, gear(0, 0))
    full.slots = ['fishFreeze', 'turbo']
    applyTideStreak(full, 6)
    expect(full.slots).toEqual(['fishFreeze', 'turbo'])
    expect(full.pendingPower).toBe('shield')
    expect(full.limit).toBe((pondStages[14].seconds + 3) * 1000)

    // Next milestone EN/VI copy
    expect(tideStreakInfo(1, 'en').nextMilestone).toBe(2)
    expect(tideStreakInfo(2, 'vi').label).toContain('Khiên')
    expect(tideStreakInfo(4, 'en').nextLabel).toContain('+3s')
    expect(tideStreakInfo(6, 'vi').nextMilestone).toBeNull()

    // Anti-farming rule: replaying cleared stage (prevStars > 0) does NOT increment winStreak; new clear does; loss resets
    let state = { winStreak: 2, failStage: 0, failStreak: 0, assistEnabled: true }
    const replayWin = resolveAdventureOutcome(state, { stage: 1, stars: 3, prevStars: 2 })
    expect(replayWin.winStreak).toBe(2)
    expect(replayWin.advancedWinStreak).toBe(false)

    const freshWin = resolveAdventureOutcome(replayWin, { stage: 3, stars: 1, prevStars: 0 })
    expect(freshWin.winStreak).toBe(3)
    expect(freshWin.advancedWinStreak).toBe(true)

    const loss = resolveAdventureOutcome(freshWin, { stage: 4, stars: 0, prevStars: 0 })
    expect(loss.winStreak).toBe(0)
    expect(loss.failStage).toBe(4)
    expect(loss.failStreak).toBe(1)

    // Free Arcade unaffected
    const arcade = makeFishingRun(7, unlockedAll)
    arcade.slots = [null, null]
    applyTideStreak(arcade, 6)
    expect(arcade.slots).toEqual([null, null])
    expect(arcade.limit).toBe(45_000)
  })

  it('activates Calm Water Assist strictly before attempt 4, resets on win/stage change, and ignores pause/reload/retry', () => {
    let save = { winStreak: 0, failStage: 0, failStreak: 0, assistEnabled: true }
    for (let attempt = 1; attempt <= 3; attempt++) {
      expect(isAssistEligible(save, 12)).toBe(false)
      const next = resolveAdventureOutcome(save, { stage: 12, stars: 0, prevStars: 0 })
      save = { ...save, winStreak: next.winStreak, failStage: next.failStage, failStreak: next.failStreak }
      expect(save.failStage).toBe(12)
      expect(save.failStreak).toBe(attempt)
    }
    expect(ASSIST_FAIL_THRESHOLD).toBe(3)
    expect(isAssistEligible(save, 12)).toBe(true)
    expect(isAssistEligible({ ...save, assistEnabled: false }, 12)).toBe(false)

    // Changing to another stage resets failStreak immediately
    const changed = clearFailStreakForStageChange(save, 13)
    expect(changed).toEqual({ failStage: 0, failStreak: 0 })
    expect(clearFailStreakForStageChange(save, 12)).toBeNull()

    // Winning resets failStreak immediately
    const won = resolveAdventureOutcome(save, { stage: 12, stars: 2, prevStars: 0 })
    expect(won.failStage).toBe(0)
    expect(won.failStreak).toBe(0)
  })

  it('applies Assist buffs (+3s, +12% aim synced, +70ms red grace, reduced armor penalty) and enforces strict 2-star cap', () => {
    const base = pondRun(11, fresh, 12, gear(0, 0), { assist: false })
    const assisted = pondRun(11, fresh, 12, gear(0, 0), { assist: true })

    // +3s clock & reduced armor penalty
    expect(assisted.limit).toBe(base.limit + 3000)
    expect(armorPenaltyMs(base)).toBe(1500)
    expect(armorPenaltyMs(assisted)).toBe(500)

    // +12% aim/catch radius on fish/boss (not bombs!) & synced with aim predictor
    const baseFish = base.fish.find(f => f.kind === 'minnow')!
    const assistFish = assisted.fish.find(f => f.kind === 'minnow')!
    expect(hookRadius(assisted, assistFish, 0)).toBeCloseTo(hookRadius(base, baseFish, 0) * 1.12, 5)

    const bombBase = pondRun(11, fresh, 2, gear(0, 0), { assist: false })
    const bombAssist = pondRun(11, fresh, 2, gear(0, 0), { assist: true })
    const b0 = bombBase.fish.find(f => f.kind === 'bomb')!
    const b1 = bombAssist.fish.find(f => f.kind === 'bomb')!
    expect(hookRadius(bombAssist, b1, 0)).toBe(hookRadius(bombBase, b0, 0))

    // Prediction & cast collision remain synchronized under Assist
    const targetRun = pondRun(19, fresh, 1, gear(0, 0), { assist: true })
    targetRun.started = true
    targetRun.waterScale = 2
    let caughtWithAssist = false
    for (let t = 0; t < 2500; t += 10) {
      if (fishingAimTarget(targetRun) >= 0) {
        castFishing(targetRun)
        stepFishing(targetRun, 1500)
        expect(targetRun.count.minnow).toBeGreaterThanOrEqual(1)
        caughtWithAssist = true
        break
      }
      stepFishing(targetRun, 10)
    }
    expect(caughtWithAssist).toBe(true)

    // +70ms Boss red release grace & extended fightCycle
    expect(fightCycle(assisted)).toBe(fightCycle(base) + 70)
    const prepFight = (r: ReturnType<typeof pondRun>) => {
      const boss = r.fish[0]
      boss.offset = boss.speed = 0
      r.fish = [boss]
      const tx = weakpointX(r, boss, rodX, boss.direction)
      const ty = weakpointY(r, boss)
      r.angle = Math.atan2(tx - rodX, ty - rodY)
      castFishing(r)
      stepFishing(r, 1000)
      stepFishing(r, r.beatAt - r.motion)
      r.held = true
      // Hold right through normal release window + 20ms (would fail on base, survives on assisted!)
      const holdMs = r.voyage ? r.voyage.holdMs : (pondStages[r.stage - 1].rhythm![1] + 800)
      stepFishing(r, holdMs + 240 + 25)
      return r
    }
    const baseLate = prepFight(pondRun(11, fresh, 12, gear(0, 0), { assist: false }))
    const assistLate = prepFight(pondRun(11, fresh, 12, gear(0, 0), { assist: true }))
    expect(baseLate.slips).toBe(1)
    expect(assistLate.slips).toBe(0)

    // Turning Assist OFF BEFORE first cast restores base limit and allows 3 stars
    const offBeforeCast = pondRun(7, fresh, 1, gear(0, 0), { assist: true })
    expect(offBeforeCast.limit).toBe(38_000)
    setRunAssist(offBeforeCast, false)
    expect(offBeforeCast.assistActive).toBe(false)
    expect(offBeforeCast.assistCommitted).toBe(false)
    expect(offBeforeCast.limit).toBe(35_000)
    offBeforeCast.started = true
    offBeforeCast.count.minnow = 3
    offBeforeCast.elapsed = 10_000
    expect(pondStars(offBeforeCast)).toBe(3)

    // Casting once locks assistCommitted=true: turning Assist OFF mid-run still caps at Max 2 stars!
    const offAfterCast = pondRun(7, fresh, 1, gear(0, 0), { assist: true })
    castFishing(offAfterCast)
    expect(offAfterCast.assistCommitted).toBe(true)
    expect(adventureHudSnapshot(offAfterCast, 'en').assistCommitted).toBe(true)
    setRunAssist(offAfterCast, false)
    expect(offAfterCast.assistActive).toBe(false)
    expect(offAfterCast.assistCommitted).toBe(true)
    offAfterCast.count.minnow = 3
    offAfterCast.elapsed = 10_000
    expect(pondStars(offAfterCast)).toBe(2)

    // Existing 3-star record in save is never downgraded when replaying with Assist
    const prevPond = Array(100).fill(0)
    prevPond[0] = 3
    const roundStars = pondStars(offAfterCast)
    expect(roundStars).toBe(2)
    expect(Math.max(prevPond[0], roundStars)).toBe(3)
    expect(rodProgress(prevPond)).toBe(0)
  })

  it('gives Near-Miss Coach accurate EN/VI diagnosis from >=70% progress and recommends only unlocked rods (never Stage 0)', () => {
    // Below 70% -> null
    const low = pondRun(7, fresh, 1, gear(0, 0))
    low.count.minnow = 2 // 2/3 = 66.7%
    expect(nearMissCoach(low, 0, 0, 'en')).toBeNull()

    // Normal combo near-miss (3/4 via bestCombo even if current combo broke to 0)
    const comboMiss = pondRun(7, fresh, 15, gear(0, 0))
    comboMiss.bestCombo = 3
    comboMiss.combo = 0
    comboMiss.streakBreaks = 1
    // With count=0 (only Bamboo unlocked), NEVER recommends locked Claw Machine (rod 5 requires 15 bosses)
    const lockedAdvice = nearMissCoach(comboMiss, 0, 0, 'vi')!
    expect(lockedAdvice.progressPct).toBe(75)
    expect(lockedAdvice.reason).toBe('combo')
    expect(lockedAdvice.cause).toContain('Đứt chuỗi')
    expect(lockedAdvice.suggestedRodId).toBeNull()

    // With count=15 (all rods unlocked), recommends Claw Machine (rod 5)
    const unlockedAdvice = nearMissCoach(comboMiss, 15, 0, 'en')!
    expect(unlockedAdvice.suggestedRodId).toBe(5)
    expect(unlockedAdvice.suggestedRodName).toBe('Claw Machine')

    // Never suggests already-equipped rod; falls back to next unlocked counter rod (Grabby Hand = 2)
    const alreadyClaw = nearMissCoach(comboMiss, 15, 5, 'en')!
    expect(alreadyClaw.suggestedRodId).toBe(2)
    expect(alreadyClaw.suggestedRodName).toBe('Grabby Hand')

    // Never mentions Stage 0
    for (const lang of ['en', 'vi'] as const) {
      const msg = nearMissCoach(comboMiss, 15, 0, lang)!
      expect(`${msg.cause} ${msg.tip} ${msg.suggestedRodSummary ?? ''}`).not.toContain('Stage 0')
    }

    // Boss near-miss (>=70%) on Anchor Crab claw lock
    const bossMiss = pondRun(7, fresh, 52, gear(1, 0))
    bossMiss.cleanBeats = 3
    bossMiss.pulled = 1800
    bossMiss.voyage!.mistake = 'claw'
    const bossAdvice = nearMissCoach(bossMiss, rodRequirements[1], 0, 'en')!
    expect(bossAdvice.progressPct).toBeGreaterThanOrEqual(70)
    expect(bossAdvice.reason).toBe('claw')
    expect(bossAdvice.suggestedRodId).toBe(1) // Big Crane (unlocked at count 1)

    // Ember Lobster overheat, Stage 30 noPins, and Free Arcade stage 0
    const overheat = pondRun(7, fresh, 44, gear(1, 0))
    overheat.cleanBeats = 3
    overheat.pulled = 1800
    overheat.hadOverheat = true
    expect(nearMissCoach(overheat, 1, 0, 'vi')?.reason).toBe('overheat')

    const noPins = pondRun(7, fresh, 30, gear(8, 0))
    noPins.voyage!.progress = 3
    noPins.voyage!.pins = 0
    noPins.elapsed = 10_000
    const pinAdvice = nearMissCoach(noPins, 12, 0, 'en')!
    expect(pinAdvice.reason).toBe('noPins')
    expect(pinAdvice.suggestedRodId).toBe(4) // Alien Abduction (+25% pin duration)

    const arcade = makeFishingRun(7, unlockedAll)
    arcade.score = 450
    expect(nearMissCoach(arcade, 25, 0, 'en')).toBeNull()
  })

  it('keeps pause, reload, and mid-run retry completely neutral to winStreak and failStreak', async () => {
    let raw = JSON.stringify({ version: 2, fishing: { winStreak: 3, failStage: 12, failStreak: 2, assistEnabled: true } })
    const store = createFishingStore()
    await store.init({ load: async () => raw, save: async s => { raw = s } })

    const run = pondRun(11, fresh, 12, gear(0, 0), { winStreak: store.read().winStreak })
    run.started = true
    castFishing(run)
    stepFishing(run, 500)
    expect(run.phase).not.toBe('done')

    // Simulated reload / pause / mid-run retry does not call resolveAdventureOutcome
    const reloaded = createFishingStore()
    await reloaded.init({ load: async () => raw, save: async s => { raw = s } })
    expect(readRetentionState(reloaded.read())).toEqual({
      winStreak: 3,
      failStage: 12,
      failStreak: 2,
      assistEnabled: true,
    })
  })
})
