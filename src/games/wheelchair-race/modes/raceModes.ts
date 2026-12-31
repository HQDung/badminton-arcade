// Pure Wheelchair Race modes, Festival Cup standings, pace-class unlocks,
// Time Trial local ghost, Daily Challenge, and Chair Parts Shop.
// No Babylon or DOM imports.
import { BASE_RACE_SPEED, PACE_CLASS_MULTIPLIERS, type PaceClass } from '../gameplay/raceRules.ts'
import { parseBestTime, serializeBestTime, trackLength, type GrandPrixBest } from '../track/grandPrix.ts'
import { trackPathFor, type RaceTrackId } from '../track/tracks.ts'

export type RaceMedal = 'gold' | 'silver' | 'bronze'

export function medalTargets(paceClass: PaceClass, trackId: RaceTrackId = 'city', laps = 1): { gold: number; silver: number; bronze: number } {
  const dist = trackLength(trackPathFor(trackId)) * Math.max(1, laps)
  const cruise = BASE_RACE_SPEED * PACE_CLASS_MULTIPLIERS[paceClass]
  const base = dist / cruise
  return {
    gold: Math.round(base * 0.84 * 10) / 10,
    silver: Math.round(base * 0.94 * 10) / 10,
    bronze: Math.round(base * 1.08 * 10) / 10,
  }
}

export function medalForTime(seconds: number, paceClass: PaceClass, trackId: RaceTrackId = 'city', laps = 1): RaceMedal | null {
  if (!Number.isFinite(seconds) || seconds <= 0) return null
  const targets = medalTargets(paceClass, trackId, laps)
  if (seconds <= targets.gold) return 'gold'
  if (seconds <= targets.silver) return 'silver'
  if (seconds <= targets.bronze) return 'bronze'
  return null
}

export type RaceMode = 'quick' | 'cup' | 'timeTrial'
export type CupRaceVariant = 'dawn' | 'lanternNight' | 'seaBreeze'

export type CupRaceConfig = {
  index: 0 | 1 | 2
  variant: CupRaceVariant
  trackId?: RaceTrackId
  laps: number
  nightLighting: boolean
  extraLanterns: boolean
}

export const FESTIVAL_CUP_RACES: readonly CupRaceConfig[] = [
  { index: 0, variant: 'dawn', trackId: 'city', laps: 1, nightLighting: false, extraLanterns: false },
  { index: 1, variant: 'lanternNight', trackId: 'skySerpent', laps: 1, nightLighting: true, extraLanterns: true },
  { index: 2, variant: 'seaBreeze', trackId: 'city', laps: 2, nightLighting: false, extraLanterns: false },
]

export const CUP_POINTS = [10, 8, 6, 4, 3, 2] as const

export function cupPointsForPlace(place: number): number {
  const idx = Math.max(1, Math.min(CUP_POINTS.length, Math.floor(place))) - 1
  return CUP_POINTS[idx]
}

export type CupStandings = {
  raceIndex: number
  scores: number[] // length 6, indexed by racer index 0..5
}

export function createCupStandings(racerCount = 6): CupStandings {
  return { raceIndex: 0, scores: Array.from({ length: racerCount }, () => 0) }
}

export function recordCupRace(standings: CupStandings, order: readonly number[]): CupStandings {
  const nextScores = [...standings.scores]
  order.forEach((racerIdx, pos) => {
    if (racerIdx >= 0 && racerIdx < nextScores.length) {
      nextScores[racerIdx] += cupPointsForPlace(pos + 1)
    }
  })
  return {
    raceIndex: standings.raceIndex + 1,
    scores: nextScores,
  }
}

export function cupOverallPlace(scores: readonly number[], playerIndex = 0): number {
  const playerScore = scores[playerIndex] ?? 0
  let place = 1
  for (let i = 0; i < scores.length; i++) {
    if (i !== playerIndex && scores[i] > playerScore) place++
  }
  return place
}

// --- Pace Class Unlocks & Preferences ------------------------------------
export const GP_PROGRESS_KEY = 'badminton-arcade.gp-progress'
export const GP_PREFS_KEY = 'badminton-arcade.gp-prefs'
export const GP_GHOST_KEY = 'badminton-arcade.gp-ghost'
export const GP_GHOSTS_KEY = 'badminton-arcade.gp-ghosts'
export const GP_BESTS_KEY = 'badminton-arcade.gp-bests'
export const GP_DAILY_KEY = 'badminton-arcade.gp-daily'
export const GP_PARTS_KEY = 'badminton-arcade.gp-parts'

export type RaceProgress = {
  unlocked: PaceClass[]
  cupWins: Record<PaceClass, number>
}

export function racePaceForStart(preferred: PaceClass, unlocked: readonly PaceClass[], respectUnlock: boolean): PaceClass {
  return respectUnlock && !unlocked.includes(preferred) ? 'brisk' : preferred
}

export function defaultRaceProgress(): RaceProgress {
  return {
    unlocked: ['stroll', 'brisk'],
    cupWins: { stroll: 0, brisk: 0, express: 0 },
  }
}

export function parseRaceProgress(raw: string | null | undefined): RaceProgress {
  if (!raw) return defaultRaceProgress()
  try {
    const data = JSON.parse(raw) as Partial<RaceProgress>
    if (!data || typeof data !== 'object') return defaultRaceProgress()
    const valid = new Set<PaceClass>(['stroll', 'brisk'])
    if (Array.isArray(data.unlocked)) {
      for (const item of data.unlocked) {
        if (item === 'stroll' || item === 'brisk' || item === 'express') valid.add(item)
      }
    }
    const wins = data.cupWins
    const cupWins: Record<PaceClass, number> = {
      stroll: typeof wins?.stroll === 'number' && Number.isFinite(wins.stroll) ? Math.max(0, Math.floor(wins.stroll)) : 0,
      brisk: typeof wins?.brisk === 'number' && Number.isFinite(wins.brisk) ? Math.max(0, Math.floor(wins.brisk)) : 0,
      express: typeof wins?.express === 'number' && Number.isFinite(wins.express) ? Math.max(0, Math.floor(wins.express)) : 0,
    }
    if (cupWins.brisk > 0) valid.add('express')
    return { unlocked: ['stroll', 'brisk', 'express'].filter((c): c is PaceClass => valid.has(c as PaceClass)), cupWins }
  } catch {
    return defaultRaceProgress()
  }
}

export function serializeRaceProgress(progress: RaceProgress): string {
  return JSON.stringify(progress)
}

export function isPaceUnlocked(progress: RaceProgress, pace: PaceClass): boolean {
  return progress.unlocked.includes(pace)
}

export function recordCupWin(progress: RaceProgress, pace: PaceClass): { progress: RaceProgress; unlockedClass: PaceClass | null } {
  const nextWins: Record<PaceClass, number> = { ...progress.cupWins, [pace]: progress.cupWins[pace] + 1 }
  const nextSet = new Set<PaceClass>(progress.unlocked)
  let unlockedClass: PaceClass | null = null
  if (pace === 'stroll' && !nextSet.has('brisk')) {
    nextSet.add('brisk')
    unlockedClass = 'brisk'
  } else if (pace === 'brisk' && !nextSet.has('express')) {
    nextSet.add('express')
    unlockedClass = 'express'
  }
  return {
    progress: {
      unlocked: (['stroll', 'brisk', 'express'] as const).filter((c) => nextSet.has(c)),
      cupWins: nextWins,
    },
    unlockedClass,
  }
}

export type RacePrefs = {
  paceClass: PaceClass
  trackId?: RaceTrackId
  classicEdge: boolean
  steadyHands: boolean
  showGhost: boolean
}

export function defaultRacePrefs(): RacePrefs {
  return { paceClass: 'brisk', classicEdge: false, steadyHands: false, showGhost: true }
}

export function parseRacePrefs(raw: string | null | undefined): RacePrefs {
  if (!raw) return defaultRacePrefs()
  try {
    const data = JSON.parse(raw) as Partial<RacePrefs>
    if (!data || typeof data !== 'object') return defaultRacePrefs()
    const paceClass: PaceClass =
      data.paceClass === 'stroll' || data.paceClass === 'brisk' || data.paceClass === 'express'
        ? data.paceClass
        : 'brisk'
    const prefs: RacePrefs = {
      paceClass,
      classicEdge: data.classicEdge === true,
      steadyHands: data.steadyHands === true,
      showGhost: data.showGhost !== false,
    }
    if (data.trackId === 'skySerpent') prefs.trackId = 'skySerpent'
    return prefs
  } catch {
    return defaultRacePrefs()
  }
}

export function serializeRacePrefs(prefs: RacePrefs): string {
  return JSON.stringify(prefs)
}

// --- Time Trial Local Ghost & Sector Split Comparison --------------------
export const GHOST_INTERVAL_SEC = 0.1
export const SECTOR_SPLIT_COUNT = 3

export type GhostRun = {
  seconds: number
  samples: [number, number][] // [s, lat] sampled every 0.1 s
  sectorSplits?: number[] // cumulative seconds at 1/3, 2/3, 3/3 of race distance
  configKey?: string // canonical config signature so incompatible records never compare
}

export type GhostRunMap = Record<string, GhostRun>

export function ghostForConfig(map: GhostRunMap | null | undefined, configKey: string): GhostRun | null {
  if (!map || !configKey) return null
  const entry = map[configKey]
  return entry && entry.configKey === configKey ? entry : null
}

export function parseGhostMap(raw: string | null | undefined): GhostRunMap {
  if (!raw) return {}
  try {
    const parsed = JSON.parse(raw) as unknown
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {}
    const out: GhostRunMap = {}
    for (const [key, value] of Object.entries(parsed as Record<string, unknown>)) {
      if (!key) continue
      const run = parseGhostRun(JSON.stringify(value))
      if (run && run.configKey === key) out[key] = run
    }
    return out
  } catch {
    return {}
  }
}

export function serializeGhostMap(map: GhostRunMap): string {
  const out: Record<string, unknown> = {}
  for (const [key, run] of Object.entries(map)) {
    if (!key || !run || run.configKey !== key) continue
    out[key] = JSON.parse(serializeGhostRun(run))
  }
  return JSON.stringify(out)
}

export type BestTimeMap = Record<string, GrandPrixBest>

export function bestTimeForConfig(map: BestTimeMap | null | undefined, configKey: string): GrandPrixBest | null {
  if (!map || !configKey) return null
  return map[configKey] ?? null
}

export function parseBestTimeMap(raw: string | null | undefined): BestTimeMap {
  if (!raw) return {}
  try {
    const parsed = JSON.parse(raw) as unknown
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {}
    const out: BestTimeMap = {}
    for (const [key, value] of Object.entries(parsed as Record<string, unknown>)) {
      if (!key) continue
      const best = parseBestTime(JSON.stringify(value))
      if (best) out[key] = best
    }
    return out
  } catch {
    return {}
  }
}

export function serializeBestTimeMap(map: BestTimeMap): string {
  const out: Record<string, unknown> = {}
  for (const [key, best] of Object.entries(map)) {
    if (!key || !best || !Number.isFinite(best.lap) || !Number.isFinite(best.total) || best.lap <= 0 || best.total <= 0) continue
    out[key] = JSON.parse(serializeBestTime(best))
  }
  return JSON.stringify(out)
}

export type SectorSplitComparison = {
  sector: number
  seconds: number
  deltaSec: number | null
}

export function raceConfigKey(cfg: {
  mode: RaceMode
  variant: CupRaceVariant
  trackId?: RaceTrackId
  laps: number
  paceClass: PaceClass
  classicEdge: boolean
  steadyHands: boolean
}): string {
  const base = `${cfg.mode}:${cfg.variant}:${cfg.laps}:${cfg.paceClass}:${cfg.classicEdge ? 1 : 0}:${cfg.steadyHands ? 1 : 0}`
  return cfg.trackId && cfg.trackId !== 'city' ? `${base}:${cfg.trackId}` : base
}

export function compareSectorSplits(
  currentSplits: readonly number[] | null | undefined,
  ghost: GhostRun | null | undefined,
  expectedConfigKey: string,
): SectorSplitComparison[] | null {
  if (!currentSplits || currentSplits.length === 0) return null
  const compatible = Boolean(
    expectedConfigKey &&
    ghost &&
    ghost.configKey === expectedConfigKey &&
    Array.isArray(ghost.sectorSplits) &&
    ghost.sectorSplits.length === currentSplits.length,
  )
  return currentSplits.map((sec, i) => ({
    sector: i + 1,
    seconds: Math.round(sec * 10) / 10,
    deltaSec: compatible ? Math.round((sec - ghost!.sectorSplits![i]) * 10) / 10 : null,
  }))
}

export function parseGhostRun(raw: string | null | undefined): GhostRun | null {
  if (!raw) return null
  try {
    const data = JSON.parse(raw) as Partial<GhostRun>
    if (!data || typeof data !== 'object') return null
    if (typeof data.seconds !== 'number' || !Number.isFinite(data.seconds) || data.seconds <= 0) return null
    if (!Array.isArray(data.samples) || data.samples.length === 0) return null
    const samples: [number, number][] = []
    for (const entry of data.samples) {
      if (!Array.isArray(entry) || entry.length < 2) return null
      const s = Number(entry[0])
      const lat = Number(entry[1])
      if (!Number.isFinite(s) || !Number.isFinite(lat)) return null
      samples.push([s, lat])
    }
    const result: GhostRun = { seconds: data.seconds, samples }
    if (Array.isArray(data.sectorSplits) && data.sectorSplits.length > 0 &&
      data.sectorSplits.every((v) => typeof v === 'number' && Number.isFinite(v) && v > 0)) {
      result.sectorSplits = data.sectorSplits.map((v) => Math.round(v * 10) / 10)
    }
    if (typeof data.configKey === 'string' && data.configKey.length > 0) {
      result.configKey = data.configKey
    }
    return result
  } catch {
    return null
  }
}

export function serializeGhostRun(run: GhostRun): string {
  const payload: GhostRun = {
    seconds: Math.round(run.seconds * 10) / 10,
    samples: run.samples.map(([s, lat]) => [Math.round(s * 100) / 100, Math.round(lat * 1000) / 1000]),
  }
  if (run.sectorSplits && run.sectorSplits.length > 0) {
    payload.sectorSplits = run.sectorSplits.map((v) => Math.round(v * 10) / 10)
  }
  if (run.configKey) {
    payload.configKey = run.configKey
  }
  return JSON.stringify(payload)
}

export function sampleGhostAt(run: GhostRun | null, elapsedSec: number): { s: number; lat: number } | null {
  if (!run || run.samples.length === 0) return null
  const clamped = Math.max(0, elapsedSec)
  const exactIdx = clamped / GHOST_INTERVAL_SEC
  const i0 = Math.min(run.samples.length - 1, Math.floor(exactIdx))
  const i1 = Math.min(run.samples.length - 1, i0 + 1)
  const frac = Math.max(0, Math.min(1, exactIdx - i0))
  const [s0, l0] = run.samples[i0]
  const [s1, l1] = run.samples[i1]
  return {
    s: s0 + (s1 - s0) * frac,
    lat: l0 + (l1 - l0) * frac,
  }
}

// --- Daily Challenge -----------------------------------------------------
export type DailyChallengeId = 'finish10Xu' | 'pinkCarves3' | 'podiumBrisk' | 'trickClean'

export type DailyChallenge = {
  day: string
  id: DailyChallengeId
  rewardXu: number
}

export type DailyChallengeState = {
  day: string
  completed: boolean
}

const DAILY_POOL: readonly { id: DailyChallengeId; rewardXu: number }[] = [
  { id: 'finish10Xu', rewardXu: 25 },
  { id: 'pinkCarves3', rewardXu: 25 },
  { id: 'podiumBrisk', rewardXu: 20 },
  { id: 'trickClean', rewardXu: 20 },
]

export function dailyChallengeFor(day: string): DailyChallenge {
  let hash = 2166136261
  for (let i = 0; i < day.length; i++) {
    hash ^= day.charCodeAt(i)
    hash = Math.imul(hash, 16777619)
  }
  const pick = DAILY_POOL[Math.abs(hash) % DAILY_POOL.length]
  return { day, id: pick.id, rewardXu: pick.rewardXu }
}

export function parseDailyState(raw: string | null | undefined, today: string): DailyChallengeState {
  if (!raw) return { day: today, completed: false }
  try {
    const data = JSON.parse(raw) as Partial<DailyChallengeState>
    if (!data || typeof data !== 'object' || data.day !== today) return { day: today, completed: false }
    return { day: today, completed: data.completed === true }
  } catch {
    return { day: today, completed: false }
  }
}

export function serializeDailyState(state: DailyChallengeState): string {
  return JSON.stringify(state)
}

export type RaceTelemetry = {
  place: number
  xuCount: number
  pinkCarves: number
  tricksLanded: number
  paceClass: PaceClass
  aborted?: boolean
}

export function checkDailyChallenge(challenge: DailyChallenge, telemetry: RaceTelemetry): boolean {
  if (telemetry.aborted) return false
  switch (challenge.id) {
    case 'finish10Xu':
      return telemetry.xuCount >= 10
    case 'pinkCarves3':
      return telemetry.pinkCarves >= 3
    case 'podiumBrisk':
      return telemetry.place <= 3 && (telemetry.paceClass === 'brisk' || telemetry.paceClass === 'express')
    case 'trickClean':
      return telemetry.tricksLanded >= 3
  }
}

// --- Chair Parts Shop ----------------------------------------------------
export type ChairPartId = 'rimGold' | 'cushionLotus' | 'flagBinhMinh' | 'bellBrass'

export type ChairPart = {
  id: ChairPartId
  price: number
}

export const CHAIR_PARTS: readonly ChairPart[] = [
  { id: 'bellBrass', price: 15 },
  { id: 'cushionLotus', price: 20 },
  { id: 'rimGold', price: 25 },
  { id: 'flagBinhMinh', price: 30 },
]

export type ChairPartsState = {
  owned: ChairPartId[]
  equipped: ChairPartId[]
}

export function defaultChairParts(): ChairPartsState {
  return { owned: [], equipped: [] }
}

const VALID_PART_IDS = new Set<string>(CHAIR_PARTS.map((p) => p.id))

export function parseChairParts(raw: string | null | undefined): ChairPartsState {
  if (!raw) return defaultChairParts()
  try {
    const data = JSON.parse(raw) as Partial<ChairPartsState>
    if (!data || typeof data !== 'object') return defaultChairParts()
    const owned = Array.isArray(data.owned)
      ? Array.from(new Set(data.owned.filter((id): id is ChairPartId => typeof id === 'string' && VALID_PART_IDS.has(id))))
      : []
    const ownedSet = new Set(owned)
    const equipped = Array.isArray(data.equipped)
      ? Array.from(new Set(data.equipped.filter((id): id is ChairPartId => typeof id === 'string' && ownedSet.has(id))))
      : []
    return { owned, equipped }
  } catch {
    return defaultChairParts()
  }
}

export function serializeChairParts(state: ChairPartsState): string {
  return JSON.stringify(state)
}

export function toggleChairPart(state: ChairPartsState, id: ChairPartId): ChairPartsState {
  if (!state.owned.includes(id)) return state
  const equipped = state.equipped.includes(id)
    ? state.equipped.filter((item) => item !== id)
    : [...state.equipped, id]
  return { ...state, equipped }
}

export function buyChairPart(state: ChairPartsState, id: ChairPartId): ChairPartsState {
  if (state.owned.includes(id)) return toggleChairPart(state, id)
  return {
    owned: [...state.owned, id],
    equipped: [...state.equipped, id],
  }
}

// Extra desktop keyboard codes forwarded during an active wheelchair race
// (in addition to WASD / Arrow movement keys).
const RACE_EXTRA_KEYS: ReadonlySet<string> = new Set([
  'Space',
  'KeyE',
  'ShiftLeft',
  'ShiftRight',
  'KeyB',
  'KeyR',
])

export function isRaceExtraKey(code: string): boolean {
  return RACE_EXTRA_KEYS.has(code)
}
