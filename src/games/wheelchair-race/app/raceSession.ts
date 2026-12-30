import type { PaceClass } from '../gameplay/raceRules'
import {
  grandPrixBestKey,
  parseBestTime,
  racePlacementPayout,
  raceRecorded,
  serializeBestTime,
  type GrandPrixBest,
} from '../track/grandPrix.ts'
import {
  GP_BESTS_KEY,
  GP_DAILY_KEY,
  GP_GHOST_KEY,
  GP_GHOSTS_KEY,
  GP_PARTS_KEY,
  GP_PREFS_KEY,
  GP_PROGRESS_KEY,
  bestTimeForConfig,
  checkDailyChallenge,
  compareSectorSplits,
  cupOverallPlace,
  dailyChallengeFor,
  ghostForConfig,
  parseBestTimeMap,
  parseChairParts,
  parseDailyState,
  parseGhostMap,
  parseGhostRun,
  parseRacePrefs,
  parseRaceProgress,
  recordCupRace,
  recordCupWin,
  serializeBestTimeMap,
  serializeChairParts,
  serializeDailyState,
  serializeGhostMap,
  serializeGhostRun,
  serializeRacePrefs,
  serializeRaceProgress,
  type BestTimeMap,
  type ChairPartsState,
  type CupStandings,
  type DailyChallengeState,
  type GhostRun,
  type GhostRunMap,
  type RaceMode,
  type RacePrefs,
  type RaceProgress,
  type SectorSplitComparison,
} from '../modes/raceModes.ts'

export const RACE_HINT_KEY = 'badminton-arcade.raceHint'

export type RaceRecordSummary = {
  prize: number
  coins: number
  best: GrandPrixBest | null
  newBest: boolean
  dailyReward?: number
  cupChampion?: string | null
  unlockedPace?: string | null
  splitComparisons?: SectorSplitComparison[] | null
}

export type RaceFinishPayload = {
  place: number
  seconds: number
  aborted?: boolean
  playerParticipated?: boolean
  coins?: number
  xuCount?: number
  pinkCarves?: number
  tricksLanded?: number
  bestLap?: number
  order?: readonly number[]
  ghostSamples?: readonly [number, number][] | null
  sectorSplits?: readonly number[] | null
}

export type RaceStorageReader = (key: string) => string | null
export type RaceStorageWriter = (key: string, value: string) => void

export function parseRaceHintSeen(raw: string | null): number {
  return Math.min(2, Math.max(0, Number.parseInt(raw ?? '0', 10) || 0))
}

export function nextRaceHintSeen(current: number): number {
  return Math.min(2, current + 1)
}

export function loadRacePrefs(read: RaceStorageReader): RacePrefs {
  return parseRacePrefs(read(GP_PREFS_KEY))
}

export function saveRacePrefs(write: RaceStorageWriter, next: RacePrefs) {
  write(GP_PREFS_KEY, serializeRacePrefs(next))
}

export function loadRaceProgress(read: RaceStorageReader): RaceProgress {
  return parseRaceProgress(read(GP_PROGRESS_KEY))
}

export function saveRaceProgress(write: RaceStorageWriter, next: RaceProgress) {
  write(GP_PROGRESS_KEY, serializeRaceProgress(next))
}

export function loadRaceGhost(read: RaceStorageReader): GhostRun | null {
  return parseGhostRun(read(GP_GHOST_KEY))
}

export function saveRaceGhost(write: RaceStorageWriter, next: GhostRun) {
  write(GP_GHOST_KEY, serializeGhostRun(next))
}

export function loadRaceGhosts(read: RaceStorageReader): GhostRunMap {
  const map = parseGhostMap(read(GP_GHOSTS_KEY))
  // Preserve legacy single-slot ghosts without misassigning entries lacking a configKey.
  const legacy = parseGhostRun(read(GP_GHOST_KEY))
  if (legacy?.configKey && !map[legacy.configKey]) {
    map[legacy.configKey] = legacy
  }
  return map
}

export function saveRaceGhosts(write: RaceStorageWriter, next: GhostRunMap): boolean {
  try {
    write(GP_GHOSTS_KEY, serializeGhostMap(next))
    return true
  } catch {
    return false
  }
}

export function loadRaceDailyState(read: RaceStorageReader, today: string): DailyChallengeState {
  return parseDailyState(read(GP_DAILY_KEY), today)
}

export function saveRaceDailyState(write: RaceStorageWriter, next: DailyChallengeState) {
  write(GP_DAILY_KEY, serializeDailyState(next))
}

export function loadRaceParts(read: RaceStorageReader): ChairPartsState {
  return parseChairParts(read(GP_PARTS_KEY))
}

export function saveRaceParts(write: RaceStorageWriter, next: ChairPartsState) {
  write(GP_PARTS_KEY, serializeChairParts(next))
}

export function loadRaceBestTime(read: RaceStorageReader): GrandPrixBest | null {
  return parseBestTime(read(grandPrixBestKey))
}

export function saveRaceBestTime(write: RaceStorageWriter, next: GrandPrixBest) {
  write(grandPrixBestKey, serializeBestTime(next))
}

export function loadRaceBestTimes(read: RaceStorageReader): BestTimeMap {
  return parseBestTimeMap(read(GP_BESTS_KEY))
}

export function saveRaceBestTimes(write: RaceStorageWriter, next: BestTimeMap): boolean {
  try {
    write(GP_BESTS_KEY, serializeBestTimeMap(next))
    return true
  } catch {
    return false
  }
}

export { bestTimeForConfig }

export type RaceSettlement = {
  recorded: boolean
  prize: number
  dailyReward: number
  nextDaily: DailyChallengeState | null
  nextGhost: GhostRun | null
  updatedCup: CupStandings | null
  nextProgress: RaceProgress | null
  cupChampionClass: PaceClass | null
  unlockedClass: PaceClass | null
  nextBest: GrandPrixBest | null
  newBest: boolean
  record: RaceRecordSummary | null
}

/**
 * Pure settlement step for a finished (non-aborted) race.
 * Keeps persistence writes and React/wallet side-effects in the caller while
 * guaranteeing the exact `gp-*` formats and reward rules stay inside the feature.
 */
/** Older results without the participation field retain their existing behaviour. */
export function raceRewardsEligible(mode: RaceMode, participated: boolean | undefined): boolean {
  return mode !== 'quick' || participated !== false
}

export function settleRaceOutcome(params: {
  result: RaceFinishPayload
  activeMode: RaceMode
  activeCup: CupStandings | null
  paceClass: PaceClass
  progress: RaceProgress
  ghost: GhostRun | null
  today: string
  currentDailyState: DailyChallengeState
  currentBest: GrandPrixBest | null
  configKey?: string
}): RaceSettlement {
  const { result, activeMode, activeCup, paceClass, progress, ghost, today, currentDailyState, currentBest, configKey } = params
  const eligible = raceRewardsEligible(activeMode, result.playerParticipated)
  const prize = eligible ? racePlacementPayout(result) : 0

  if (!eligible || !raceRecorded(result)) {
    return {
      recorded: false,
      prize,
      dailyReward: 0,
      nextDaily: null,
      nextGhost: null,
      updatedCup: null,
      nextProgress: null,
      cupChampionClass: null,
      unlockedClass: null,
      nextBest: null,
      newBest: false,
      record: null,
    }
  }

  let dailyReward = 0
  let nextDaily: DailyChallengeState | null = null
  const currentDaily = dailyChallengeFor(today)
  if (!currentDailyState.completed && checkDailyChallenge(currentDaily, {
    place: result.place,
    xuCount: result.xuCount ?? 0,
    pinkCarves: result.pinkCarves ?? 0,
    tricksLanded: result.tricksLanded ?? 0,
    paceClass,
  })) {
    dailyReward = currentDaily.rewardXu
    nextDaily = { day: today, completed: true }
  }

  const matchingGhost = configKey ? (ghost?.configKey === configKey ? ghost : null) : ghost
  const splitComparisons = compareSectorSplits(result.sectorSplits, matchingGhost, configKey ?? '')
  let nextGhost: GhostRun | null = null
  if (activeMode === 'timeTrial' && result.ghostSamples && result.ghostSamples.length > 0) {
    const shouldSaveGhost = !matchingGhost || result.seconds < matchingGhost.seconds
    if (shouldSaveGhost) {
      nextGhost = {
        seconds: result.seconds,
        samples: [...result.ghostSamples],
        ...(result.sectorSplits && result.sectorSplits.length > 0 ? { sectorSplits: [...result.sectorSplits] } : {}),
        ...(configKey ? { configKey } : {}),
      }
    }
  }

  let updatedCup: CupStandings | null = null
  let nextProgress: RaceProgress | null = null
  let cupChampionClass: PaceClass | null = null
  let unlockedClass: PaceClass | null = null
  if (activeMode === 'cup' && activeCup) {
    const order = result.order ? [...result.order] : [0, 1, 2, 3, 4, 5]
    updatedCup = recordCupRace(activeCup, order)
    if (updatedCup.raceIndex >= 3) {
      const overall = cupOverallPlace(updatedCup.scores, 0)
      if (overall === 1) {
        const win = recordCupWin(progress, paceClass)
        nextProgress = win.progress
        cupChampionClass = paceClass
        if (win.unlockedClass) unlockedClass = win.unlockedClass
      }
    }
  }

  const candLap = result.bestLap ?? result.seconds
  const nextBest: GrandPrixBest = currentBest
    ? { lap: Math.min(currentBest.lap, candLap), total: Math.min(currentBest.total, result.seconds) }
    : { lap: candLap, total: result.seconds }
  const newBest = !currentBest || nextBest.lap !== currentBest.lap || nextBest.total !== currentBest.total

  return {
    recorded: true,
    prize,
    dailyReward,
    nextDaily,
    nextGhost,
    updatedCup,
    nextProgress,
    cupChampionClass,
    unlockedClass,
    nextBest,
    newBest,
    record: {
      prize,
      coins: result.coins ?? 0,
      best: nextBest,
      newBest,
      dailyReward,
      cupChampion: null,
      unlockedPace: null,
      splitComparisons,
    },
  }
}
