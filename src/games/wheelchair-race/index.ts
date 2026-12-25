/**
 * Narrow public surface for the Wheelchair Race feature.
 *
 * Keep this barrel free of eager Babylon/Neon scene imports so callers that
 * only need track math, mode helpers, or lazy UI loaders never pull the 3D
 * race renderer into the initial bundle (or into other games like Sunset Catch).
 */
export {
  ARENA,
  BEACH_RAMP,
  BEACH_RAMP_EMERGE_X,
  SEABED_RECT,
  SEABED_TOP,
  SEA_Y,
  arenaDistanceAt,
  arenaSurfaceAt,
  beachRampY,
  formatRaceClock,
  grandPrixBestKey,
  grandPrixPath,
  parseBestTime,
  pointAt,
  racePlacementPayout,
  raceRecorded,
  raceStickControls,
  serializeBestTime,
  startBeaconOffset,
  trackLength,
  type GrandPrixBest,
  type TrackTerrain,
} from './track/grandPrix'

export {
  FESTIVAL_CUP_RACES,
  GP_DAILY_KEY,
  GP_GHOST_KEY,
  GP_PARTS_KEY,
  GP_PREFS_KEY,
  GP_PROGRESS_KEY,
  buyChairPart,
  checkDailyChallenge,
  createCupStandings,
  cupOverallPlace,
  dailyChallengeFor,
  isRaceExtraKey,
  parseChairParts,
  parseDailyState,
  parseGhostRun,
  parseRacePrefs,
  parseRaceProgress,
  recordCupRace,
  recordCupWin,
  serializeChairParts,
  serializeDailyState,
  serializeGhostRun,
  serializeRacePrefs,
  serializeRaceProgress,
  toggleChairPart,
  type ChairPartId,
  type CupRaceVariant,
  type CupStandings,
  type RaceMode,
  type RacePrefs,
} from './modes/raceModes'

export {
  neonModeFromQuery,
  trialCupIndexFromQuery,
} from './track/raceNeonTrack'

export { RACER_PROFILES } from './gameplay/raceRules'

export {
  RACE_HINT_KEY,
  loadRaceBestTime,
  loadRaceDailyState,
  loadRaceGhost,
  loadRaceParts,
  loadRacePrefs,
  loadRaceProgress,
  nextRaceHintSeen,
  parseRaceHintSeen,
  saveRaceBestTime,
  saveRaceDailyState,
  saveRaceGhost,
  saveRaceParts,
  saveRacePrefs,
  saveRaceProgress,
  settleRaceOutcome,
  type RaceFinishPayload,
  type RaceRecordSummary,
  type RaceSettlement,
} from './app/raceSession'

export type { RaceHudState } from './ui/RaceHud'

export const loadRaceHud = () => import('./ui/RaceHud').then((module) => ({ default: module.RaceHud }))
export const loadRaceEntrySheet = () => import('./ui/RaceEntrySheet').then((module) => ({ default: module.RaceEntrySheet }))
export const loadNeonConcept = () => import('./rendering/neon/NeonConcept')
