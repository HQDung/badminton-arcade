import { legacyRoute84 } from '../modes/pond/adventure'
import { adventureProgressRatio } from '../gameplay/fishingRetention'
import { gear, rodIndex, rods } from '../gameplay/fishingRods'
import { fishingShoreScale, fishingSpriteScale, pondRun } from '../gameplay/fishing'
import {
  castFishing,
  catchTypes,
  fishingAimTarget,
  fishingFightCue,
  fishingFramePace,
  stepMs,
  fishingHeight,
  fishingLandingPercent,
  fishingPullGoal,
  fishingWidth,
  isDebris,
  isGiant,
  rehookZone,
  stepFishing,
  stepFishingFrame,
  tapBoss,
  tugRod,
  waterline,
  type FestivalProgress,
  type Fish,
  type FishingRun,
} from '../gameplay/fishing.hot'
import { usePower } from '../gameplay/fishingPowers.hot'
import { pondCount, pondStages, pondStars, pullCount, regions, tugGoal } from '../modes/pond/pond.hot'
import { active, missionSide } from '../modes/voyage/voyage.hot'

export type ProfileId = 'casual' | 'average' | 'averagePower' | 'skilled'

export type ProfileConfig = {
  id: ProfileId
  label: string
  aimReactionMs: readonly [number, number]
  preferPerfect: boolean
  smartVoyageFilter: boolean
  fightHoldDelayMs: readonly [number, number]
  fightReleaseDelayMs: readonly [number, number]
  rehookDelayMs: readonly [number, number]
  rehookOffset: readonly [number, number]
  rescueIntervalMs: number
  usePowers: boolean
}

export const AUDIT_PROFILES: Record<ProfileId, ProfileConfig> = {
  casual: {
    id: 'casual',
    label: 'Casual (new player)',
    aimReactionMs: [210, 310],
    preferPerfect: false,
    smartVoyageFilter: false,
    fightHoldDelayMs: [220, 340],
    fightReleaseDelayMs: [270, 560],
    rehookDelayMs: [550, 950],
    rehookOffset: [14, 34],
    rescueIntervalMs: 380,
    usePowers: false,
  },
  average: {
    id: 'average',
    label: 'Average',
    aimReactionMs: [140, 210],
    preferPerfect: true,
    smartVoyageFilter: true,
    fightHoldDelayMs: [130, 210],
    fightReleaseDelayMs: [170, 320],
    rehookDelayMs: [360, 600],
    rehookOffset: [6, 18],
    rescueIntervalMs: 240,
    usePowers: false,
  },
  averagePower: {
    id: 'averagePower',
    label: 'Average + Power-ups',
    aimReactionMs: [140, 210],
    preferPerfect: true,
    smartVoyageFilter: true,
    fightHoldDelayMs: [130, 210],
    fightReleaseDelayMs: [170, 320],
    rehookDelayMs: [360, 600],
    rehookOffset: [6, 18],
    rescueIntervalMs: 240,
    usePowers: true,
  },
  skilled: {
    id: 'skilled',
    label: 'Skilled',
    aimReactionMs: [50, 85],
    preferPerfect: true,
    smartVoyageFilter: true,
    fightHoldDelayMs: [45, 85],
    fightReleaseDelayMs: [95, 175],
    rehookDelayMs: [160, 260],
    rehookOffset: [0, 8],
    rescueIntervalMs: 140,
    usePowers: false,
  },
}

export const ALL_PROFILE_IDS: readonly ProfileId[] = ['casual', 'average', 'averagePower', 'skilled']

export const DEFAULT_AUDIT_FRESH: FestivalProgress = { album: 0, motor: false }

export function mobilePortraitWaterScale(clientWidth = 366, clientHeight = 700, canvasTop = 0, viewportHeight = clientHeight): number {
  const pixelUnit = fishingWidth / clientWidth
  const viewHeight = clientHeight * pixelUnit
  const shoreLift = 68 * pixelUnit
  const skyScale = fishingShoreScale(viewHeight - shoreLift, shoreLift, viewportHeight > clientWidth, canvasTop * pixelUnit, viewportHeight * pixelUnit)
  return (viewHeight - shoreLift - waterline * skyScale) / (fishingHeight - waterline)
}

export const DEFAULT_WATER_SCALE = mobilePortraitWaterScale()

export function mobilePortraitSpriteUnit(clientWidth = 366, clientHeight = 696): number {
  const pixelUnit = fishingWidth / clientWidth
  return pixelUnit * fishingSpriteScale(clientWidth, clientHeight)
}

export const DEFAULT_SPRITE_UNIT = mobilePortraitSpriteUnit()

export function auditSeedAt(index: number): number {
  return (index + 1) * 7919
}

function hashUnit(seed: number, channel: number, step: number): number {
  let x = (seed ^ Math.imul(channel + 1, 2654435761) ^ Math.imul(step + 1, 1597334677)) >>> 0
  x = Math.imul(x ^ (x >>> 16), 2246822519) >>> 0
  x = Math.imul(x ^ (x >>> 13), 3266489917) >>> 0
  return ((x ^ (x >>> 16)) >>> 0) / 4294967296
}

function sampleRange(seed: number, channel: number, step: number, range: readonly [number, number]): number {
  const u = hashUnit(seed, channel, step)
  return range[0] + (range[1] - range[0]) * u
}

export type InputEvent =
  | { frame: number; kind: 'cast' }
  | { frame: number; kind: 'tapBoss'; dx: number; dy: number; unit: number }
  | { frame: number; kind: 'tugRod' }
  | { frame: number; kind: 'hold' }
  | { frame: number; kind: 'release' }
  | { frame: number; kind: 'usePower'; slot: 0 | 1 }

export type LossReason =
  | 'won'
  | 'timeout'
  | 'escaped'
  | 'slip2'
  | 'claw'
  | 'rehook'
  | 'noPins'
  | 'shortProgress'

export type RunAuditResult = {
  rodId: number
  stage: number
  route84: number | 'hidden'
  seed: number
  profile: ProfileId
  won: boolean
  stars: number
  leftPct: number
  elapsedMs: number
  limitMs: number
  motionMs: number
  firstCastWaitMs: number
  neverCast: boolean
  openOnEntry: boolean
  windowSamplesMs: number[]
  lossReason: LossReason
  progressRatio: number
  nearMiss: boolean
  cleanBeats: number
  slips: number
  errors: number
  perfects: number
  finalPhase: FishingRun['phase']
  inputs?: InputEvent[]
}

function isStageTargetFish(run: FishingRun, fish: Fish | undefined, profile: ProfileConfig): boolean {
  if (!fish) return false
  const level = pondStages[run.stage - 1]
  const v = run.voyage
  if (fish.power) {
    if (!profile.usePowers) return false
    return fish.power === 'extraTime' || !run.slots[0] || !run.slots[1]
  }
  const needsTool = Boolean(v?.tool && !v.marked && ((!active(v, run.motion) && !(v.tool === 'knot' && v.saved)) || run.stage === 38 || run.stage === 50))
  if (needsTool) return fish.tool === v?.tool
  if (fish.visitor || isDebris(fish.kind) || fish.kind === 'shield') return false
  if (level.boss) return isGiant(fish.kind)
  if (run.stage === 59 && fish.species === 'Jellyfish') return false
  if (run.stage === 31 && !fish.species) return false

  if (profile.smartVoyageFilter && v) {
    if (run.stage === 58 && fish.y < 320) return false
    if (run.stage === 74 && v.firstCatch === fish) return false
    if (run.stage === 35 || run.stage === 38 || run.stage === 50 || run.stage === 71 ||
      run.stage === 75 || run.stage === 78 || run.stage === 79 ||
      run.stage === 82 || run.stage === 86 || run.stage === 87 || run.stage === 98) {
      if (!missionSide(run, fish, run.motion, fish.x)) return false
    }
  }

  if (['combo', 'fish', 'perfect', 'task'].includes(level.metric)) return true
  return fish.kind === level.metric
}

function wantPerfectCast(run: FishingRun, profile: ProfileConfig): boolean {
  if (!profile.preferPerfect) return false
  const level = pondStages[run.stage - 1]
  const v = run.voyage
  const needsTool = Boolean(v?.tool && !v.marked && ((!active(v, run.motion) && !(v.tool === 'knot' && v.saved)) || run.stage === 38 || run.stage === 50))
  return level.metric === 'perfect' || (v?.tool === 'pearl' && run.stage !== 46 && !needsTool)
}

function cloneProbeRun(run: FishingRun): FishingRun {
  return {
    ...run,
    slots: [run.slots[0], run.slots[1]],
    events: [...run.events],
    fish: run.fish.map(f => ({ ...f })),
    count: { ...run.count },
    voyage: run.voyage ? { ...run.voyage, gates: [...run.voyage.gates] } : undefined,
  }
}

function measureAimWindowMs(run: FishingRun, perfectOnly: boolean, profile: ProfileConfig): number {
  const probe = cloneProbeRun(run)
  const step = perfectOnly ? 10 : 20
  let ms = 0
  const maxProbeMs = 1200
  while (ms < maxProbeMs && probe.phase === 'aim' && probe.elapsed < probe.limit) {
    const idx = fishingAimTarget(probe, 0, perfectOnly)
    if (!isStageTargetFish(probe, probe.fish[idx], profile)) break
    stepFishing(probe, step)
    ms += step
  }
  return ms
}

function selectPowerToUse(run: FishingRun, profile: ProfileConfig): 0 | 1 | null {
  if (!profile.usePowers) return null
  const level = pondStages[run.stage - 1]
  for (const slot of [0, 1] as const) {
    const power = run.slots[slot]
    if (!power) continue
    switch (power) {
      case 'shield':
        if (!run.shield && (level.hazard || level.metric === 'combo')) return slot
        break
      case 'magnet':
        if (run.phase === 'aim' && run.magnetCasts === 0) return slot
        break
      case 'fishFreeze':
        if (run.iceUntil <= run.motion && (run.phase === 'fight' || run.phase === 'aim')) return slot
        break
      case 'turbo':
        if (run.turboUntil <= run.motion && (run.phase === 'reel' || run.phase === 'aim')) return slot
        break
      case 'timeFreeze':
        if (run.pauseUntil <= run.motion && (run.elapsed >= run.limit * 0.35 || run.limit - run.elapsed <= 14_000)) return slot
        break
    }
  }
  return null
}

function classifyLossReason(run: FishingRun): LossReason {
  if (pondStars(run) > 0) return 'won'
  const level = pondStages[run.stage - 1]
  if (run.stage === 30 && run.voyage?.pins === 0 && run.elapsed < run.limit) return 'noPins'
  if (level.boss) {
    if (run.voyage?.mistake === 'claw') return 'claw'
    if (run.voyage?.mistake === 'rehook') return 'rehook'
    if (run.slips >= 2 || run.feedback === 'splash') return 'slip2'
    if (run.feedback === 'escaped') return 'escaped'
    return 'timeout'
  }
  if (run.elapsed >= run.limit) return 'timeout'
  return 'shortProgress'
}

function computeProgressRatio(run: FishingRun): number {
  return adventureProgressRatio(run)
}

export function simulateStageRun(options: {
  stage: number
  seed: number
  profile: ProfileId
  rodId?: number
  assist?: boolean
  winStreak?: number
  frameDeltaMs?: number
  waterScale?: number
  recordInputs?: boolean
}): RunAuditResult {
  const { stage, seed, profile: profileId, assist = false, winStreak = 0, frameDeltaMs = 16.67, waterScale = DEFAULT_WATER_SCALE, recordInputs = false } = options
  const rodId = rodIndex(options.rodId ?? 0, 25)
  const profile = AUDIT_PROFILES[profileId]
  const run = pondRun(seed, DEFAULT_AUDIT_FRESH, stage, rodId > 0 ? gear(25, rodId) : undefined, { assist, winStreak })
  run.waterScale = waterScale

  const inputs: InputEvent[] | undefined = recordInputs ? [] : undefined
  const level = pondStages[stage - 1]
  const checkPerfect = level.metric === 'perfect' || wantPerfectCast(run, profile)
  const pixelUnit = fishingWidth / 366
  const spriteUnit = DEFAULT_SPRITE_UNIT

  const entryIdx = fishingAimTarget(run, 0, checkPerfect)
  const openOnEntry = isStageTargetFish(run, run.fish[entryIdx], profile)

  const windowSamplesMs: number[] = []
  let prevInWindow = false
  let simTimeMs = 0
  let firstCastWaitMs = -1
  let actionSeq = 0

  let scheduledCastAt = -1
  let scheduledRehookAt = -1
  let rehookOffsetDx = 0
  let rehookOffsetDy = 0

  let cueState: 'none' | 'bite' | 'pull' | 'release' = 'none'
  let cueChangedAt = 0
  let targetHoldDelay = 0
  let targetReleaseDelay = 0
  let desiredHeld = false

  let nextRescueAt = 0
  let lastPhase: FishingRun['phase'] = run.phase

  const maxSimMs = (level.seconds + 45) * 1000
  let frame = 0

  while (run.phase !== 'done' && simTimeMs < maxSimMs) {
    if (run.phase !== lastPhase) {
      if (run.phase !== 'aim') {
        scheduledCastAt = -1
        scheduledRehookAt = -1
        prevInWindow = false
      }
      if (run.phase !== 'fight') {
        cueState = 'none'
        desiredHeld = false
      }
      if (run.phase === 'rescue') {
        nextRescueAt = simTimeMs + 1500 + profile.rescueIntervalMs
      }
      lastPhase = run.phase
    }

    const powerSlot = selectPowerToUse(run, profile)
    if (powerSlot !== null && usePower(run, powerSlot)) {
      inputs?.push({ frame, kind: 'usePower', slot: powerSlot })
    }

    if (run.phase === 'aim') {
      const v = run.voyage
      if (v?.rehookUntil) {
        if (rehookZone(run) === 'valid') {
          if (scheduledRehookAt < 0) {
            scheduledRehookAt = simTimeMs + sampleRange(seed, 3, actionSeq++, profile.rehookDelayMs)
            const dist = sampleRange(seed, 4, actionSeq, profile.rehookOffset) * pixelUnit
            const angle = hashUnit(seed, 5, actionSeq) * Math.PI * 2
            rehookOffsetDx = Math.cos(angle) * dist
            rehookOffsetDy = Math.sin(angle) * dist
          }
          if (simTimeMs >= scheduledRehookAt) {
            if (tapBoss(run, rehookOffsetDx, rehookOffsetDy, spriteUnit)) {
              inputs?.push({ frame, kind: 'tapBoss', dx: rehookOffsetDx, dy: rehookOffsetDy, unit: spriteUnit })
            }
            scheduledRehookAt = -1
          }
        }
      } else {
        const perfectAim = wantPerfectCast(run, profile)
        const measurePerfect = level.metric === 'perfect' || perfectAim
        const scanEvery = measurePerfect || profileId === 'skilled' || frameDeltaMs >= 25 ? 1 : 2
        if (scheduledCastAt < 0 && frame % scanEvery === 0) {
          const targetIdx = fishingAimTarget(run, 0, perfectAim)
          const validTarget = isStageTargetFish(run, run.fish[targetIdx], profile)
          const maxWindowSamples = measurePerfect ? 2 : 1
          if (windowSamplesMs.length < maxWindowSamples) {
            const inWindow = perfectAim === measurePerfect
              ? validTarget
              : isStageTargetFish(run, run.fish[fishingAimTarget(run, 0, measurePerfect)], profile)
            if (inWindow && !prevInWindow) {
              const width = measureAimWindowMs(run, measurePerfect, profile)
              if (width > 0) windowSamplesMs.push(width)
            }
            prevInWindow = inWindow
          }
          if (validTarget) {
            scheduledCastAt = simTimeMs + sampleRange(seed, 1, actionSeq++, profile.aimReactionMs)
          }
        } else if (scheduledCastAt >= 0 && simTimeMs >= scheduledCastAt) {
          scheduledCastAt = -1
          if (castFishing(run)) {
            if (firstCastWaitMs < 0) firstCastWaitMs = simTimeMs
            inputs?.push({ frame, kind: 'cast' })
          }
        }
      }
    } else if (run.phase === 'fight') {
      const cue = fishingFightCue(run)
      if (cue !== cueState) {
        cueState = cue
        cueChangedAt = simTimeMs
        if (cue === 'pull') {
          targetHoldDelay = sampleRange(seed, 6, actionSeq++, profile.fightHoldDelayMs)
        } else if (cue === 'release') {
          targetReleaseDelay = sampleRange(seed, 7, actionSeq++, profile.fightReleaseDelayMs)
        }
      }
      if (cueState === 'bite') {
        desiredHeld = false
      } else if (cueState === 'pull') {
        desiredHeld = simTimeMs >= cueChangedAt + targetHoldDelay
      } else if (cueState === 'release') {
        desiredHeld = simTimeMs < cueChangedAt + targetReleaseDelay
      }

      if (desiredHeld !== run.held) {
        if (desiredHeld) {
          run.held = true
          inputs?.push({ frame, kind: 'hold' })
        } else {
          if (run.held) run.releasedAt = run.motion
          run.held = false
          inputs?.push({ frame, kind: 'release' })
        }
      }
    } else if (run.phase === 'rescue') {
      if (run.tugs < tugGoal(run) && simTimeMs >= nextRescueAt) {
        if (tugRod(run)) {
          inputs?.push({ frame, kind: 'tugRod' })
        }
        nextRescueAt = simTimeMs + profile.rescueIntervalMs
      }
    }

    stepFishingFrame(run, frameDeltaMs)
    simTimeMs += frameDeltaMs
    frame++
  }

  const stars = pondStars(run)
  const won = stars > 0
  const leftPct = won ? Math.max(0, ((run.limit - run.elapsed) / Math.max(1, run.limit)) * 100) : 0
  const lossReason = classifyLossReason(run)
  const progressRatio = computeProgressRatio(run)
  const nearMiss = !won && progressRatio >= 0.7
  const legacyIdx = legacyRoute84.indexOf(stage)
  const r84 = legacyIdx >= 0 ? legacyIdx + 1 : 0

  return {
    rodId,
    stage,
    route84: r84 > 0 ? r84 : 'hidden',
    seed,
    profile: profileId,
    won,
    stars,
    leftPct,
    elapsedMs: run.elapsed,
    limitMs: run.limit,
    motionMs: run.motion,
    firstCastWaitMs: firstCastWaitMs >= 0 ? firstCastWaitMs : simTimeMs,
    neverCast: firstCastWaitMs < 0,
    openOnEntry,
    windowSamplesMs,
    lossReason,
    progressRatio,
    nearMiss,
    cleanBeats: run.cleanBeats,
    slips: run.slips,
    errors: run.voyage?.errors ?? 0,
    perfects: run.perfects,
    finalPhase: run.phase,
    inputs,
  }
}

export function replayWithRawStepFishing(options: {
  stage: number
  seed: number
  rodId?: number
  frameDeltaMs: number
  waterScale?: number
  inputs: InputEvent[]
}): FishingRun {
  const { stage, seed, frameDeltaMs, waterScale = DEFAULT_WATER_SCALE, inputs } = options
  const rodId = rodIndex(options.rodId ?? 0, 25)
  const run = rodId > 0 ? pondRun(seed, DEFAULT_AUDIT_FRESH, stage, gear(25, rodId)) : pondRun(seed, DEFAULT_AUDIT_FRESH, stage)
  run.waterScale = waterScale
  let cursor = 0
  const level = pondStages[stage - 1]
  const maxFrames = Math.ceil(((level.seconds + 45) * 1000) / frameDeltaMs)

  for (let frame = 0; frame < maxFrames && run.phase !== 'done'; frame++) {
    while (cursor < inputs.length && inputs[cursor].frame === frame) {
      const ev = inputs[cursor++]
      switch (ev.kind) {
        case 'usePower': usePower(run, ev.slot); break
        case 'cast': castFishing(run); break
        case 'tapBoss': tapBoss(run, ev.dx, ev.dy, ev.unit); break
        case 'tugRod': tugRod(run); break
        case 'hold': run.held = true; break
        case 'release':
          if (run.held && run.phase === 'fight') run.releasedAt = run.motion
          run.held = false
          break
      }
    }
    // Reference playback still calls the raw fixed-step integrator. Consume
    // real-time hitstop before pacing, stopping at each simulation boundary
    // so a bite created inside this frame freezes its remaining real delta.
    let remaining = frameDeltaMs
    while (remaining > 0) {
      const stopped = Math.min(remaining, run.biteStopMs ?? 0)
      run.biteStopMs = (run.biteStopMs ?? 0) - stopped
      remaining -= stopped
      if (remaining === 0) break
      const pace = fishingFramePace(run)
      const realStep = Math.min(remaining, Math.max(.001, (stepMs - run.carry) / pace))
      stepFishing(run, realStep * pace, run.endless ? realStep : realStep * pace)
      remaining -= realStep
    }
  }
  return run
}

export function wilson95(wins: number, total: number): [number, number] {
  if (total <= 0) return [0, 0]
  const z = 1.959963984540054
  const p = wins / total
  const denom = 1 + (z * z) / total
  const center = (p + (z * z) / (2 * total)) / denom
  const margin = (z * Math.sqrt((p * (1 - p) + (z * z) / (4 * total)) / total)) / denom
  return [
    Math.round(Math.max(0, center - margin) * 10000) / 10000,
    Math.round(Math.min(1, center + margin) * 10000) / 10000,
  ]
}

function percentile(sorted: readonly number[], q: number): number {
  if (sorted.length === 0) return 0
  const pos = Math.max(0, Math.min(sorted.length - 1, (sorted.length - 1) * q))
  const lo = Math.floor(pos)
  const hi = Math.ceil(pos)
  return sorted[lo] + (sorted[hi] - sorted[lo]) * (pos - lo)
}

function round2(n: number): number {
  return Math.round(n * 100) / 100
}

function round4(n: number): number {
  return Math.round(n * 10000) / 10000
}

export type StageProfileMetrics = {
  id: number
  route84: number | 'hidden'
  name: string
  region: string
  chapter84: number | null
  chapter100: number
  slot8: number
  isBoss: boolean
  metric: string
  profile: ProfileId
  seeds: number
  wins: number
  pWin: number
  wilson95: [number, number]
  p3Star: number
  avgLeftPct: number
  avgWindowMs: number
  medianWindowMs: number
  p10WindowMs: number
  openOnEntryPct: number
  firstCastWaitMs: { median: number; p95: number; max: number }
  neverCastCount: number
  lossReasons: Record<Exclude<LossReason, 'won'>, number>
  nearMissCount: number
  nearMissPct: number
  nearMissOfTotalPct: number
}

export type GroupAggregate = {
  key: string
  stageCount: number
  profile: ProfileId
  runs: number
  pWin: number
  p3Star: number
  avgLeftPct: number
  avgWindowMs: number
  p10WindowMs: number
  firstCastMaxMs: number
  nearMissPct: number
}

export type DifficultyAuditReport = {
  generatedAt: string
  rodId: number
  rodName: string
  assist: boolean
  winStreak: number
  frameDeltaMs: number
  waterScale: number
  seedsPerStage: number
  routeMode: '84' | '100' | '120' | 'both'
  durationMs: number
  stages: StageProfileMetrics[]
  summaries: {
    route84: GroupAggregate[]
    all100: GroupAggregate[]
    hidden16: GroupAggregate[]
    bosses12Open: GroupAggregate[]
    bosses13Hidden: GroupAggregate[]
    bossVsNormal: GroupAggregate[]
    byChapter84: GroupAggregate[]
    byChapter100: GroupAggregate[]
    bySlot100: GroupAggregate[]
  }
  highlights: {
    hardWalls: StageProfileMetrics[]
    perfectStages: StageProfileMetrics[]
    slowFirstCastStages: StageProfileMetrics[]
    open12BossesAverage: StageProfileMetrics[]
    hidden13BossesAverage: StageProfileMetrics[]
  }
}

function summarizeStageProfile(runs: RunAuditResult[]): StageProfileMetrics {
  const first = runs[0]
  const id = first.stage
  const level = pondStages[id - 1]
  const region = regions[Math.floor((id - 1) / 4)]?.name ?? 'Unknown'
  const c84 = first.route84 === 'hidden' ? null : Math.floor((first.route84 - 1) / 7) + 1
  const c100 = Math.floor((id - 1) / 8) + 1
  const slot8 = ((id - 1) % 8) + 1
  const seeds = runs.length
  const winsList = runs.filter(r => r.won)
  const losses = runs.filter(r => !r.won)
  const wins = winsList.length
  const stars3 = runs.filter(r => r.stars === 3).length
  const avgLeftPct = wins > 0 ? round2(winsList.reduce((s, r) => s + r.leftPct, 0) / wins) : 0

  const windows = runs.flatMap(r => r.windowSamplesMs).sort((a, b) => a - b)
  const avgWindowMs = windows.length > 0 ? round2(windows.reduce((s, w) => s + w, 0) / windows.length) : 0
  const medianWindowMs = round2(percentile(windows, 0.5))
  const p10WindowMs = round2(percentile(windows, 0.1))
  const openOnEntryPct = round2((runs.filter(r => r.openOnEntry).length / seeds) * 100)

  const waits = runs.map(r => r.firstCastWaitMs).sort((a, b) => a - b)
  const neverCastCount = runs.filter(r => r.neverCast).length

  const lossReasons: Record<Exclude<LossReason, 'won'>, number> = {
    timeout: 0,
    escaped: 0,
    slip2: 0,
    claw: 0,
    rehook: 0,
    noPins: 0,
    shortProgress: 0,
  }
  let nearMissCount = 0
  for (const r of losses) {
    if (r.lossReason !== 'won') lossReasons[r.lossReason]++
    if (r.nearMiss) nearMissCount++
  }

  return {
    id,
    route84: first.route84,
    name: level.name,
    region,
    chapter84: c84,
    chapter100: c100,
    slot8,
    isBoss: Boolean(level.boss),
    metric: level.metric,
    profile: first.profile,
    seeds,
    wins,
    pWin: round4(wins / seeds),
    wilson95: wilson95(wins, seeds),
    p3Star: round4(stars3 / seeds),
    avgLeftPct,
    avgWindowMs,
    medianWindowMs,
    p10WindowMs,
    openOnEntryPct,
    firstCastWaitMs: {
      median: round2(percentile(waits, 0.5)),
      p95: round2(percentile(waits, 0.95)),
      max: round2(waits[waits.length - 1] ?? 0),
    },
    neverCastCount,
    lossReasons,
    nearMissCount,
    nearMissPct: losses.length > 0 ? round2((nearMissCount / losses.length) * 100) : 0,
    nearMissOfTotalPct: round2((nearMissCount / seeds) * 100),
  }
}

function aggregateGroup(
  key: string,
  profile: ProfileId,
  items: StageProfileMetrics[],
  rawRunsByKey: Map<string, RunAuditResult[]>,
): GroupAggregate {
  const relevantRuns = items.flatMap(m => rawRunsByKey.get(`${m.id}:${profile}`) ?? [])
  const total = relevantRuns.length
  const wins = relevantRuns.filter(r => r.won)
  const losses = relevantRuns.filter(r => !r.won)
  const windows = relevantRuns.flatMap(r => r.windowSamplesMs).sort((a, b) => a - b)
  const maxWait = relevantRuns.reduce((m, r) => Math.max(m, r.firstCastWaitMs), 0)
  const nearMiss = losses.filter(r => r.nearMiss).length

  return {
    key,
    stageCount: items.length,
    profile,
    runs: total,
    pWin: total > 0 ? round4(wins.length / total) : 0,
    p3Star: total > 0 ? round4(relevantRuns.filter(r => r.stars === 3).length / total) : 0,
    avgLeftPct: wins.length > 0 ? round2(wins.reduce((s, r) => s + r.leftPct, 0) / wins.length) : 0,
    avgWindowMs: windows.length > 0 ? round2(windows.reduce((s, w) => s + w, 0) / windows.length) : 0,
    p10WindowMs: round2(percentile(windows, 0.1)),
    firstCastMaxMs: round2(maxWait),
    nearMissPct: losses.length > 0 ? round2((nearMiss / losses.length) * 100) : 0,
  }
}

export function resolveAuditStageIds(routeMode: '84' | '100' | '120' | 'both' = 'both', stagesFilter?: number[]): number[] {
  const allIds = Array.from({ length: routeMode === '100' ? 100 : pondStages.length }, (_, i) => i + 1)
  const baseIds = routeMode === '84' ? [...legacyRoute84] : allIds
  return stagesFilter?.length ? baseIds.filter(id => stagesFilter.includes(id)) : baseIds
}

export function simulateStageBatch(options: {
  stageIds: number[]
  seedsCount: number
  rodId?: number
  assist?: boolean
  winStreak?: number
  frameDeltaMs: number
  waterScale: number
  profiles?: ProfileId[]
}): RunAuditResult[] {
  const rodId = rodIndex(options.rodId ?? 0, 25)
  const assist = Boolean(options.assist)
  const winStreak = options.winStreak ?? 0
  const profiles = options.profiles ?? [...ALL_PROFILE_IDS]
  const results: RunAuditResult[] = []
  for (const id of options.stageIds) {
    for (const profile of profiles) {
      for (let i = 0; i < options.seedsCount; i++) {
        results.push(
          simulateStageRun({
            stage: id,
            seed: auditSeedAt(i),
            profile,
            rodId,
            assist,
            winStreak,
            frameDeltaMs: options.frameDeltaMs,
            waterScale: options.waterScale,
          }),
        )
      }
    }
  }
  return results
}

export function buildDifficultyAuditReport(options: {
  runs: RunAuditResult[]
  seedsCount: number
  rodId?: number
  assist?: boolean
  winStreak?: number
  routeMode: '84' | '100' | '120' | 'both'
  frameDeltaMs: number
  waterScale: number
  profiles?: ProfileId[]
  durationMs: number
}): DifficultyAuditReport {
  const { runs, seedsCount, routeMode, frameDeltaMs, waterScale, durationMs } = options
  const rodId = rodIndex(options.rodId ?? runs[0]?.rodId ?? 0, 25)
  const assist = Boolean(options.assist)
  const winStreak = options.winStreak ?? 0
  const profiles = options.profiles ?? [...ALL_PROFILE_IDS]
  const stageMetrics: StageProfileMetrics[] = []
  const rawByKey = new Map<string, RunAuditResult[]>()

  for (const r of runs) {
    const key = `${r.stage}:${r.profile}`
    let list = rawByKey.get(key)
    if (!list) {
      list = []
      rawByKey.set(key, list)
    }
    list.push(r)
  }

  const sortedKeys = [...rawByKey.keys()].sort((a, b) => {
    const [sa, pa] = a.split(':')
    const [sb, pb] = b.split(':')
    const diff = Number(sa) - Number(sb)
    return diff !== 0 ? diff : profiles.indexOf(pa as ProfileId) - profiles.indexOf(pb as ProfileId)
  })
  for (const key of sortedKeys) {
    stageMetrics.push(summarizeStageProfile(rawByKey.get(key)!))
  }

  const aggByFilter = (key: string, pred: (m: StageProfileMetrics) => boolean) =>
    profiles.map(p => aggregateGroup(key, p, stageMetrics.filter(m => m.profile === p && pred(m)), rawByKey))

  const byChapter84: GroupAggregate[] = []
  for (let ch = 1; ch <= 12; ch++) {
    byChapter84.push(...aggByFilter(`route84:ch${ch}`, m => m.chapter84 === ch))
  }
  const byChapter100: GroupAggregate[] = []
  for (let ch = 1; ch <= 15; ch++) {
    byChapter100.push(...aggByFilter(`all100:ch${ch}`, m => m.chapter100 === ch))
  }
  const bySlot100: GroupAggregate[] = []
  for (let slot = 1; slot <= 8; slot++) {
    bySlot100.push(...aggByFilter(`slot${slot}`, m => m.slot8 === slot))
  }

  const avgMetrics = stageMetrics.filter(m => m.profile === 'average')
  const skilledMetrics = stageMetrics.filter(m => m.profile === 'skilled')

  const hardWallIds = new Set(
    avgMetrics
      .filter(m => {
        const skilled = skilledMetrics.find(s => s.id === m.id)
        return m.pWin <= 0.45 || (skilled ? skilled.pWin < 0.85 : false)
      })
      .map(m => m.id),
  )

  return {
    generatedAt: new Date().toISOString(),
    rodId,
    rodName: rods[rodId],
    assist,
    winStreak,
    frameDeltaMs,
    waterScale: round2(waterScale),
    seedsPerStage: seedsCount,
    routeMode,
    durationMs,
    stages: stageMetrics,
    summaries: {
      route84: aggByFilter('route84', m => m.route84 !== 'hidden'),
      all100: aggByFilter('all100', () => true),
      hidden16: aggByFilter('hidden16', m => m.route84 === 'hidden'),
      bosses12Open: aggByFilter('bosses12Open', m => m.isBoss && m.route84 !== 'hidden'),
      bosses13Hidden: aggByFilter('bosses13Hidden', m => m.isBoss && m.route84 === 'hidden'),
      bossVsNormal: [
        ...aggByFilter('boss', m => m.isBoss),
        ...aggByFilter('normal', m => !m.isBoss),
      ],
      byChapter84: byChapter84.filter(g => g.stageCount > 0),
      byChapter100: byChapter100.filter(g => g.stageCount > 0),
      bySlot100: bySlot100.filter(g => g.stageCount > 0),
    },
    highlights: {
      hardWalls: avgMetrics.filter(m => hardWallIds.has(m.id)).sort((a, b) => a.pWin - b.pWin),
      perfectStages: stageMetrics.filter(m => m.metric === 'perfect' && (m.profile === 'average' || m.profile === 'skilled')),
      slowFirstCastStages: [...avgMetrics]
        .sort((a, b) => b.firstCastWaitMs.max - a.firstCastWaitMs.max)
        .slice(0, 12),
      open12BossesAverage: avgMetrics.filter(m => m.isBoss && m.route84 !== 'hidden'),
      hidden13BossesAverage: avgMetrics.filter(m => m.isBoss && m.route84 === 'hidden'),
    },
  }
}

export function runDifficultyAudit(options: {
  seeds?: number
  stages?: number[]
  rodId?: number
  assist?: boolean
  winStreak?: number
  routeMode?: '84' | '100' | '120' | 'both'
  frameDeltaMs?: number
  waterScale?: number
  profiles?: ProfileId[]
} = {}): DifficultyAuditReport {
  const t0 = performance.now()
  const seedsCount = options.seeds ?? 30
  const rodId = rodIndex(options.rodId ?? 0, 25)
  const assist = Boolean(options.assist)
  const winStreak = options.winStreak ?? 0
  const routeMode = options.routeMode ?? 'both'
  const frameDeltaMs = options.frameDeltaMs ?? 16.67
  const waterScale = options.waterScale ?? DEFAULT_WATER_SCALE
  const profiles = options.profiles ?? [...ALL_PROFILE_IDS]
  const stageIds = resolveAuditStageIds(routeMode, options.stages)
  const runs = simulateStageBatch({ stageIds, seedsCount, rodId, assist, winStreak, frameDeltaMs, waterScale, profiles })
  return buildDifficultyAuditReport({
    runs,
    seedsCount,
    rodId,
    assist,
    winStreak,
    routeMode,
    frameDeltaMs,
    waterScale,
    profiles,
    durationMs: Math.round(performance.now() - t0),
  })
}

export type AssistStageComparison = {
  id: number
  name: string
  slot8: number
  isBoss: boolean
  metric: string
  casualBeforePWin: number
  casualAfterPWin: number
  averageBeforePWin: number
  averageAfterPWin: number
  deltaAveragePWin: number
  averageBeforeP3Star: number
  averageAfterP3Star: number
  skilledBeforePWin: number
  skilledAfterPWin: number
  skilledBeforeP3Star: number
  skilledAfterP3Star: number
}

export type AssistGroupComparison = {
  key: string
  profile: ProfileId
  stageCount: number
  beforePWin: number
  afterPWin: number
  deltaPWin: number
  beforeP3Star: number
  afterP3Star: number
}

export type AssistComparisonReport = {
  generatedAt: string
  rodId: number
  rodName: string
  seedsPerStage: number
  frameDeltaMs: number
  waterScale: number
  routeMode: '84' | '100' | '120' | 'both'
  durationMs: number
  maxAfterP3Star: number
  groups: AssistGroupComparison[]
  stages: AssistStageComparison[]
}

export function buildAssistComparisonReport(
  baseline: DifficultyAuditReport,
  assisted: DifficultyAuditReport,
  durationMs: number,
): AssistComparisonReport {
  const maxAfterP3Star = assisted.stages.reduce((max, m) => Math.max(max, m.p3Star), 0)
  const pairGroup = (
    key: string,
    profile: ProfileId,
    beforeList: GroupAggregate[],
    afterList: GroupAggregate[],
  ): AssistGroupComparison | null => {
    const b = beforeList.find(g => g.key === key && g.profile === profile)
    const a = afterList.find(g => g.key === key && g.profile === profile)
    if (!b || !a) return null
    return {
      key,
      profile,
      stageCount: b.stageCount,
      beforePWin: b.pWin,
      afterPWin: a.pWin,
      deltaPWin: round4(a.pWin - b.pWin),
      beforeP3Star: b.p3Star,
      afterP3Star: a.p3Star,
    }
  }

  const groups: AssistGroupComparison[] = []
  for (const profile of ['casual', 'average', 'skilled'] as const) {
    const all = pairGroup('all100', profile, baseline.summaries.all100, assisted.summaries.all100)
    if (all) groups.push(all)
    const boss = pairGroup('boss', profile, baseline.summaries.bossVsNormal, assisted.summaries.bossVsNormal)
    if (boss) groups.push(boss)
    const normal = pairGroup('normal', profile, baseline.summaries.bossVsNormal, assisted.summaries.bossVsNormal)
    if (normal) groups.push(normal)
  }
  for (let slot = 1; slot <= 8; slot++) {
    const s = pairGroup(`slot${slot}`, 'average', baseline.summaries.bySlot100, assisted.summaries.bySlot100)
    if (s) groups.push(s)
  }

  const stageIds = [...new Set(baseline.stages.map(s => s.id))].sort((a, b) => a - b)
  const find = (rep: DifficultyAuditReport, id: number, p: ProfileId) =>
    rep.stages.find(m => m.id === id && m.profile === p)

  const stages: AssistStageComparison[] = stageIds.map(id => {
    const casB = find(baseline, id, 'casual')
    const casA = find(assisted, id, 'casual')
    const avgB = find(baseline, id, 'average')!
    const avgA = find(assisted, id, 'average')!
    const skB = find(baseline, id, 'skilled')
    const skA = find(assisted, id, 'skilled')
    return {
      id,
      name: avgB.name,
      slot8: avgB.slot8,
      isBoss: avgB.isBoss,
      metric: avgB.metric,
      casualBeforePWin: casB?.pWin ?? 0,
      casualAfterPWin: casA?.pWin ?? 0,
      averageBeforePWin: avgB.pWin,
      averageAfterPWin: avgA.pWin,
      deltaAveragePWin: round4(avgA.pWin - avgB.pWin),
      averageBeforeP3Star: avgB.p3Star,
      averageAfterP3Star: avgA.p3Star,
      skilledBeforePWin: skB?.pWin ?? 0,
      skilledAfterPWin: skA?.pWin ?? 0,
      skilledBeforeP3Star: skB?.p3Star ?? 0,
      skilledAfterP3Star: skA?.p3Star ?? 0,
    }
  })

  return {
    generatedAt: new Date().toISOString(),
    rodId: baseline.rodId,
    rodName: baseline.rodName,
    seedsPerStage: baseline.seedsPerStage,
    frameDeltaMs: baseline.frameDeltaMs,
    waterScale: baseline.waterScale,
    routeMode: baseline.routeMode,
    durationMs,
    maxAfterP3Star,
    groups,
    stages,
  }
}

const chapterBossEndIds = new Set([16, 24, 32, 40, 48, 56, 64, 72, 80, 88, 96, 100, 104, 112, 120])
const armorAndTugBossIds = new Set([8, 24, 40, 52, 64, 68, 72, 80, 84, 100, 116, 120])
const timedToolNames = new Set(['bell', 'lens', 'pin', 'orb', 'pearl'])

export type RodGroupSummary = {
  key: string
  profile: ProfileId
  stageCount: number
  pWin: number
  p3Star: number
  avgLeftPct: number
  avgWindowMs: number
}

export type RodComparisonEntry = {
  rodId: number
  rodName: string
  all100AveragePWin: number
  all100AveragePowerPWin: number
  all100SkilledPWin: number
  groups: RodGroupSummary[]
  chapterBosses: { id: number; name: string; averagePWin: number; skilledPWin: number }[]
  chapterBossOver50: { id: number; name: string; averagePWin: number }[]
}

export type RodMatrixReport = {
  generatedAt: string
  seedsPerStage: number
  frameDeltaMs: number
  waterScale: number
  routeMode: '84' | '100' | '120' | 'both'
  durationMs: number
  rods: RodComparisonEntry[]
}

function summarizeStageSlice(key: string, profile: ProfileId, items: StageProfileMetrics[]): RodGroupSummary {
  const matched = items.filter(m => m.profile === profile)
  const totalRuns = matched.reduce((s, m) => s + m.seeds, 0)
  const wins = matched.reduce((s, m) => s + m.wins, 0)
  const avgP3 = matched.length ? matched.reduce((s, m) => s + m.p3Star, 0) / matched.length : 0
  const wonStages = matched.filter(m => m.wins > 0)
  const avgLeft = wonStages.length ? wonStages.reduce((s, m) => s + m.avgLeftPct, 0) / wonStages.length : 0
  const winStages = matched.filter(m => m.avgWindowMs > 0)
  const avgWindowMs = winStages.length ? winStages.reduce((s, m) => s + m.avgWindowMs, 0) / winStages.length : 0
  return {
    key,
    profile,
    stageCount: matched.length,
    pWin: totalRuns > 0 ? round4(wins / totalRuns) : 0,
    p3Star: round4(avgP3),
    avgLeftPct: round2(avgLeft),
    avgWindowMs: round2(avgWindowMs),
  }
}

export function buildRodComparisonReport(reports: DifficultyAuditReport[], durationMs: number): RodMatrixReport {
  const first = reports[0]
  return {
    generatedAt: new Date().toISOString(),
    seedsPerStage: first?.seedsPerStage ?? 0,
    frameDeltaMs: first?.frameDeltaMs ?? 16.67,
    waterScale: first?.waterScale ?? DEFAULT_WATER_SCALE,
    routeMode: first?.routeMode ?? '100',
    durationMs,
    rods: reports.map(report => {
      const stages = report.stages
      const findGroup = (key: string, profile: ProfileId) =>
        report.summaries.all100.find(g => g.key === key && g.profile === profile)
      const isArmorTug = (m: StageProfileMetrics) => armorAndTugBossIds.has(m.id)
      const isPrecision = (m: StageProfileMetrics) => m.metric === 'perfect'
      const isTempo = (m: StageProfileMetrics) => !m.isBoss && (m.metric === 'fish' || m.metric === 'task')
      const isTimedTool = (m: StageProfileMetrics) => {
        const tool = pondStages[m.id - 1]?.tool
        return Boolean(tool && timedToolNames.has(tool))
      }
      const isCombo = (m: StageProfileMetrics) => m.metric === 'combo'
      const isChapterBoss = (m: StageProfileMetrics) => chapterBossEndIds.has(m.id)

      const avgChapter = stages.filter(m => m.profile === 'average' && isChapterBoss(m))
      const skChapter = stages.filter(m => m.profile === 'skilled' && isChapterBoss(m))
      const chapterBosses = avgChapter.map(m => ({
        id: m.id,
        name: m.name,
        averagePWin: m.pWin,
        skilledPWin: skChapter.find(s => s.id === m.id)?.pWin ?? 0,
      }))
      const chapterBossOver50 = chapterBosses
        .filter(b => b.averagePWin > 0.5)
        .map(({ id, name, averagePWin }) => ({ id, name, averagePWin }))

      return {
        rodId: report.rodId,
        rodName: report.rodName,
        all100AveragePWin: findGroup('all100', 'average')?.pWin ?? 0,
        all100AveragePowerPWin: findGroup('all100', 'averagePower')?.pWin ?? 0,
        all100SkilledPWin: findGroup('all100', 'skilled')?.pWin ?? 0,
        groups: [
          summarizeStageSlice('all100', 'average', stages),
          summarizeStageSlice('all100', 'averagePower', stages),
          summarizeStageSlice('armorTugBoss', 'average', stages.filter(isArmorTug)),
          summarizeStageSlice('precision', 'average', stages.filter(isPrecision)),
          summarizeStageSlice('tempoFishTask', 'average', stages.filter(isTempo)),
          summarizeStageSlice('timedTool', 'average', stages.filter(isTimedTool)),
          summarizeStageSlice('allNormal', 'averagePower', stages.filter(m => !m.isBoss)),
          summarizeStageSlice('combo', 'average', stages.filter(isCombo)),
          summarizeStageSlice('chapterBoss', 'average', stages.filter(isChapterBoss)),
        ],
        chapterBosses,
        chapterBossOver50,
      }
    }),
  }
}

export function evaluateAuditGates(report: DifficultyAuditReport): string[] {
  const failures: string[] = []
  const skilled = report.stages.filter(m => m.profile === 'skilled')
  const average = report.stages.filter(m => m.profile === 'average')

  for (const m of skilled) {
    if (m.pWin < 0.85) {
      failures.push(`Skilled pWin below 0.85 on ID ${m.id} (${m.route84}, ${m.name}): ${(m.pWin * 100).toFixed(1)}%`)
    }
    if (m.p3Star === 0) {
      failures.push(`Skilled has 0% 3-star on ID ${m.id} (${m.route84}, ${m.name})`)
    }
  }
  for (const m of average) {
    if (m.firstCastWaitMs.max > 20_000) {
      failures.push(`Max firstCastWaitMs > 20s on ID ${m.id} (${m.route84}, ${m.name}): ${m.firstCastWaitMs.max}ms`)
    }
    if ((m.id === 60 || m.id === 96) && m.firstCastWaitMs.max > 6400) {
      failures.push(`Abyss firstCastWaitMs > 2 flash cycles (6400ms) on ID ${m.id} (${m.name}): ${m.firstCastWaitMs.max}ms`)
    }
    if (m.metric === 'perfect' && m.avgWindowMs < 165) {
      failures.push(`Perfect window avg < 165ms on ID ${m.id} (${m.route84}, ${m.name}): ${m.avgWindowMs}ms`)
    }
  }
  return failures
}
