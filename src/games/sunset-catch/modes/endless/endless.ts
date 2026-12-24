import { endlessRun } from '../../gameplay/fishing'
import type { FestivalProgress, FishingRun } from '../../gameplay/fishing.hot'
import { nextStageSlotPower, type Slot } from '../../gameplay/fishingPowers.hot'
import { gear } from '../../gameplay/fishingRods'
import { pondStages, pondStars } from '../pond/pond.hot'
import {
  endlessPhaseSeed,
  endlessWavePlan,
  type EndlessPhase,
  type EndlessPlayPhase,
  type EndlessWavePlan,
} from './endlessSchedule'
import type { EndlessRecord } from '../../save/fishingSave'

export const ENDLESS_MAX_HEARTS = 3
export const ENDLESS_BUILD_POINTS = 100
export const ENDLESS_PEAK_POINTS = 300
export const ENDLESS_EASE_POINTS = 100
export const ENDLESS_TRANSITION_MS = 600
export const ENDLESS_REST_MS = 4000
export const ENDLESS_REST_FULL_MS = 1000
export const ENDLESS_PAUSE_RESUME_MS = 1000

export type EndlessStopReason = 'hearts' | 'ended'
export type EndlessRestChoice = 'recover' | 'refill' | 'timeout'

export type EndlessSession = {
  weekCode: string
  rodId: number
  wave: number
  phase: EndlessPhase
  score: number
  hearts: number
  wavesCompleted: number
  bossesDefeated: number
  slots: [Slot, Slot]
  pendingPower: Slot
  stopReason: EndlessStopReason | null
  restChoiceMade: boolean
  restDurationMs: number
  restLeftMs: number
  transitionMs: number
  resumeDelayMs: number
  baselinePersonalScore: number
  baselineWeeklyScore: number
  beatPersonal: boolean
  beatWeekly: boolean
  plan: EndlessWavePlan
  nextPlan: EndlessWavePlan
}

export function createEndlessSession(
  weekCode: string,
  rodId: number,
  personalBest?: EndlessRecord,
  weeklyBest?: EndlessRecord,
): EndlessSession {
  return {
    weekCode,
    rodId,
    wave: 1,
    phase: 'build',
    score: 0,
    hearts: ENDLESS_MAX_HEARTS,
    wavesCompleted: 0,
    bossesDefeated: 0,
    slots: [null, null],
    pendingPower: null,
    stopReason: null,
    restChoiceMade: false,
    restDurationMs: ENDLESS_REST_MS,
    restLeftMs: ENDLESS_REST_MS,
    transitionMs: 0,
    resumeDelayMs: 0,
    baselinePersonalScore: personalBest?.score ?? -1,
    baselineWeeklyScore: weeklyBest?.score ?? -1,
    beatPersonal: false,
    beatWeekly: false,
    plan: endlessWavePlan(weekCode, 1),
    nextPlan: endlessWavePlan(weekCode, 2),
  }
}

export function endlessPhaseStageAndScale(plan: EndlessWavePlan, phase: EndlessPlayPhase): { stage: number; scale: number } {
  switch (phase) {
    case 'build': return { stage: plan.buildStageId, scale: plan.waveScale }
    case 'peak': return { stage: plan.peakBossId, scale: plan.waveScale }
    case 'ease': return { stage: plan.easeStageId, scale: plan.easeScale }
  }
}

export function buildEndlessPhaseRun(
  session: EndlessSession,
  festival: FestivalProgress,
  rodCount: number,
  waterScale?: number,
): FishingRun {
  const playPhase: EndlessPlayPhase = session.phase === 'rest' ? 'build' : session.phase
  const { stage, scale } = endlessPhaseStageAndScale(session.plan, playPhase)
  const seed = endlessPhaseSeed(session.weekCode, session.wave, playPhase)
  const run = endlessRun(seed, festival, stage, gear(rodCount, session.rodId), {
    wave: session.wave,
    phase: playPhase,
    scale,
    slots: session.slots,
    pendingPower: session.pendingPower,
  })
  if (waterScale !== undefined) run.waterScale = waterScale
  return run
}

function fillPendingSlot(slots: [Slot, Slot], pending: Slot): { slots: [Slot, Slot]; pending: Slot } {
  if (!pending) return { slots: [slots[0], slots[1]], pending: null }
  const next: [Slot, Slot] = [slots[0], slots[1]]
  if (!next[0]) {
    next[0] = pending
    return { slots: next, pending: null }
  }
  if (!next[1]) {
    next[1] = pending
    return { slots: next, pending: null }
  }
  return { slots: next, pending }
}

export function refillPowerForNextBuild(
  session: EndlessSession,
  festival: FestivalProgress,
  rodCount: number,
  slots: readonly [Slot, Slot] = session.slots,
): Slot {
  if (slots[0] && slots[1]) return null
  const nextBuildStage = session.nextPlan.buildStageId
  const probe = endlessRun(1, festival, nextBuildStage, gear(rodCount, session.rodId), {
    wave: session.wave + 1,
    phase: 'build',
    scale: session.nextPlan.waveScale,
  })
  return nextStageSlotPower(probe, slots[0], slots[1], null)
}

export function canRecoverHeart(session: EndlessSession): boolean {
  return session.hearts > 0 && session.hearts < ENDLESS_MAX_HEARTS
}

export function canRefillSlot(session: EndlessSession, festival: FestivalProgress, rodCount: number): boolean {
  if (session.hearts <= 0) return false
  if (session.slots[0] && session.slots[1]) return false
  return refillPowerForNextBuild(session, festival, rodCount, session.slots) !== null
}

function applyScoreFlags(session: EndlessSession, nextScore: number): { beatPersonal: boolean; beatWeekly: boolean } {
  return {
    beatPersonal: session.beatPersonal || (session.baselinePersonalScore >= 0 ? nextScore > session.baselinePersonalScore : nextScore > 0),
    beatWeekly: session.beatWeekly || (session.baselineWeeklyScore >= 0 ? nextScore > session.baselineWeeklyScore : nextScore > 0),
  }
}

export function settleEndlessPhase(
  session: EndlessSession,
  finishedRun: FishingRun,
  festival: FestivalProgress,
  rodCount: number,
): { next: EndlessSession; pointsAdded: number; lostHeart: boolean } {
  if (session.stopReason || session.phase === 'rest') {
    return { next: session, pointsAdded: 0, lostHeart: false }
  }
  const won = pondStars(finishedRun) > 0
  let pointsAdded = 0
  let lostHeart = false
  let nextHearts = session.hearts
  let nextBosses = session.bossesDefeated
  if (won) {
    pointsAdded = session.phase === 'peak' ? ENDLESS_PEAK_POINTS : session.phase === 'ease' ? ENDLESS_EASE_POINTS : ENDLESS_BUILD_POINTS
    if (session.phase === 'peak') nextBosses++
  } else {
    lostHeart = true
    nextHearts = Math.max(0, nextHearts - 1)
  }
  const nextScore = session.score + pointsAdded
  const flags = applyScoreFlags(session, nextScore)
  const carriedSlots: [Slot, Slot] = [finishedRun.slots[0], finishedRun.slots[1]]
  const carriedPending: Slot = finishedRun.pendingPower

  if (nextHearts <= 0) {
    return {
      next: {
        ...session,
        score: nextScore,
        hearts: 0,
        bossesDefeated: nextBosses,
        slots: carriedSlots,
        pendingPower: carriedPending,
        stopReason: 'hearts',
        transitionMs: 0,
        ...flags,
      },
      pointsAdded,
      lostHeart,
    }
  }

  if (session.phase === 'build' || session.phase === 'peak') {
    const nextPhase: EndlessPlayPhase = session.phase === 'build' ? 'peak' : 'ease'
    return {
      next: {
        ...session,
        phase: nextPhase,
        score: nextScore,
        hearts: nextHearts,
        bossesDefeated: nextBosses,
        slots: carriedSlots,
        pendingPower: carriedPending,
        transitionMs: ENDLESS_TRANSITION_MS,
        ...flags,
      },
      pointsAdded,
      lostHeart,
    }
  }

  // Completed full 3-phase wave (Build -> Peak -> Ease) with hearts remaining -> Rest.
  // Load pending power into an empty slot before evaluating Rest choices.
  const flushed = fillPendingSlot(carriedSlots, carriedPending)
  const probeSession: EndlessSession = {
    ...session,
    phase: 'rest',
    score: nextScore,
    hearts: nextHearts,
    wavesCompleted: session.wavesCompleted + 1,
    bossesDefeated: nextBosses,
    slots: flushed.slots,
    pendingPower: flushed.pending,
    restChoiceMade: false,
    transitionMs: 0,
    ...flags,
  }
  const recoverOpen = canRecoverHeart(probeSession)
  const refillOpen = canRefillSlot(probeSession, festival, rodCount)
  const duration = !recoverOpen && !refillOpen ? ENDLESS_REST_FULL_MS : ENDLESS_REST_MS
  return {
    next: {
      ...probeSession,
      restDurationMs: duration,
      restLeftMs: duration,
    },
    pointsAdded,
    lostHeart,
  }
}

export function resolveEndlessRest(
  session: EndlessSession,
  choice: EndlessRestChoice,
  festival: FestivalProgress,
  rodCount: number,
): EndlessSession {
  if (session.phase !== 'rest' || session.restChoiceMade || session.hearts <= 0 || session.stopReason) {
    return session
  }
  let nextHearts = session.hearts
  const nextSlots: [Slot, Slot] = [session.slots[0], session.slots[1]]
  let nextPending = session.pendingPower

  const recoverAvailable = nextHearts < ENDLESS_MAX_HEARTS
  const refillPower = refillPowerForNextBuild(session, festival, rodCount, nextSlots)
  const refillAvailable = refillPower !== null && (!nextSlots[0] || !nextSlots[1])

  if (choice === 'recover') {
    if (!recoverAvailable) return session
    nextHearts = Math.min(ENDLESS_MAX_HEARTS, nextHearts + 1)
  } else if (choice === 'refill') {
    if (!refillAvailable || !refillPower) return session
    if (!nextSlots[0]) nextSlots[0] = refillPower
    else if (!nextSlots[1]) nextSlots[1] = refillPower
  } else {
    // Timeout priority: Recover +1 first, then Refill.
    if (recoverAvailable) {
      nextHearts = Math.min(ENDLESS_MAX_HEARTS, nextHearts + 1)
    } else if (refillAvailable && refillPower) {
      if (!nextSlots[0]) nextSlots[0] = refillPower
      else if (!nextSlots[1]) nextSlots[1] = refillPower
    }
  }

  // Ensure any queued pending power still fills an empty slot if one exists.
  const flushed = fillPendingSlot(nextSlots, nextPending)
  nextPending = flushed.pending

  const nextWave = session.wave + 1
  return {
    ...session,
    wave: nextWave,
    phase: 'build',
    hearts: nextHearts,
    slots: flushed.slots,
    pendingPower: nextPending,
    restChoiceMade: true,
    restLeftMs: 0,
    transitionMs: ENDLESS_TRANSITION_MS,
    plan: session.nextPlan,
    nextPlan: endlessWavePlan(session.weekCode, nextWave + 1),
  }
}

export function endEndlessRun(session: EndlessSession): EndlessSession {
  if (session.stopReason) return session
  return {
    ...session,
    stopReason: 'ended',
    transitionMs: 0,
    resumeDelayMs: 0,
  }
}

export function endlessStageLabel(stageId: number): string {
  return pondStages[stageId - 1]?.name ?? `Stage ${stageId}`
}

export function formatEndlessScoreCompact(score: number): string {
  if (score >= 1_000_000) return `${(score / 1_000_000).toFixed(1).replace(/\.0$/, '')}M`
  if (score >= 10_000) return `${(score / 1_000).toFixed(1).replace(/\.0$/, '')}k`
  return String(score)
}
