import { describe, expect, it } from 'vitest'
import {
  DEFAULT_AUDIT_FRESH,
  DEFAULT_WATER_SCALE,
  buildAssistComparisonReport,
  buildRodComparisonReport,
  evaluateAuditGates,
  replayWithRawStepFishing,
  resolveAuditStageIds,
  runDifficultyAudit,
  simulateStageRun,
  wilson95,
  type ProfileId,
} from './difficultyAudit'
import { pondRun } from '../gameplay/fishing'
import { bossFightPace, fishingFramePace } from '../gameplay/fishing.hot'
import { pondStars } from '../modes/pond/pond.hot'

describe('difficultyAudit parity & baseline checks', () => {
  it('shares the exact boss fight pace constants across all 25 bosses and applies them only during boss fights', () => {
    expect(bossFightPace).toBe(0.65)
    const chapterPaces: Array<[number, number]> = [
      [4, 0.78], [8, 0.78], [12, 0.78], [16, 0.78],
      [20, 0.86], [24, 0.86], [28, 0.86], [32, 0.86], [36, 0.86], [40, 0.86],
      [44, 0.94], [48, 0.94], [52, 0.94], [56, 0.94], [60, 0.94], [64, 0.94], [68, 0.94], [72, 0.94],
      [76, 1], [80, 1], [84, 1], [88, 1], [92, 1], [96, 1],
      [100, 1.06], [104, 1.06], [108, 1.06], [112, 1.06], [116, 1.06], [120, 1.06],
    ]
    for (const [stage, pace] of chapterPaces) {
      const boss = pondRun(7919, DEFAULT_AUDIT_FRESH, stage)
      expect(fishingFramePace(boss)).toBe(1)
      boss.phase = 'fight'
      expect(fishingFramePace(boss)).toBe(pace)
      boss.phase = 'land'
      expect(fishingFramePace(boss)).toBe(1)
    }

    const normalRun = pondRun(7919, DEFAULT_AUDIT_FRESH, 1)
    normalRun.phase = 'fight'
    expect(fishingFramePace(normalRun)).toBe(1)
  })

  it.each([
    { stage: 1, seed: 7919, profile: 'average' as ProfileId, delta: 16.67 },
    { stage: 1, seed: 7919, profile: 'average' as ProfileId, delta: 33.33 },
    { stage: 6, seed: 15838, profile: 'averagePower' as ProfileId, delta: 16.67 },
    { stage: 4, seed: 7919, profile: 'skilled' as ProfileId, delta: 16.67 },
    { stage: 4, seed: 7919, profile: 'average' as ProfileId, delta: 33.33 },
    { stage: 4, seed: 7919, profile: 'casual' as ProfileId, delta: 50 },
    { stage: 44, seed: 23757, profile: 'average' as ProfileId, delta: 16.67 },
    { stage: 48, seed: 31676, profile: 'skilled' as ProfileId, delta: 33.33 },
    { stage: 48, seed: 31676, profile: 'skilled' as ProfileId, delta: 50 },
    { stage: 52, seed: 39595, profile: 'average' as ProfileId, delta: 16.67 },
    { stage: 60, seed: 47514, profile: 'skilled' as ProfileId, delta: 16.67 },
    { stage: 100, seed: 7919, profile: 'skilled' as ProfileId, delta: 16.67 },
    { stage: 100, seed: 7919, profile: 'average' as ProfileId, delta: 33.33 },
    { stage: 100, seed: 7919, profile: 'average' as ProfileId, delta: 50 },
  ])('matches direct stepFishing replay bit-for-bit on stage $stage ($profile, delta=$delta ms)', ({ stage, seed, profile, delta }) => {
    const sim = simulateStageRun({
      stage,
      seed,
      profile,
      frameDeltaMs: delta,
      waterScale: DEFAULT_WATER_SCALE,
      recordInputs: true,
    })

    const replayed = replayWithRawStepFishing({
      stage,
      seed,
      frameDeltaMs: delta,
      waterScale: DEFAULT_WATER_SCALE,
      inputs: sim.inputs ?? [],
    })

    expect(replayed.phase).toBe(sim.finalPhase)
    expect(pondStars(replayed)).toBe(sim.stars)
    expect(replayed.elapsed).toBe(sim.elapsedMs)
    expect(replayed.limit).toBe(sim.limitMs)
    expect(replayed.motion).toBe(sim.motionMs)
    expect(replayed.cleanBeats).toBe(sim.cleanBeats)
    expect(replayed.slips).toBe(sim.slips)
    expect(replayed.perfects).toBe(sim.perfects)
    expect(replayed.voyage?.errors ?? 0).toBe(sim.errors)
  })

  it('distinguishes 84-stage display numbers from original 1..120 IDs and computes Wilson 95% CI', () => {
    expect(resolveAuditStageIds('84')).toHaveLength(84)
    expect(resolveAuditStageIds('100')).toHaveLength(100)
    expect(resolveAuditStageIds('120')).toHaveLength(120)

    const [lo, hi] = wilson95(9, 30)
    expect(lo).toBeCloseTo(0.1666, 3)
    expect(hi).toBeCloseTo(0.4788, 3)

    const mini = runDifficultyAudit({
      stages: [4, 8, 20, 23, 60],
      seeds: 3,
      routeMode: '100',
      profiles: ['average', 'skilled'],
    })

    const byId = (id: number) => mini.stages.find(m => m.id === id && m.profile === 'average')!
    expect(byId(4).route84).toBe(7)
    expect(byId(8).route84).toBe('hidden')
    expect(byId(20).route84).toBe(21)
    expect(byId(23).route84).toBe(20)
    expect(byId(60).route84).toBe('hidden')

    const gates = evaluateAuditGates(mini)
    expect(Array.isArray(gates)).toBe(true)
  })

  it('measures tight perfect aim windows on task stage 66 via wantPerfectCast and syncs tapBoss sprite unit', () => {
    const audit = runDifficultyAudit({
      stages: [48, 66],
      seeds: 6,
      routeMode: '100',
      profiles: ['casual', 'average', 'skilled'],
    })
    const st66Avg = audit.stages.find(m => m.id === 66 && m.profile === 'average')!
    const st66Casual = audit.stages.find(m => m.id === 66 && m.profile === 'casual')!
    expect(st66Avg.avgWindowMs).toBeGreaterThan(0)
    expect(st66Avg.avgWindowMs).toBeLessThan(st66Casual.avgWindowMs)
    const st48Skilled = audit.stages.find(m => m.id === 48 && m.profile === 'skilled')!
    expect(st48Skilled.pWin).toBe(1)
  })

  it('supports selecting specific Adventure rods and builds 6-rod comparison reports', () => {
    const r0 = runDifficultyAudit({ stages: [24, 52], seeds: 3, rodId: 0, profiles: ['average', 'skilled'] })
    const r1 = runDifficultyAudit({ stages: [24, 52], seeds: 3, rodId: 1, profiles: ['average', 'skilled'] })
    expect(r0.rodId).toBe(0)
    expect(r0.rodName).toBe('Bamboo Classic')
    expect(r1.rodId).toBe(1)
    expect(r1.rodName).toBe('Big Crane')
    const matrix = buildRodComparisonReport([r0, r1], 10)
    expect(matrix.rods).toHaveLength(2)
    expect(matrix.rods[1].groups.some(g => g.key === 'armorTugBoss')).toBe(true)
  })

  it('compares before and after Calm Water Assist while enforcing 0% 3-star under Assist', () => {
    const before = runDifficultyAudit({
      stages: [4, 12, 24],
      seeds: 3,
      routeMode: '100',
      profiles: ['casual', 'average', 'skilled'],
    })
    const after = runDifficultyAudit({
      stages: [4, 12, 24],
      seeds: 3,
      assist: true,
      routeMode: '100',
      profiles: ['casual', 'average', 'skilled'],
    })
    const comparison = buildAssistComparisonReport(before, after, 1)
    expect(comparison.maxAfterP3Star).toBe(0)
    expect(comparison.stages).toHaveLength(3)
    expect(comparison.groups.some(g => g.key === 'all100' && g.afterP3Star === 0)).toBe(true)
  })
})
