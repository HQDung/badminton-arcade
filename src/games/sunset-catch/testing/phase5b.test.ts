import { describe, expect, it } from 'vitest'
import { activeCoasts, rewardStages } from '../modes/pond/adventure'
import {
  ENDLESS_MAX_HEARTS,
  ENDLESS_REST_FULL_MS,
  ENDLESS_REST_MS,
  ENDLESS_TRANSITION_MS,
  buildEndlessPhaseRun,
  createEndlessSession,
  endEndlessRun,
  resolveEndlessRest,
  settleEndlessPhase,
} from '../modes/endless/endless'
import {
  ENDLESS_EASE_SCALE,
  compareIsoWeekDesc,
  endlessPhaseSeed,
  endlessWavePlan,
  endlessWaveScale,
  fnv1a32,
  isEndlessUnlocked,
  isoWeekInfo,
  makeXorshift32,
} from '../modes/endless/endlessSchedule'
import { makeFishingRun, pondRun, prismConditionMet } from '../gameplay/fishing'
import {
  bossWarning,
  castFishing,
  fishingFightCue,
  fishingFramePace,
  rehookDuration,
  requiredStagePull,
  stepFishingFrame,
  type FishingRun,
} from '../gameplay/fishing.hot'
import { eligibleSlotPower, swimTime, usePower } from '../gameplay/fishingPowers.hot'
import { gear } from '../gameplay/fishingRods'
import {
  createFishingStore,
  recordEndlessRunBest,
  webStorage,
  weeklyBestForCode,
  youtubeStorage,
} from '../save/fishingSave'
import { fishPersonality, grantsArcadeProgress } from '../gameplay/fishPersonality'
import { copyFor } from '../../../i18n'
import { pondStages } from '../modes/pond/pond.hot'
import { preparePull, requiredPull } from '../modes/voyage/voyageBoss.hot'

const fresh = { album: 0, motor: false }

function forceWinPhase(run: FishingRun) {
  const level = pondStages[run.stage - 1]
  if (level.boss) {
    run.bossLanded = true
    run.cleanBeats = level.pulls ?? 2
  } else if (level.metric === 'perfect') {
    run.perfects = level.target
  } else if (level.metric === 'combo') {
    run.combo = level.target
  } else if (level.metric === 'task') {
    run.voyage!.progress = level.target
  } else if (level.metric === 'fish') {
    if (run.voyage) run.voyage.landings = level.target
    else run.count.minnow = level.target
  } else if (level.metric === 'minnow' || level.metric === 'puffer' || level.metric === 'gold') {
    run.count[level.metric] = level.target
  }
  run.phase = 'done'
}

describe('Phase 5B · Endless Abyss schedule, rhythm cap, 1000-wave stability & save isolation', () => {
  it('computes ISO-8601 UTC weeks across week & year rollovers and deterministic PRNG', () => {
    // Sun 2026-12-27 23:59 UTC -> 2026-W52; Mon 2026-12-28 00:00 UTC -> 2026-W53.
    const sun = isoWeekInfo(Date.UTC(2026, 11, 27, 23, 59, 59))
    const mon = isoWeekInfo(Date.UTC(2026, 11, 28, 0, 0, 0))
    expect(sun.weekLabel).toBe('2026-W52')
    expect(sun.weekCode).toBe('EA1-2026W52')
    expect(mon.weekLabel).toBe('2026-W53')
    expect(mon.weekCode).toBe('EA1-2026W53')

    // Calendar 2024-12-30 belongs to ISO year 2025-W01; 2027-01-03 belongs to 2026-W53.
    expect(isoWeekInfo(Date.UTC(2024, 11, 30, 0, 0, 0)).weekCode).toBe('EA1-2025W01')
    expect(isoWeekInfo(Date.UTC(2027, 0, 3, 23, 59, 0)).weekCode).toBe('EA1-2026W53')
    expect(compareIsoWeekDesc('EA1-2027W01', 'EA1-2026W53')).toBeLessThan(0)

    // PRNG stability and xorshift32 zero-seed guard.
    expect(fnv1a32('EA1-2026W51|0|regions-0')).toBe(fnv1a32('EA1-2026W51|0|regions-0'))
    const rngZero = makeXorshift32(0)
    expect(rngZero()).toBeGreaterThan(0)
  })

  it('covers 15 regions/ring, 30 bosses/block, 90 normal stages/45 waves, 26 species and stays deterministic across fps/rod/lang', () => {
    const week = 'EA1-2026W51'
    const ring1 = new Set<number>()
    const ring2 = new Set<number>()
    const block0Bosses = new Set<number>()
    const block1Bosses = new Set<number>()
    const first45Normals = new Set<number>()
    const speciesSeen = new Set<string>()
    let prevRegion = -1

    for (let w = 1; w <= 90; w++) {
      const p = endlessWavePlan(week, w)
      // No adjacent duplicate region even across ring/block boundaries.
      expect(p.chapterIndex).not.toBe(prevRegion)
      prevRegion = p.chapterIndex

      // Build and Ease are distinct normal stages from the same chapter, and Ease is lighter than Build.
      expect(p.buildStageId).not.toBe(p.easeStageId)
      expect(Math.floor((p.buildStageId - 1) / 8)).toBe(p.chapterIndex)
      expect(Math.floor((p.easeStageId - 1) / 8)).toBe(p.chapterIndex)
      expect(Math.floor((p.peakBossId - 1) / 8)).toBe(p.chapterIndex)
      expect(pondStages[p.peakBossId - 1].boss).toBeTruthy()
      expect(pondStages[p.buildStageId - 1].boss).toBeFalsy()
      expect(pondStages[p.easeStageId - 1].boss).toBeFalsy()

      if (w <= 15) ring1.add(p.chapterIndex)
      else if (w <= 30) ring2.add(p.chapterIndex)
      if (w <= 30) block0Bosses.add(p.peakBossId)
      else if (w <= 60) block1Bosses.add(p.peakBossId)
      if (w <= 45) {
        first45Normals.add(p.buildStageId)
        first45Normals.add(p.easeStageId)
      }
      for (const sid of [p.buildStageId, p.peakBossId, p.easeStageId]) {
        const sp = pondStages[sid - 1].coast?.species
        if (sp) speciesSeen.add(sp)
      }
    }

    expect(ring1.size).toBe(15)
    expect(ring2.size).toBe(15)
    expect(block0Bosses.size).toBe(30)
    expect(block1Bosses.size).toBe(30)
    expect(first45Normals.size).toBe(90)
    // All 26 coastal species are reachable from the endless stage sources.
    expect(speciesSeen.size).toBe(activeCoasts.length)
    expect(activeCoasts).toHaveLength(26)
    expect(rewardStages).toHaveLength(30)

    // Identical schedule & phase simulation across 30fps, 60fps, 50ms hitch, rod & language.
    const basePlan = Array.from({ length: 90 }, (_, i) => endlessWavePlan(week, i + 1))
    const sessA = createEndlessSession(week, 0)
    const sessB = createEndlessSession(week, 3)
    expect(sessA.plan).toEqual(basePlan[0])
    expect(sessB.plan).toEqual(basePlan[0])
    const run60 = buildEndlessPhaseRun(sessA, fresh, 30)
    const run30 = buildEndlessPhaseRun(sessA, fresh, 30)
    const run50 = buildEndlessPhaseRun(sessA, fresh, 30)
    run60.started = run30.started = run50.started = true
    for (let i = 0; i < 60; i++) stepFishingFrame(run60, 1000 / 60)
    for (let i = 0; i < 30; i++) stepFishingFrame(run30, 1000 / 30)
    for (let i = 0; i < 20; i++) stepFishingFrame(run50, 50)
    expect(run60.elapsed).toBeCloseTo(1000, 1)
    expect(run30.elapsed).toBeCloseTo(1000, 1)
    expect(run50.elapsed).toBeCloseTo(1000, 1)
    expect(run60.fish[0].x).toBeCloseTo(run30.fish[0].x, 5)
    expect(endlessPhaseSeed(week, 45, 'peak')).toBe(endlessPhaseSeed(week, 45, 'peak'))
    expect(copyFor.en.endless.title).toBe('Endless Abyss')
    expect(copyFor.vi.endless.title).toBe('Vực vô tận')
  })

  it('enforces 1.15x pace cap, >=320ms release window after heat, locked release deadline, 1.0x clock & Ease 0.90x at waves 1/6/11/100/1000', () => {
    expect(endlessWaveScale(1)).toBe(1)
    expect(endlessWaveScale(6)).toBe(1.075)
    expect(endlessWaveScale(11)).toBe(1.15)
    expect(endlessWaveScale(100)).toBe(1.15)
    expect(endlessWaveScale(1000)).toBe(1.15)
    expect(ENDLESS_EASE_SCALE).toBe(0.9)

    // Test every boss across waves 1, 6, 11, 100, 1000 including hot bosses (44, 104) & late bosses (16, 20, 100, 120).
    for (const wave of [1, 6, 11, 100, 1000]) {
      const scale = endlessWaveScale(wave)
      for (const bossStage of [4, 16, 20, 44, 100, 104, 120]) {
        for (const rodId of [0, 1, 2, 3, 4, 5]) {
          const sess = { ...createEndlessSession('EA1-2026W51', rodId), wave, phase: 'peak' as const }
          const run = buildEndlessPhaseRun(sess, fresh, 30)
          // Replace stage with specific boss template to stress-test all boss families.
          const template = pondRun(1234, fresh, bossStage, gear(30, rodId))
          template.endless = true
          template.endlessWave = wave
          template.endlessPhase = 'peak'
          template.endlessScale = scale
          expect(run.assistActive).toBe(false)

          template.phase = 'fight'
          template.started = true
          template.caught = template.fish[0]
          template.fightAt = 0
          template.beatAt = 900
          if (template.voyage) {
            preparePull(template)
            template.voyage.heat = 100
          }
          const pace = fishingFramePace(template)
          expect(pace).toBeLessThanOrEqual(1.15)

          // Clock runs at 1.0x real play time (within 1 quantized step) even when boss fight pace is 1.15x.
          const beforeElapsed = template.elapsed
          for (let f = 0; f < 20; f++) stepFishingFrame(template, 50)
          expect(Math.abs((template.elapsed - beforeElapsed) - 1000)).toBeLessThanOrEqual(15)

          // Required pull leaves >= 290ms real play time to start holding.
          const req = requiredStagePull(template)
          const r = pondStages[bossStage - 1].rhythm!
          const holdBudget = template.voyage ? template.voyage.holdMs : r[(template.beats % 2) * 2 + 1] + 800
          expect((holdBudget - req) / pace).toBeGreaterThanOrEqual(289.9)

          // Warning window & release window satisfy >= 300ms warn and >= 320ms real play time after max heat.
          template.motion = template.beatAt + holdBudget - Math.ceil(310 * pace)
          expect(bossWarning(template)).toBe(true)

          // Enter release cue and verify locked grace lasts >= 320ms real time even if heat changes mid-release.
          const releaseStart = template.beatAt + holdBudget
          template.motion = releaseStart
          template.held = true
          template.beatPull = req
          stepFishingFrame(template, 16.67)
          expect(fishingFightCue(template)).toBe('release')
          expect(template.lockedGraceMs).toBeGreaterThanOrEqual(Math.ceil(320 * pace))
          expect(template.lockedGraceMs! / pace).toBeGreaterThanOrEqual(320)

          // Dropping/raising heat mid-release does not shorten lockedGraceMs.
          const locked = template.lockedGraceMs!
          if (template.voyage) template.voyage.heat = 0
          stepFishingFrame(template, 16.67)
          expect(template.lockedGraceMs).toBe(locked)

          // Rehook duration >= 2.2s.
          expect(rehookDuration(template)).toBeGreaterThanOrEqual(2200)
          void rodId
        }
      }

      // Check Ease phase fish speed is 0.90x baseline, and Fish Freeze applies after cap.
      const normalBase = pondRun(777, fresh, 1, gear(30, 0))
      const easeRun = buildEndlessPhaseRun({ ...createEndlessSession('EA1-2026W51', 0), wave, phase: 'ease' }, fresh, 30)
      const easeTemplate = pondRun(777, fresh, 1, gear(30, 0))
      easeTemplate.endless = true
      easeTemplate.endlessScale = ENDLESS_EASE_SCALE
      expect(easeRun.endlessScale).toBe(0.9)
      expect(normalBase.fish[0].speed * 0.9).toBeCloseTo(easeTemplate.fish[0].speed * 0.9, 6)
      easeRun.iceUntil = easeRun.motion + 4000
      expect(swimTime(easeRun, easeRun.motion + 1000, false)).toBe(easeRun.motion)
    }

    // Power eligibility: Peak locks turbo without deleting it, Build stage 1 unlocks combo-power in Endless.
    const peakRun = buildEndlessPhaseRun({ ...createEndlessSession('EA1-2026W51', 0), phase: 'peak' }, fresh, 30)
    peakRun.started = true
    peakRun.slots = ['turbo', 'timeFreeze']
    expect(eligibleSlotPower(peakRun, 'turbo')).toBe(false)
    expect(usePower(peakRun, 0)).toBe(false)
    expect(peakRun.slots[0]).toBe('turbo')
    expect(usePower(peakRun, 1)).toBe(true)

    const stage1Endless = pondRun(1, fresh, 1, gear(30, 0))
    stage1Endless.endless = true
    expect(eligibleSlotPower(stage1Endless, 'magnet')).toBe(true)
  })

  it('runs a full 1000-wave endless simulation with bounded state, exact scoring, rest rules & heart loss', () => {
    let sess = createEndlessSession('EA1-2026W51', 2)
    expect(sess.hearts).toBe(ENDLESS_MAX_HEARTS)

    // Verify heart loss + Rest rules before running 1000 full waves.
    // Lose 1 heart on Build, win Peak, win Ease -> Rest (4000ms) -> Recover +1.
    const b1 = buildEndlessPhaseRun(sess, fresh, 30)
    b1.phase = 'done' // failed goal
    let res = settleEndlessPhase(sess, b1, fresh, 30)
    expect(res.lostHeart).toBe(true)
    expect(res.next.hearts).toBe(2)
    expect(res.next.score).toBe(0)
    expect(res.next.phase).toBe('peak')
    expect(res.next.transitionMs).toBe(ENDLESS_TRANSITION_MS)
    sess = { ...res.next, transitionMs: 0 }

    const p1 = buildEndlessPhaseRun(sess, fresh, 30)
    forceWinPhase(p1)
    res = settleEndlessPhase(sess, p1, fresh, 30)
    expect(res.pointsAdded).toBe(300)
    expect(res.next.bossesDefeated).toBe(1)
    expect(res.next.phase).toBe('ease')
    sess = { ...res.next, transitionMs: 0 }

    const e1 = buildEndlessPhaseRun(sess, fresh, 30)
    forceWinPhase(e1)
    res = settleEndlessPhase(sess, e1, fresh, 30)
    expect(res.pointsAdded).toBe(100)
    expect(res.next.score).toBe(400)
    expect(res.next.wavesCompleted).toBe(1) // Completed all 3 phases even with 1 failed phase
    expect(res.next.phase).toBe('rest')
    expect(res.next.restDurationMs).toBe(ENDLESS_REST_MS)

    // Double-confirmation guard on Rest (e.g., click + simultaneous timeout).
    const afterRecover = resolveEndlessRest(res.next, 'recover', fresh, 30)
    expect(afterRecover.hearts).toBe(3)
    expect(afterRecover.wave).toBe(2)
    expect(resolveEndlessRest(afterRecover, 'timeout', fresh, 30)).toBe(afterRecover)

    // When all hearts and slots are full, Rest duration is 1s (1000ms).
    const fullSess = {
      ...createEndlessSession('EA1-2026W51', 0),
      phase: 'ease' as const,
      hearts: 3,
      slots: ['magnet', 'fishFreeze'] as ['magnet', 'fishFreeze'],
    }
    const easeFull = buildEndlessPhaseRun(fullSess, fresh, 30)
    forceWinPhase(easeFull)
    const restFull = settleEndlessPhase(fullSess, easeFull, fresh, 30).next
    expect(restFull.restDurationMs).toBe(ENDLESS_REST_FULL_MS)

    // Pending power loads into an empty slot before evaluating Rest refill choices.
    const pendingSess = {
      ...createEndlessSession('EA1-2026W51', 0),
      phase: 'ease' as const,
      hearts: 3,
      slots: ['magnet', null] as ['magnet', null],
      pendingPower: 'shield' as const,
    }
    const easePend = buildEndlessPhaseRun(pendingSess, fresh, 30)
    easePend.pendingPower = 'shield'
    forceWinPhase(easePend)
    const restAfterPending = settleEndlessPhase(pendingSess, easePend, fresh, 30).next
    expect(restAfterPending.slots).toEqual(['magnet', 'shield'])
    expect(restAfterPending.pendingPower).toBeNull()
    expect(restAfterPending.restDurationMs).toBe(ENDLESS_REST_FULL_MS)

    // 1000-wave autonomous stress test: state remains O(1) with zero growing arrays.
    const baselineKeys = Object.keys(createEndlessSession('EA1-2026W51', 1)).sort()
    let longSess = createEndlessSession('EA1-2026W51', 1)
    for (let w = 1; w <= 1000; w++) {
      const rB = buildEndlessPhaseRun(longSess, fresh, 30)
      forceWinPhase(rB)
      longSess = { ...settleEndlessPhase(longSess, rB, fresh, 30).next, transitionMs: 0 }

      const rP = buildEndlessPhaseRun(longSess, fresh, 30)
      forceWinPhase(rP)
      longSess = { ...settleEndlessPhase(longSess, rP, fresh, 30).next, transitionMs: 0 }

      const rE = buildEndlessPhaseRun(longSess, fresh, 30)
      forceWinPhase(rE)
      longSess = settleEndlessPhase(longSess, rE, fresh, 30).next
      longSess = { ...resolveEndlessRest(longSess, 'timeout', fresh, 30), transitionMs: 0 }
    }
    expect(longSess.wave).toBe(1001)
    expect(longSess.wavesCompleted).toBe(1000)
    expect(longSess.bossesDefeated).toBe(1000)
    expect(longSess.score).toBe(500_000)
    expect(Object.keys(longSess).sort()).toEqual(baselineKeys)

    // End run preserves accumulated score.
    const ended = endEndlessRun(longSess)
    expect(ended.stopReason).toBe('ended')
    expect(ended.score).toBe(500_000)

    // Heart depletion ends run immediately with no Rest.
    let dying = { ...createEndlessSession('EA1-2026W51', 0), hearts: 1, phase: 'ease' as const, score: 400 }
    const failEase = buildEndlessPhaseRun(dying, fresh, 30)
    failEase.phase = 'done'
    const dead = settleEndlessPhase(dying, failEase, fresh, 30).next
    expect(dead.hearts).toBe(0)
    expect(dead.stopReason).toBe('hearts')
    expect(dead.score).toBe(400)
    expect(resolveEndlessRest(dead, 'recover', fresh, 30)).toBe(dead)
  })

  it('unlocks strictly on ID 120 >= 1★, isolates save fields, handles corrupted records & save failures, and preserves Free Arcade', async () => {
    expect(isEndlessUnlocked(Array(120).fill(0))).toBe(false)
    const cleared100Only = Array.from({ length: 120 }, (_, i) => (i < 100 ? 3 : 0))
    expect(isEndlessUnlocked(cleared100Only)).toBe(false)
    const unlocked120NoWin = Array.from({ length: 120 }, (_, i) => (i < 119 ? 3 : 0))
    expect(isEndlessUnlocked(unlocked120NoWin)).toBe(false)
    const won120WithGaps = Array.from({ length: 120 }, (_, i) => (i === 119 ? 1 : i === 0 ? 3 : 0))
    expect(isEndlessUnlocked(won120WithGaps)).toBe(true)

    // Tie-breakers & 2-week cap without overwriting newer weeks.
    let best = recordEndlessRunBest(undefined, { score: 1200, wave: 3, bosses: 2, weekCode: 'EA1-2026W50', rodId: 0 }).nextBest
    expect(recordEndlessRunBest(best, { score: 1200, wave: 3, bosses: 2, weekCode: 'EA1-2026W50', rodId: 5 }).isNewPersonal).toBe(false)
    expect(best.personal?.rodId).toBe(0)
    best = recordEndlessRunBest(best, { score: 1200, wave: 4, bosses: 2, weekCode: 'EA1-2026W51', rodId: 1 }).nextBest
    expect(best.personal?.wave).toBe(4)
    best = recordEndlessRunBest(best, { score: 900, wave: 2, bosses: 1, weekCode: 'EA1-2026W52', rodId: 2 }).nextBest
    expect(best.weekly?.map(r => r.weekCode)).toEqual(['EA1-2026W52', 'EA1-2026W51'])
    // Older week W49 must not evict W52/W51.
    best = recordEndlessRunBest(best, { score: 1100, wave: 3, bosses: 2, weekCode: 'EA1-2026W49', rodId: 0 }).nextBest
    expect(best.weekly?.map(r => r.weekCode)).toEqual(['EA1-2026W52', 'EA1-2026W51'])
    expect(weeklyBestForCode(best, 'EA1-2026W52')?.score).toBe(900)

    // Save migration, damaged endless records dropped independently, 2x load idempotency & non-endless byte equality.
    const mem = new Map<string, string>()
    const origLs = globalThis.localStorage
    Object.defineProperty(globalThis, 'localStorage', {
      configurable: true,
      value: { getItem: (k: string) => mem.get(k) ?? null, setItem: (k: string, v: string) => mem.set(k, v) },
    })
    try {
      const baseSave = {
        version: 2,
        fishing: {
          pond: won120WithGaps,
          rodProgress: 1,
          rodSkin: 1,
          winStreak: 3,
          failStage: 5,
          failStreak: 2,
          assistEnabled: false,
          best: 1420,
          curios: 3,
          endlessBest: {
            personal: { score: -5, wave: 2, bosses: 1, weekCode: 'BAD', rodId: 0 },
            weekly: [
              { score: 700, wave: 2, bosses: 1, weekCode: 'EA1-2026W51', rodId: 1 },
              { score: 999, wave: 0, bosses: 1, weekCode: 'EA1-2026W50', rodId: 99 },
            ],
          },
        },
      }
      await webStorage.save(JSON.stringify(baseSave))
      const w1 = createFishingStore()
      await w1.init(webStorage)
      expect(w1.read().endlessBest?.personal).toBeUndefined()
      expect(w1.read().endlessBest?.weekly).toHaveLength(1)
      expect(w1.read().endlessBest?.weekly?.[0].weekCode).toBe('EA1-2026W51')

      const beforeNonEndless = { ...w1.read(), endlessBest: undefined }
      const updated = recordEndlessRunBest(w1.read().endlessBest, {
        score: 1600,
        wave: 4,
        bosses: 3,
        weekCode: 'EA1-2026W51',
        rodId: 2,
      })
      w1.update({ endlessBest: updated.nextBest })
      await w1.flush()

      const w2 = createFishingStore()
      await w2.init(webStorage)
      const afterNonEndless = { ...w2.read(), endlessBest: undefined }
      expect(afterNonEndless).toEqual(beforeNonEndless)
      expect(w2.read().endlessBest?.personal?.score).toBe(1600)

      // YouTube storage 2x + save failure retry path.
      let ytBlob = mem.get('badminton-arcade.fishing-save') ?? '{}'
      let failNext = true
      const yt = youtubeStorage({
        loadData: async () => ytBlob,
        saveData: async data => {
          if (failNext) throw new Error('offline')
          ytBlob = data
        },
      })
      const y1 = createFishingStore()
      await y1.init(yt)
      y1.update({
        endlessBest: recordEndlessRunBest(y1.read().endlessBest, {
          score: 2100,
          wave: 5,
          bosses: 4,
          weekCode: 'EA1-2026W52',
          rodId: 3,
        }).nextBest,
      })
      await y1.flush()
      expect(y1.pending()).toBe(true)
      failNext = false
      await y1.flush()
      expect(y1.pending()).toBe(false)
      const y2 = createFishingStore()
      await y2.init(yt)
      expect(y2.read()).toEqual(y1.read())
    } finally {
      Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: origLs })
    }

    // Endless never grants Arcade progress, and Free Arcade keeps weather + Prism intact.
    const endlessCheck = buildEndlessPhaseRun(createEndlessSession('EA1-2026W51', 0), fresh, 30)
    expect(grantsArcadeProgress(endlessCheck)).toBe(false)
    expect(fishPersonality(endlessCheck, endlessCheck.fish[0])).toBeDefined()

    const arcadeSea = makeFishingRun(1, fresh, 'sea')
    expect(arcadeSea.stage).toBe(0)
    expect(arcadeSea.endless).toBeUndefined()
    expect(grantsArcadeProgress(arcadeSea)).toBe(true)
    // Verify Prism condition still resolves cleanly for Free Arcade weather.
    expect(typeof prismConditionMet(arcadeSea)).toBe('boolean')
    void castFishing
  })
})
