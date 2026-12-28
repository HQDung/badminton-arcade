import type { Gear } from './fishingRods'
import { fishPersonality } from './fishPersonality'
import { awardComboPower, powerAvailable, takePower, swimTime, type Power, type Slot } from './fishingPowers.hot'
import { needsRecast, preparePull, requiredPull, tickLine } from '../modes/voyage/voyageBoss.hot'
import { active, bellStageX, bossSwimX, toolDuration, current, hasLuredFish, isBellStage, isFlagStage, isFloatStage, isKeyOrbStage, isKnotStage, isLensStage, isPinActive, isPinStage, isSinkerStage, missionSide, openTarget, pinFishLayerY, recordCatch, swimX, swimY, useTool, type Voyage } from '../modes/voyage/voyage.hot'
import type { Tool } from '../modes/voyage/voyage'
import { pondCount, pondStages, pondStars, tugGoal, pullCount } from '../modes/pond/pond.hot'
export const fishingWidth = 640
export const fishingHeight = 520
export const fishingGoal = 500
export const fishingTime = 45_000
export const waterline = 136
export const rodX = 320
export const rodY = 97
export const stepMs = 10
const castSpeed = 0.42
const lessonHoldMs = 1600
export const stumbleMs = 1800
export const impactMs = stumbleMs + 450
export const splashMs = impactMs + 1550
export const stealMs = 1500
export const rescueMs = 2500
export const dodgeMs = 1800
export const aimHoldMs = 1000

export function rescuePercent(run: FishingRun) {
  if (!run.stage || run.phase !== 'rescue' || run.tugs === tugGoal(run)) return 0
  return Math.min(100, Math.max(0, Math.ceil(100 * (stealMs + rescueMs - (run.motion - run.feedbackAt)) / rescueMs)))
}
export const retreatMs = 950
export const biteMs = 1000
export const landingMs = 650
export const celebrationMs = 1200

export const catchTypes = {
  minnow: { label: 'Striped fish', points: 50, radius: 26, pull: 0.50, rest: 7000 },
  puffer: { label: 'Pufferfish', points: 120, radius: 20, pull: 0.23, rest: 12_000 },
  gold: { label: 'Golden fish', points: 250, radius: 17, pull: 0.28, rest: 19_000 },
  grouper: { label: 'Giant grouper', points: 250, radius: 32, pull: 0, rest: 18_000 },
  balloon: { label: 'Balloon puffer', points: 250, radius: 34, pull: 0, rest: 18_000 },
  tuna: { label: 'Sunset tuna', points: 250, radius: 32, pull: 0, rest: 18_000 },
  shark: { label: 'Disco shark', points: 400, radius: 38, pull: 0, rest: 24_000 },
  whale: { label: 'Whale photo', points: 0, radius: 41, pull: 0, rest: 60_000 },
  can: { label: 'Rusty can', points: 0, radius: 16, pull: 0.32, rest: 4500 },
  tire: { label: 'Old tire', points: 0, radius: 21, pull: 0.15, rest: 6000 },
  bomb: { label: 'Bomb', points: 0, radius: 20, pull: 0, rest: 5500 },
  shield: { label: 'Shield', points: 0, radius: 19, pull: 0, rest: 14000 },
  boot: { label: 'Old boot', points: 0, radius: 18, pull: 0.16, rest: 4500 },
}

export type CatchKind = keyof typeof catchTypes
export type Giant = 'grouper' | 'balloon' | 'tuna' | 'whale' | 'shark'
export const orders = ['minnow', 'puffer', 'gold', 'giant', 'combo'] as const
export const orderBonus = 100
export const starGoals = [fishingGoal, 800, 1200] as const

export function fishingStars(score: number) {
  return score >= starGoals[2] ? 3 : score >= starGoals[1] ? 2 : score >= fishingGoal ? 1 : 0
}

export function orderTarget(order: FishingRun['order']) {
  return order === 'giant' ? 1 : order === 'gold' ? 2 : 3
}

export function orderProgress(run: FishingRun) {
  if (run.order === 'combo') return run.bestCombo
  if (run.order === 'giant') return run.count.grouper + run.count.balloon + run.count.tuna + run.count.shark + run.count.whale
  return run.count[run.order]
}

export function fishingMultiplier(combo: number) {
  return combo >= 3 ? 2 : combo === 2 ? 1.5 : 1
}

export function frenzySeconds(run: FishingRun) {
  return Math.max(0, Math.ceil((run.frenzyUntil - run.elapsed) / 1000))
}
export const giantBits = { grouper: 1, balloon: 2, tuna: 4, whale: 8, shark: 16 }
export type FestivalProgress = { motor: boolean; album: number }
export const isGiant = (kind: string | null): kind is Giant =>
  kind === 'grouper' || kind === 'balloon' || kind === 'tuna' || kind === 'whale' || kind === 'shark'
export const fishingEvents = ['rush', 'current', 'chest', 'gold', 'clock', 'shark', 'crab'] as const
export type FishingEvent = typeof fishingEvents[number]
export type Rod = 'bamboo' | 'motor' | 'precision'
export type Spot = 'sea' | 'pond' | 'river' | 'night'
export const weathers = ['clear', 'breeze', 'rain', 'mist'] as const
export type Weather = typeof weathers[number]
export type Fish = { power?: Power; appearsAt?: number; radius?: number; species?: string; lane?: number; tool?: Tool; luredUntil?: number; rare?: boolean; unlock?: number; visitor?: boolean; cm?: number; kind: CatchKind; x: number; y: number; center?: number; span: number; speed: number; offset: number; direction: number; readyAt: number; scatterAt?: number; scatterSide?: number }
type FestivalReturn = 'cheer' | 'splash'

export type FishingRun = {
  endless?: boolean
  endlessScale?: number
  endlessPhase?: 'build' | 'peak' | 'ease'
  endlessWave?: number
  lockedGraceMs?: number
  gear?: Gear
  slots: [Slot, Slot]
  pendingPower: Slot
  powerEarnAt?: number
  clawGuard: boolean
  assistActive: boolean
  assistCommitted: boolean
  assistBonusMs: number
  tideBonusMs: number
  tideApplied?: boolean
  armorHits: number
  bombHits: number
  streakBreaks: number
  hadOverheat: boolean
  pickup?: Power
  iceUntil: number
  turboUntil: number
  pauseUntil: number
  magnetCasts: number
  castMotion: number
  voyage?: Voyage
  stage: number
  bossLanded: boolean
  lostGrip: boolean
  perfects: number
  perfect: boolean
  rareCaught: boolean
  magnet: boolean
  reelSpeed: number
  dockReaction: FestivalReturn | null
  phase: 'aim' | 'cast' | 'reel' | 'fight' | 'land' | 'celebrate' | 'splash' | 'rescue' | 'done'
  started: boolean
  elapsed: number
  motion: number
  carry: number
  angle: number
  aimPhase: number
  waterScale: number
  distance: number
  biteStopMs?: number
  biteEffectMs?: number
  biteFlash?: boolean
  hookedAt?: number
  castElapsed: number
  hookX: number
  hookY: number
  seed: number
  limit: number
  spot: Spot
  weather: Weather
  rod: Rod
  events: readonly [FishingEvent, FishingEvent]
  eventIndex: number
  event: FishingEvent | null
  eventEnd: number
  puffed: boolean
  lastSize: number
  shield: boolean
  safeUntil: number
  squidIn: number
  inkLeft: number
  inkSide: number
  blastAt: number
  blastX: number
  blastY: number
  blockedAt: number
  lateSchool: boolean
  fish: Fish[]
  runaway: Fish | null
  caught: Fish | null
  count: Record<CatchKind, number>
  score: number
  festival: FestivalProgress
  orderAt: number
  order: typeof orders[number]
  frenzyUntil: number
  awarded: number
  bestCombo: number
  combo: number
  lastCatch: CatchKind | null
  missSide: number
  missGap: number
  missHookX?: number
  missHookY?: number
  guided: boolean
  pullWeight?: number
  releasedAt?: number
  settleAt?: number
  settleMs?: number
  settleX?: number
  settleY?: number
  armorAt?: number
  armorX?: number
  armorY?: number
  armorBreakAt?: number
  armorBreakX?: number
  armorBreakY?: number
  gullUTurnUsed?: boolean
  gullUTurnAt?: number
  gullUTurnX?: number
  gullUTurnY?: number
  gullScooped?: boolean
  beatSlip?: number
  clawLostAt?: number
  lastOutcome?: 'perfect' | 'good' | 'short' | 'late' | 'claw' | 'clawZero' | 'slip' | 'armor' | 'early' | 'lateTap' | 'decoy' | 'rehookTimeout' | 'rehook' | null
  lastOutcomeAt?: number
  held: boolean
  fightAt: number
  landAt: number
  beatAt: number
  pulled: number
  beatPull: number
  releaseGrade: 'perfect' | 'good' | 'short' | null
  lessonWait: number
  slack: number
  beats: number
  cleanBeats: number
  slips: number
  strained: boolean
  anchor: boolean
  tugs: number
  tugAt: number
  practice: boolean
  practiceMisses?: number
  koiPractice?: boolean
  koiPracticeUsed?: boolean
  koiPracticeHold?: number
  recalled: boolean
  holdAt?: number
  holdAngle?: number
  missReason: 'early' | 'late' | 'wide' | 'recalled' | null
  missTargetDir: number
  lastCatchCredited: boolean
  rescueHoldMs: number
  castAt: number
  waterHitAt: number
  statMisses: number
  statEarly: number
  statLate: number
  statRecalls: number
  statHazards: number
  statWrongTarget: number
  statBossShort: number
  statBossLate: number
  statBossRehook: number
  feedback: CatchKind | 'practice' | 'power' | 'decoy' | 'sting' | 'tool' | 'chest' | 'clock' | 'crab' | 'pearl' | 'miss' | 'splash' | 'escaped' | 'octopus' | 'lid' | 'armor' | null
  feedbackAt: number
}

export function stealingRod(run: FishingRun) {
  return run.phase === 'rescue' && run.feedback !== 'crab' && run.motion - run.feedbackAt < stealMs
}

export function tugRod(run: FishingRun) {
  if (run.phase !== 'rescue' || stealingRod(run) || run.tugs >= tugGoal(run)) return false
  run.tugs++
  run.tugAt = run.motion
  return true
}

export const struggleMs = 2100
export const escapeMs = 1200
export const returnMs = 1000
export const diveMs = struggleMs + escapeMs + returnMs
const tapMs = 5000

function startFight(run: FishingRun, hooked: Fish) {
  const voyage = run.voyage
  run.combo = 0
  run.phase = 'fight'
  for (const neighbor of run.fish) {
    if (neighbor !== hooked && Math.abs(neighbor.y - hooked.y) < 95 && catchTypes[neighbor.kind].points > 0) {
      scatterFish(neighbor, hooked.x, run.motion)
    }
  }
  run.releaseGrade = null
  run.lessonWait = 0
  run.beatSlip = 0
  run.lockedGraceMs = 0
  run.releasedAt = undefined
  run.settleAt = undefined
  run.fightAt = run.motion
  run.beatAt = run.motion + (run.guided ? 2300 : biteMs)
  if (!voyage?.rehookUntil && !voyage?.resumePull) run.pulled = run.slips = run.beats = run.cleanBeats = 0
  run.beatPull = run.slack = 0
  if (voyage) {
    voyage.rehookUntil = voyage.heat = 0
    voyage.resumePull = false
    voyage.shortPull = false
    voyage.mistake = undefined
    voyage.decoyHitAt = 0
    if (run.stage === 92 || run.stage === 48 || run.stage === 68) voyage.side = 0
    preparePull(run)
  }
  run.strained = false
}

export function phase5aBossAnchorX(stage: number) {
  switch (stage) {
    case 104: return 9.22165
    case 108: return 10.64
    case 112: return 7.41
    case 116: return 11.4
    case 120: return 2.47
    default: return 0
  }
}

export function phase5aBossAnchorY(stage: number) {
  switch (stage) {
    case 104: return 0.798
    case 108: return 2.85
    case 112: return -2.375
    case 116: return 0.665
    case 120: return -2.375
    default: return 0
  }
}

export function bossWeakpointKind(run: FishingRun, fish: Fish): 'mouth' | 'crown' | null {
  if (fish.kind !== 'grouper') return null
  if (run.stage === 8 || run.stage === 24 || run.stage === 40 || run.stage === 84) return 'mouth'
  if (run.stage === 116 && run.cleanBeats < 2) return 'mouth'
  if ((run.stage === 68 || run.stage === 80 || run.stage === 100 || run.stage === 120) && run.cleanBeats < 2) return 'crown'
  return null
}

export function weakpointX(run: FishingRun, fish: Fish, x = fish.x, direction = fish.direction) {
  const kind = bossWeakpointKind(run, fish)
  if (run.stage === 116 && kind) return x + direction * 38
  if (run.stage === 120 && kind) return x + direction * 10
  if (kind === 'mouth') return x + direction * 34
  if (kind === 'crown') return x + direction * 32
  return x
}

export function weakpointY(run: FishingRun, fish: Fish, y = fish.y) {
  const kind = bossWeakpointKind(run, fish)
  if (run.stage === 116 && kind) return y + 2 / run.waterScale
  if (run.stage === 120 && kind) return y - 9 / run.waterScale
  if (kind === 'mouth') return y + 4 / run.waterScale
  if (kind === 'crown') return y - 2 / run.waterScale
  return y
}

export function armorBodyX(run: FishingRun, fish: Fish, x = fish.x, direction = fish.direction) {
  const kind = bossWeakpointKind(run, fish)
  if (run.stage === 116 && kind) return x - direction * 22
  if (run.stage === 120 && kind) return x - direction * 26
  if (kind === 'mouth') return x - direction * 24
  if (kind === 'crown') return x - direction * 24
  return x
}

export function armorBodyRadius(run: FishingRun, fish: Fish) {
  const kind = bossWeakpointKind(run, fish)
  if (kind === 'mouth') return 30
  if (kind === 'crown') return 30
  return 0
}

export function armorPenaltyMs(run: FishingRun) {
  return run.stage >= 12 && run.stage !== 100 && run.stage !== 120 ? (run.assistActive ? 500 : 1500) : 0
}

export function hasRehookDecoy(run: FishingRun) {
  return run.stage === 48 || run.stage === 68 || run.stage === 112 || run.stage === 120
}

export function rehookDecoyPenalty(run: FishingRun) {
  return run.stage >= 60
}

export function twinDecoyX(_run: FishingRun, fish: Fish) {
  return fishingWidth - fish.x
}

export function hasRehookTimingRing(run: FishingRun) {
  return run.stage === 48 || run.stage === 68 || run.stage === 76 || run.stage === 92 || run.stage === 100 ||
    run.stage === 112 || run.stage === 116 || run.stage === 120
}

export function rehookDuration(run: FishingRun) {
  if (hasRehookTimingRing(run)) return 2600
  return run.stage === 20 || run.stage === 56 ? 2800 : tapMs
}

export function rehookZone(run: FishingRun): 'none' | 'dive' | 'early' | 'valid' | 'late' {
  const v = run.voyage
  if (!v?.rehookUntil) return 'none'
  if (run.motion < v.landingAt!) return 'dive'
  if (!hasRehookTimingRing(run)) return 'valid'
  const age = run.motion - v.landingAt!
  const earlyEnd = run.stage === 48 ? 450 : 350
  const validEnd = run.stage === 48 ? 1950 : 2050
  if (age < earlyEnd) return 'early'
  if (age < validEnd) return 'valid'
  return 'late'
}

export function rehookRingScale(run: FishingRun) {
  const v = run.voyage
  if (!v?.rehookUntil || run.motion < v.landingAt!) return 1.48
  const age = run.motion - v.landingAt!
  const total = Math.max(1, v.rehookUntil - v.landingAt!)
  const earlyEnd = run.stage === 48 ? 450 : 350
  const validEnd = run.stage === 48 ? 1950 : 2050
  if (age < earlyEnd) return 1.48 - 0.26 * (age / earlyEnd)
  if (age < validEnd) return 1.22 - 0.44 * ((age - earlyEnd) / (validEnd - earlyEnd))
  return Math.max(0.48, 0.78 - 0.3 * ((age - validEnd) / Math.max(1, total - validEnd)))
}

export function tapRadius(run: FishingRun, unit: number) {
  if (hasRehookTimingRing(run)) return 40 * unit
  const boss = run.fish[0]
  return Math.max(44 * unit, 64) * hookRadius(run, boss, run.elapsed) / 36
}

// Offsets are measured from the boss in projected canvas coordinates.
// Keyboard and switch controls activate the target at the selected coordinates.
export function tapBoss(run: FishingRun, dx: number, dy: number, unit: number) {
  const v = run.voyage
  if (run.phase !== 'aim' || !v?.rehookUntil || run.motion < v.landingAt! || run.motion >= v.rehookUntil) return false
  const boss = run.fish[0]
  const r = tapRadius(run, unit)
  const dReal = Math.hypot(dx, dy)
  if (hasRehookDecoy(run)) {
    const decoyOffset = twinDecoyX(run, boss) - boss.x
    const dDecoy = Math.hypot(dx - decoyOffset, dy)
    if (dDecoy <= r && dDecoy < dReal) {
      v.decoyX = twinDecoyX(run, boss)
      v.decoyHitAt = run.motion
      run.feedback = 'decoy'
      run.feedbackAt = run.motion
      run.lastOutcome = 'decoy'
      run.lastOutcomeAt = run.motion
      if (rehookDecoyPenalty(run)) {
        v.errors++
        run.limit = Math.max(run.elapsed, run.limit - 1500)
      }
      return false
    }
  }
  if (dReal > r) return false
  const zone = rehookZone(run)
  if (zone === 'early') {
    run.lastOutcome = 'early'
    run.lastOutcomeAt = run.motion
    return false
  }
  if (zone === 'late') {
    run.lastOutcome = 'lateTap'
    run.lastOutcomeAt = run.motion
    return false
  }
  run.angle = Math.atan2(boss.x - rodX, boss.y - rodY)
  run.distance = Math.hypot(boss.x - rodX, boss.y - rodY)
  run.hookX = boss.x
  run.hookY = boss.y
  run.hookedAt = run.motion
  run.biteStopMs = isGiant(boss.kind) ? 110 : 70
  run.biteEffectMs = 0
  run.biteFlash = true
  run.caught = boss
  run.held = false
  run.lastOutcome = 'rehook'
  run.lastOutcomeAt = run.motion
  startFight(run, boss)
  return true
}

export function castFishing(run: FishingRun) {
  if (run.voyage?.rehookUntil) return false
  if (run.phase !== 'aim' || run.elapsed >= run.limit) return false
  run.holdAt = undefined
  run.holdAngle = undefined
  for (let i = 0; i < run.fish.length; i++) {
    const fish = run.fish[i]
    if (!fishAvailable(run, fish, i)) continue
    if (fish.readyAt <= run.motion) fish.readyAt = 0
    fish.x = fishX(run, fish, run.motion)
  }
  const v = run.voyage
  if (v) {
    v.powered = v.charges > 0 && v.tool !== 'knot'
    if (v.powered) v.charges--
    v.pinDeflected = false
  }
  run.perfect = false
  run.reelSpeed = 0
  run.castMotion = run.motion
  run.castElapsed = run.elapsed
  if (run.stage) {
    run.magnet = run.magnetCasts > 0
    if (run.magnet) run.magnetCasts--
  }
  run.started = true
  if (run.stage && run.assistActive) run.assistCommitted = true
  run.phase = 'cast'
  resetLine(run)
  run.gullUTurnUsed = false
  run.gullUTurnAt = undefined
  run.gullScooped = false
  run.armorBreakAt = undefined
  run.recalled = false
  run.missReason = null
  run.missTargetDir = 0
  run.awarded = 0
  run.lastCatchCredited = true
  run.castAt = run.motion
  run.waterHitAt = -Infinity
  run.missSide = 0
  run.missGap = Infinity
  return true
}

// Entry fraction of a moving hook relative to a moving circular target.
export function hookEntry(x: number, y: number, dx: number, dy: number, radius: number) {
  const c = x * x + y * y - radius * radius
  if (c <= 0) return 0
  const a = dx * dx + dy * dy
  const b = x * dx + y * dy
  const discriminant = b * b - a * c
  if (a === 0 || b >= 0 || discriminant < 0) return Infinity
  const entry = (-b - Math.sqrt(discriminant)) / a
  return entry <= 1 ? entry : Infinity
}

export function giantAvailable(run: FishingRun) {
  return run.stage > 0 || (run.phase === 'cast' ? run.castElapsed : run.elapsed) >= 8000 || run.count.minnow > 0
}

export function puffedAt(fish: Fish, elapsed: number) {
  return fish.kind === 'puffer' && (elapsed + fish.offset * 550 + 4000) % 4000 < 1150
}

export function eventSeconds(run: FishingRun) {
  return run.event ? Math.max(0, Math.ceil((run.eventEnd - run.elapsed) / 1000)) : 0
}

// Change the school only between casts, so a predicted target stays catchable.
function updateSchool(run: FishingRun) {
  if (run.event && run.elapsed >= run.eventEnd) {
    run.event = null
    for (const fish of run.fish) if (fish.visitor) fish.readyAt = Infinity
  }
  if (run.elapsed >= run.limit || run.event || run.eventIndex >= 2 || run.elapsed < (run.eventIndex ? 32000 : 10000)) return
  const event = run.events[run.eventIndex++]
  run.event = event
  run.eventEnd = run.elapsed + 7000
  let visitors = 0
  for (const fish of run.fish) {
    if (!fish.visitor) continue
    if (event === 'current' || (visitors && event !== 'rush' && event !== 'gold')) break
    fish.scatterAt = -Infinity
    fish.kind = event === 'gold' ? 'gold' : event === 'shark' ? 'shark' : 'minnow'
    fish.cm = event === 'shark' ? 265 : event === 'gold' ? 38 + visitors : 10 + visitors
    fish.y = event === 'chest' ? 402 : event === 'shark' ? 268 : 245 + visitors * 48
    fish.speed = event === 'chest' ? 0 : event === 'shark' ? 0.003 : 0.0016
    fish.readyAt = 0
    fish.x = fishX(run, fish, run.motion)
    visitors++
  }
}

export function isDebris(kind: CatchKind) {
  return kind === 'boot' || kind === 'can' || kind === 'tire' || kind === 'bomb'
}

function unlocked(run: FishingRun, fish: Fish, motion: number, elapsed: number) {
  if (fish.power) return powerAvailable(run, fish, elapsed)
  return run.score >= (fish.unlock ?? 0) && !(run.shield && fish.kind === 'shield' && !fish.tool) &&
    !(motion < run.safeUntil && (isDebris(fish.kind) || (fish.visitor && run.event === 'crab')))
}

export function fishAvailable(run: FishingRun, fish: Fish, index: number) {
  const start = run.phase === 'cast' ? run.castMotion : run.motion
  const elapsed = run.phase === 'cast' ? run.castElapsed : run.elapsed
  return unlocked(run, fish, start, elapsed) && (!isGiant(fish.kind) || giantAvailable(run)) && (run.stage > 0 || index !== 7 || run.lateSchool)
}

function scatterFish(fish: Fish, sourceX: number, motion: number) {
  if (motion - (fish.scatterAt ?? -Infinity) < 780) return
  fish.scatterAt = motion
  fish.scatterSide = fish.x >= sourceX ? 1 : -1
}

export function fishingPullGoal(run: FishingRun) {
  if (run.stage) return pullCount(run) * 575
  return run.rod === 'motor' ? 950 : 1150
}

export function fishingRadius(fish: Fish, elapsed: number) {
  if (fish.radius !== undefined) return fish.radius
  if (fish.tool) return 32
  if (fish.species) return fish.kind === 'grouper' ? 36 : fish.species === 'Jellyfish' ? 25 : 23
  const radius = catchTypes[fish.kind].radius
  if (puffedAt(fish, elapsed)) return radius * 1.55
  return fish.kind === 'minnow' ? radius - 8 * Math.min(1, elapsed / 20_000) : radius
}

export function fishingLandingPercent(run: FishingRun) {
  const line = Math.min(1, run.pulled / fishingPullGoal(run))
  const rhythm = Math.min(1, run.cleanBeats / pullCount(run))
  return Math.floor(50 * (line + rhythm))
}

export function hookRadius(run: FishingRun, fish: Fish, elapsed: number) {
  let radius = fishingRadius(fish, elapsed)
  if (!fish.visitor && isGiant(fish.kind)) {
    if (run.stage === 4 || run.stage === 8) radius = 28
    else if (run.stage === 24 || run.stage === 40 || run.stage === 84 || run.stage === 100 || run.stage === 116 || run.stage === 120) radius = 26
    else if (run.stage === 44 || run.stage === 48 || run.stage === 52 || run.stage === 60 || run.stage === 68 || run.stage === 80 || run.stage === 104 || run.stage === 108 || run.stage === 112) radius = 24
    else if (run.stage === 96) radius = 22
  }
  if (run.voyage?.marked === fish) radius += 9
  if (run.voyage?.rehookUntil && run.stage >= 68 && isGiant(fish.kind)) radius += 7
  const magnet = run.phase === 'cast' ? run.magnet : run.magnetCasts > 0
  if (magnet && !fish.visitor && catchTypes[fish.kind].points > 0 &&
      !(run.stage === 59 && fish.species === 'Jellyfish') && !(run.stage === 31 && !fish.species)) radius += 22
  if (run.stage && run.assistActive && ((!fish.visitor && !isDebris(fish.kind) && fish.kind !== 'shield') || !!fish.tool) &&
      !(run.stage === 59 && fish.species === 'Jellyfish') && !(run.stage === 31 && !fish.species)) {
    radius *= 1.12
  }
  return radius
}

function fishDirectionAt(run: FishingRun, fish: Fish, t: number) {
  const x0 = fishX(run, fish, t)
  const x1 = fishX(run, fish, t + stepMs)
  const dx = x1 - x0
  return Math.abs(dx) > 1e-6 ? (dx > 0 ? 1 : -1) : fish.direction
}

function fishX(run: FishingRun, fish: Fish, motion: number) {
  const now = motion
  if (run.iceUntil && catchTypes[fish.kind].points && !fish.visitor) motion = swimTime(run, motion, isGiant(fish.kind))
  if (fish.species) {
    if (fish.kind === 'grouper') return bossSwimX(run, fish, motion)
    const x = swimX(fish, motion)
    if (isBellStage(run.stage)) return bellStageX(run.stage, fish, x, now, toolDuration(run, 'bell'))
    if ((fish.luredUntil ?? 0) > now) return rodX + (x - rodX) * 0.45
    if (fish.species === 'Salmon' || fish.species === 'Seahorse' || fish.species === 'Flying Fish' || fish.species === 'Gale Mackerel' || fish.species === 'Sun Skipper' || fish.species === 'Brass Boxfish' || run.stage === 67) {
      const v = run.voyage!
      const pinned = v.tool === 'pin' && v.until > now
      return x + 42 * current(run.stage, pinned ? v.until - toolDuration(run, 'pin') : motion)
    }
    return x
  }
  const age = motion - (fish.scatterAt ?? -Infinity)
  const scatter = age >= 0 && age < 780 ? 24 * Math.sin(age / 780 * Math.PI) * (fish.scatterSide ?? 0) : 0
  const dart = fish.kind === 'gold' && fish.speed ? 28 * Math.sin(motion * 0.004 + fish.offset) : 0
  return Math.max(12, Math.min(fishingWidth - 12, (fish.center ?? rodX) + fish.span * Math.sin(fish.offset + motion * 0.55 * fish.speed) + scatter + dart))
}

export function adventureRodId(run: FishingRun) {
  return run.stage ? (run.gear?.rodId ?? 0) : 0
}

function effectiveCastSpeed(run: FishingRun) {
  const v = run.voyage
  const fast = v?.tool === 'sinker' && (run.phase === 'cast' ? v.powered : v.charges > 0)
  const rid = adventureRodId(run)
  return castSpeed * (fast ? 1.3 : 1) * (rid === 3 ? 1.18 : rid === 6 ? 0.92 : 1)
}

function castStride(run: FishingRun) {
  return effectiveCastSpeed(run) * stepMs
}

const openingBoost = 0.00007
const openingSpeed = 0.00039 + openingBoost

function aimTime(elapsed: number) {
  // Integrate a linear boost so the cast predictor follows the same sweep.
  const start = Math.min(elapsed, 6000)
  const ramp = Math.min(elapsed, 25_000)
  return openingBoost * start * (1 - start / 12000) + 0.00039 * elapsed + 0.00076 * (ramp * ramp / 50_000 + elapsed - ramp)
}

function aimAngle(run: FishingRun, phase: number, elapsed: number) {
  const drift = run.voyage ? 0 : ((run.event === 'current' ? 0.19 : 0) + (run.spot === 'river' ? 0.1 : 0)) * Math.sin(elapsed * 0.003)
  return Math.max(-1, Math.min(1, 0.91 * Math.sin(phase) + drift))
}

function aimSpeed(run: FishingRun) {
  let base = 1
  if (run.stage === 1 && !run.started) base = 0.75
  else if (run.voyage) {
    const precision = pondStages[run.stage - 1].metric === 'perfect' || run.voyage.tool === 'pearl' && run.stage !== 46
    if (run.stage === 79 || run.stage === 75 || run.stage === 98 || run.stage === 82) base = 0.62
    else if (run.stage === 71 || run.stage === 87) base = 0.72
    else if (run.stage === 55) base = 0.62
    else if (run.stage >= 53 && pondStages[run.stage - 1].metric === 'combo') base = 0.72
    else if (run.stage === 59) base = 0.44
    else if (run.stage === 99) base = 0.42
    else if (run.stage === 91) base = 0.48
    else if (run.stage === 111 || run.stage === 119) base = 0.50
    else base = precision ? 0.52 : 0.86 + (run.stage - 17) * 0.003
  } else if (pondStages[run.stage - 1]?.metric === 'combo') base = 0.78
  else base = run.rod === 'precision' || pondStages[run.stage - 1]?.metric === 'perfect' ? 0.52 : 1
  const rodId = adventureRodId(run)
  return base * (rodId === 2 ? 0.88 : rodId === 5 ? 1.06 : 1)
}

function aimStepScale(run: FishingRun, angle: number, motion: number, elapsed: number) {
  if (!run.stage) return 1
  const level = pondStages[run.stage - 1]
  if (level?.metric !== 'perfect' && !(run.stage === 66 && run.voyage && active(run.voyage, motion))) return 1
  const speed = effectiveCastSpeed(run)
  for (let i = 0; i < run.fish.length; i++) {
    const fish = run.fish[i]
    if (fish.visitor || isDebris(fish.kind) || fish.kind === 'shield' || fish.readyAt > motion || !fishAvailable(run, fish, i)) continue
    if ((run.stage === 59 && fish.species === 'Jellyfish') || (run.stage === 31 && !fish.species)) continue
    const leadMs = Math.max(0, (fish.y - rodY) / speed)
    const fx = fishX(run, fish, motion + leadMs)
    const fy = fish.species ? swimY(fish, swimTime(run, motion + leadMs, false)) : fish.y
    const r = hookRadius(run, fish, elapsed) * 1.7
    const targetAngle = Math.atan2(fx - rodX, fy - rodY)
    const angHalf = Math.atan2(r, Math.max(1, Math.hypot(fx - rodX, fy - rodY)))
    if (Math.abs(angle - targetAngle) <= angHalf) {
      return run.stage === 99 ? 0.15 : run.stage === 91 ? 0.24 : run.stage === 59 ? 0.28 : run.stage === 23 ? 0.36 : 0.48
    }
  }
  return 1
}

export function fishingLeadAngle(run: FishingRun, delay = 0) {
  if (aimHoldActive(run) && run.holdAngle !== undefined) return run.holdAngle
  const wait = Math.floor((delay + run.carry) / stepMs) * stepMs
  if (!wait) return run.angle
  const level = run.stage ? pondStages[run.stage - 1] : undefined
  if (run.stage && (level?.metric === 'perfect' || run.stage === 66)) {
    let phase = run.aimPhase
    let angle = run.angle
    let motion = run.motion
    let elapsed = run.elapsed
    const speed = aimSpeed(run)
    for (let t = 0; t < wait; t += stepMs) {
      const frozen = run.pauseUntil >= motion + stepMs
      const prevElapsed = elapsed
      if (run.started && !frozen) elapsed = Math.min(run.limit, elapsed + stepMs)
      const stepAdvance = (run.started && !frozen ? aimTime(elapsed) - aimTime(prevElapsed) : stepMs * openingSpeed) * speed
      phase += stepAdvance * aimStepScale(run, angle, motion, elapsed)
      motion += stepMs
      angle = aimAngle(run, phase, elapsed)
    }
    return angle
  }
  const frozen = Math.min(wait, Math.max(0, run.pauseUntil - run.motion))
  const elapsed = run.elapsed + (run.started ? wait - frozen : 0)
  const advance = run.started ? aimTime(elapsed) - aimTime(run.elapsed) +
    frozen / stepMs * (aimTime(run.elapsed + stepMs) - aimTime(run.elapsed)) : wait * openingSpeed
  return aimAngle(run, run.aimPhase + advance * aimSpeed(run), elapsed)
}

// Distance from the target centre to the hook's path relative to the swimming fish.
function centredHit(run: FishingRun, x: number, y: number, vx: number, vy: number, radius: number) {
  const frac = run.stage && pondStages[run.stage - 1]?.metric === 'perfect'
    ? (run.stage >= 105 ? 0.72 : run.stage >= 90 ? 0.64 : run.stage === 23 || run.stage >= 50 ? 0.58 : 0.52)
    : (run.voyage && run.stage >= 41 ? 0.47 : 0.43)
  const r = run.stage && run.assistActive ? radius * 1.12 : radius
  return Math.abs(x * vy - y * vx) <= r * frac * Math.hypot(vx, vy)
}

export function aimHoldEligible(run: FishingRun) {
  if (adventureRodId(run) !== 8 || run.phase !== 'aim' || run.practice) return false
  if (run.voyage?.rehookUntil) return false
  if (run.stage && pondStages[run.stage - 1]?.boss) return false
  return run.elapsed < run.limit
}

export function beginAimHold(run: FishingRun) {
  if (run.holdAt !== undefined || !aimHoldEligible(run)) return false
  run.holdAt = run.motion
  run.holdAngle = run.angle
  if (run.stage && !run.started) {
    run.started = true
    if (run.assistActive) run.assistCommitted = true
  }
  return true
}

export function aimHoldActive(run: FishingRun) {
  return run.phase === 'aim' && run.holdAt !== undefined
}

export function aimHoldPercent(run: FishingRun) {
  if (!aimHoldActive(run)) return 0
  return Math.max(0, Math.min(1, (run.motion - run.holdAt!) / aimHoldMs))
}

export function releaseAimHold(run: FishingRun) {
  if (run.holdAt === undefined) return false
  run.holdAt = undefined
  run.holdAngle = undefined
  return castFishing(run)
}

export function fishingAimTarget(run: FishingRun, delay = 0, perfectOnly = false) {
  const wait = Math.floor((delay + run.carry) / stepMs) * stepMs
  if (run.voyage?.rehookUntil) return !perfectOnly && run.motion >= run.voyage.landingAt! ? 0 : -1
  const start = run.motion + wait
  const angle = fishingLeadAngle(run, delay)
  const frozen = Math.max(0, run.pauseUntil - run.motion)
  const elapsed = run.elapsed + (run.started ? Math.max(0, wait - frozen) : 0)
  const vx = Math.sin(angle)
  const vy = Math.cos(angle)
  const pinLocked = isPinStage(run.stage) && !isPinActive(run, start)
  const rawLimit = Math.min((fishingHeight - 10 - rodY) / vy, 309 / Math.max(0.01, Math.abs(vx)))
  const limit = pinLocked ? Math.min(rawLimit, (pinFishLayerY - rodY) / vy) : rawLimit
  const remaining = run.limit - elapsed + Math.max(0, frozen - wait)
  const stride = castStride(run)
  let first = Infinity
  let target = -1
  for (let i = 0; i < run.fish.length; i++) {
    const fish = run.fish[i]
    if (!unlocked(run, fish, start, elapsed) || (!run.stage && isGiant(fish.kind) && elapsed < 8000 && !run.count.minnow) ||
      (!run.stage && i === 7 && !run.lateSchool && elapsed < 30_000) || fish.readyAt > start) continue
    if (pinLocked && !fish.tool && (fish.lane ?? fish.y) >= pinFishLayerY) continue
    const radius = hookRadius(run, fish, elapsed)
    const radiusY = radius / run.waterScale
    const lane = fish.lane ?? fish.y
    const reach = fish.species ? radiusY + 35 : radiusY
    const begin = Math.max(0, Math.floor((lane - reach - rodY) / vy / stride))
    for (let j = begin; j * stride < limit && (j + 1) * stepMs <= remaining && j < first; j++) {
      const out = j * stride
      const y = rodY + out * vy
      if (y > lane + reach) break
      const t = start + j * stepMs
      const x0 = fishX(run, fish, t)
      const x1 = fishX(run, fish, t + stepMs)
      if (fish.species && !openTarget(run, fish, t + stepMs, x1)) continue
      const y0 = fish.species ? swimY(fish, swimTime(run, t, false)) : fish.y
      const y1 = fish.species ? swimY(fish, swimTime(run, t + stepMs, false)) : fish.y
      const segment = Math.min(stride, limit - out)
      const wp = bossWeakpointKind(run, fish)
      const dir0 = wp ? fishDirectionAt(run, fish, t) : fish.direction
      const dir1 = wp ? fishDirectionAt(run, fish, t + stepMs) : fish.direction
      const tx0 = wp ? weakpointX(run, fish, x0, dir0) : x0
      const tx1 = wp ? weakpointX(run, fish, x1, dir1) : x1
      const ty0 = wp ? weakpointY(run, fish, y0) : y0
      const ty1 = wp ? weakpointY(run, fish, y1) : y1
      const entry = hookEntry(rodX + out * vx - tx0, (y - ty0) * run.waterScale, segment * vx - (tx1 - tx0), (segment * vy - (ty1 - ty0)) * run.waterScale, radius)
      const armorR = wp ? armorBodyRadius(run, fish) : 0
      const bx0 = armorR ? armorBodyX(run, fish, x0, dir0) : x0
      const bx1 = armorR ? armorBodyX(run, fish, x1, dir1) : x1
      const armorEntry = armorR ? hookEntry(rodX + out * vx - bx0, (y - y0) * run.waterScale, segment * vx - (bx1 - bx0), (segment * vy - (y1 - y0)) * run.waterScale, armorR) : Infinity
      const firstHit = Math.min(entry, armorEntry)
      if (firstHit < Infinity && j + firstHit < first && ((j + 1) * stepMs < remaining || firstHit < 1)) {
        if (armorEntry < entry) {
          target = -1
          first = j + armorEntry
          break
        }
        target = !perfectOnly || (!(run.stage === 59 && fish.species === 'Jellyfish') && (run.stage !== 31 || !!fish.species) && !fish.visitor && !isGiant(fish.kind) && catchTypes[fish.kind].points > 0 && centredHit(run, rodX + out * vx - tx0, (y - ty0) * run.waterScale,
          segment * vx - (tx1 - tx0), (segment * vy - (ty1 - ty0)) * run.waterScale, fishingRadius(fish, elapsed))) ? i : -1
        first = j + entry
        break
      }
    }
  }
  return target
}

function rhythmIndex(run: FishingRun) {
  return (run.beats % 2) * 2
}

function originalCycle(run: FishingRun) {
  if (run.voyage?.holdMs) return run.voyage.holdMs + run.voyage.restMs
  const rhythm = pondStages[run.stage - 1]?.rhythm
  if (rhythm) return rhythm[rhythmIndex(run)]
  const duration = run.rod === 'motor' ? 1780 : 1950
  switch (run.caught?.kind) {
    case 'shark': return 2400
    case 'balloon': return duration + 170
    case 'tuna': return duration + (run.beats % 2 ? 90 : -100)
    case 'whale': return duration + 220
    default: return duration
  }
}

function surgeAt(run: FishingRun) {
  if (run.voyage?.holdMs) return run.voyage.holdMs - 800
  const rhythm = pondStages[run.stage - 1]?.rhythm
  if (rhythm) return rhythm[rhythmIndex(run) + 1]
  switch (run.caught?.kind) {
    case 'shark': return 800
    case 'balloon': return 780
    case 'tuna': return run.beats % 2 ? 810 : 500
    case 'whale': return 720
    default: return run.rod === 'motor' && run.beats % 2 === 1 ? 460 : 630
  }
}

function releaseAt(run: FishingRun) {
  return surgeAt(run) + 800
}

function releaseWindow(run: FishingRun) {
  switch (run.stage) {
    case 4: return 370
    case 8: return 360
    case 12: return 240
    case 16: return 220
    case 20: return 230
    case 24: return 260
    case 28: return 250
    case 32: return 250
    case 36: return 260
    case 40: return 280
    case 44: return 340
    case 48: return 280
    case 52: return 300
    case 56: return 270
    case 60: return 300
    case 64: return 290
    case 68: return 310
    case 72: return 290
    case 76: return 320
    case 80: return 320
    case 84: return 330
    case 88: return 300
    case 92: return 320
    case 96: return 310
    case 100: return run.cleanBeats < 4 ? 350 : 320
    case 104: return 340
    case 108: return run.beats % 2 ? 320 : 340
    case 112: return 335
    case 116: return run.cleanBeats < 3 ? 350 : 320
    case 120: return run.cleanBeats < 4 ? 350 : 320
    default: return run.stage >= 68 ? 500 : run.stage >= 20 ? 600 : 700
  }
}

export function requiredStagePull(run: FishingRun) {
  if (run.voyage) return requiredPull(run)
  const rel = releaseAt(run)
  let req = 200
  if (run.stage === 4) req = Math.ceil(rel * 0.72)
  else if (run.stage === 8 || run.stage === 12) req = Math.ceil(rel * 0.74)
  else if (run.stage === 16) req = Math.ceil(rel * 0.76)
  if (run.endless) return Math.min(req, Math.max(200, rel - Math.ceil(290 * fishingFramePace(run))))
  return req
}

export function fightCycle(run: FishingRun) {
  const cycle = originalCycle(run)
  return run.stage ? Math.max(cycle, releaseAt(run) + releaseWindow(run) + (run.assistActive ? 70 : 0) + 300) : cycle
}

function firstRelease(run: FishingRun) {
  return run.stage === 4 && !run.beats
}

function computeGraceMs(run: FishingRun) {
  if (!run.stage) return 200
  const assist = run.assistActive ? 70 : 0
  const raw = (run.stage === 44 || run.stage === 104)
    ? (run.voyage?.heat === 100 ? Math.max(282, releaseWindow(run) - 40) : releaseWindow(run)) + assist
    : releaseWindow(run) - (run.voyage?.heat === 100 ? 80 : 0) + assist
  if (!run.endless) return raw
  return Math.max(raw, Math.ceil(320 * fishingFramePace(run)))
}

function graceMs(run: FishingRun) {
  if (run.endless && (run.lockedGraceMs ?? 0) > 0) return run.lockedGraceMs!
  return computeGraceMs(run)
}

export function fishingMeterPercent(run: FishingRun) {
  if (run.phase !== 'fight') return 0
  if (run.koiPractice) return Math.min(100, Math.floor(100 * (run.koiPracticeHold ?? 0) / lessonHoldMs))
  if (pondStages[run.stage - 1]?.boss) {
    return Math.max(0, Math.min(100, Math.floor(100 * run.beatPull / requiredStagePull(run))))
  }
  if (run.guided) {
    return Math.min(100, Math.floor(100 * run.beatPull / lessonHoldMs))
  }
  return fishingLandingPercent(run)
}

export function bossFeint(run: FishingRun) {
  if ((run.stage !== 36 && run.stage !== 88 && run.stage !== 108) || run.phase !== 'fight' || !run.voyage) return false
  if (fishingFightCue(run) !== 'pull' || run.beats % 2 !== 1) return false
  const age = run.motion - run.beatAt
  const start = Math.round(run.voyage.holdMs * 0.30)
  return age >= start && age < start + 240
}

export function bossWarning(run: FishingRun) {
  if (run.koiPractice) return (run.koiPracticeHold ?? 0) >= lessonHoldMs - 400 && (run.koiPracticeHold ?? 0) < lessonHoldMs
  if (!run.stage || run.phase !== 'fight') return false
  const left = releaseAt(run) - (run.motion - run.beatAt)
  const warn = run.endless ? Math.min(Math.max(100, releaseAt(run) - 50), Math.max(400, Math.ceil(400 * fishingFramePace(run)))) : 400
  return left > 0 && left <= warn
}

export function fastNextWarning(run: FishingRun) {
  if (run.phase !== 'fight') return false
  if (run.stage === 100 || run.stage === 68 || run.stage === 120) {
    if (run.cleanBeats === 3) {
      return bossWarning(run) || fishingFightCue(run) === 'release' || run.beatPull >= requiredStagePull(run)
    }
    return run.cleanBeats === 4 && run.motion < run.beatAt
  }
  if (run.stage === 80) {
    if (run.cleanBeats === 1) {
      return bossWarning(run) || fishingFightCue(run) === 'release' || run.beatPull >= requiredStagePull(run)
    }
    return run.cleanBeats === 2 && run.motion < run.beatAt
  }
  if (run.stage === 88 || run.stage === 116) {
    if (run.cleanBeats === 2) {
      return bossWarning(run) || fishingFightCue(run) === 'release' || run.beatPull >= requiredStagePull(run)
    }
    return run.cleanBeats === 3 && run.motion < run.beatAt
  }
  return false
}

export function releasePercent(run: FishingRun) {
  if (!run.stage || run.phase !== 'fight' || firstRelease(run) || run.koiPractice) return 100
  const age = run.motion - run.beatAt - releaseAt(run)
  return Math.max(0, Math.min(100, Math.ceil(100 * (1 - age / graceMs(run)))))
}

export function fishingFightCue(run: FishingRun) {
  if (run.koiPractice) return (run.koiPracticeHold ?? 0) >= lessonHoldMs ? 'release' : 'pull'
  if (run.motion < run.beatAt) return 'bite'
  if (run.guided) return run.beatPull >= lessonHoldMs ? 'release' : 'pull'
  return run.motion - run.beatAt < releaseAt(run) ? 'pull' : 'release'
}

function resetLine(run: FishingRun) {
  run.distance = run.slack = 0
  run.hookX = rodX
  run.hookY = rodY
  run.held = false
}

function blockHazard(run: FishingRun) {
  if (!run.shield) return false
  run.shield = false
  run.blockedAt = run.motion
  return true
}

function sprayInk(run: FishingRun) {
  run.safeUntil = run.motion + 3000
  if (blockHazard(run)) return
  run.inkLeft = run.stage ? 4000 : 3000
  run.inkSide *= -1
}

export function wipeInk(run: FishingRun, distance: number) {
  run.inkLeft = Math.max(0, run.inkLeft - Math.abs(distance) * 15)
}

function updateInk(run: FishingRun, delta: number) {
  if (run.score < fishingGoal || run.motion < run.safeUntil) return
  run.squidIn = Math.max(0, run.squidIn - delta)
  if (run.squidIn <= 0 && run.phase === 'aim') {
    sprayInk(run)
    run.squidIn = run.score >= 1200 ? 5000 : run.score >= 800 ? 7000 : 10000
  }
}

function touchItem(run: FishingRun, fish: Fish) {
  fish.readyAt = run.motion + catchTypes[fish.kind].rest
  run.feedbackAt = run.motion
  run.feedback = fish.kind
  run.awarded = 0
  if (fish.kind === 'shield') run.shield = true
  else {
    run.safeUntil = run.motion + 3000
    if (!blockHazard(run)) {
      if (fish.kind === 'bomb') run.bombHits++
      run.statHazards++
      if (run.combo > 0) run.streakBreaks++
      run.limit = Math.max(run.elapsed, run.limit - (run.stage ? 4000 : 3000))
      run.combo = 0
      run.lastCatch = null
      run.blastAt = run.motion
      run.blastX = fish.x
      run.blastY = fish.y
      for (const other of run.fish) {
        if (catchTypes[other.kind].points && !other.readyAt) scatterFish(other, fish.x, run.motion)
      }
    }
  }
  resetLine(run)
  run.phase = run.elapsed >= run.limit ? 'done' : 'aim'
}

function finishCatch(run: FishingRun, fish: Fish) {
  if (fish.visitor && (run.event === 'chest' || run.event === 'clock' || run.event === 'crab')) {
    run.feedback = run.event
    run.feedbackAt = run.motion
    run.awarded = run.event === 'chest' ? 200 : 0
    if (run.gullScooped) {
    run.awarded = Math.round(run.awarded * 0.8)
    run.gullScooped = false
  }
  run.score += run.awarded
    if (run.awarded) run.dockReaction = 'cheer'
    if (run.event === 'clock') run.limit += 5000
    if (run.event === 'crab') {
      run.safeUntil = run.motion + 3000
      run.combo = 0
      run.tugs = 0
      run.tugAt = run.motion
    }
    run.phase = run.event === 'crab' ? 'rescue' : run.elapsed >= run.limit ? 'done' : 'aim'
    run.event = null
    fish.readyAt = Infinity
    run.caught = null
    const gripping = run.held
    resetLine(run)
    // The finger that reeled the crab in is still on the rod: keep the hold so
    // the rescue can tug without waiting for a press that cannot happen.
    if (run.phase === 'rescue') run.held = gripping
    return
  }
  if (run.stage && isGiant(fish.kind)) {
    fish.readyAt = Infinity
    run.bossLanded = true
    run.caught = null
    run.dockReaction = 'cheer'
    run.feedback = fish.kind
    run.feedbackAt = run.motion
    run.phase = 'celebrate'
    resetLine(run)
    return
  }
  if (run.practice && catchTypes[fish.kind].points > 0) {
    run.practice = false
    run.started = false
    run.elapsed = 0
    run.combo = 0
    run.bestCombo = 0
    run.perfects = 0
    run.score = 0
    run.awarded = 0
    run.lastCatchCredited = true
    run.statMisses = 0
    run.statEarly = 0
    run.statLate = 0
    run.statRecalls = 0
    run.statHazards = 0
    run.statWrongTarget = 0
    fish.readyAt = run.motion + 1500
    fish.offset += 2.4
    fish.x = fishX(run, fish, run.motion)
    run.feedback = 'practice'
    run.feedbackAt = run.motion
    run.caught = null
    run.phase = 'aim'
    resetLine(run)
    return
  }
  const beforeCount = run.stage ? pondCount(run) : 0
  run.lastSize = fish.cm ?? 0
  if (!fish.species) run.count[fish.kind]++
  const previousScore = run.score
  const ingredient = catchTypes[fish.kind].points > 0 && !isGiant(fish.kind)
  if (ingredient) run.combo++
  else run.combo = 0
  if (fish.species) recordCatch(run, fish)
  run.bestCombo = Math.max(run.bestCombo, run.combo)
  const hitStreak = run.stage > 0 && ingredient && run.combo > 0 && run.combo % 3 === 0
  if (ingredient && run.combo === 5) {
    run.frenzyUntil = run.elapsed + 5000
    for (const other of run.fish) {
      if (!other.visitor && !isGiant(other.kind) && catchTypes[other.kind].points > 0) other.readyAt = 0
    }
  }
  run.awarded = catchTypes[fish.kind].points * fishingMultiplier(run.combo)
  if (run.stage === 67 && run.combo === 3 && !run.voyage!.progress) {
    run.voyage!.progress = 3
    run.combo = 0
  }
  if (!run.stage && run.orderAt === -Infinity && orderProgress(run) >= orderTarget(run.order)) {
    run.orderAt = run.motion
    run.awarded += orderBonus
  }
  if (run.perfect) {
    run.perfects++
    run.limit += 1000
  }
  const hitPerfect = run.stage > 0 && run.perfect && run.perfects > 0 && run.perfects % 2 === 0
  if (hitStreak || hitPerfect) awardComboPower(run)
  if (fish.rare) {
    run.rareCaught = true
    fish.rare = false
    run.awarded += 150
  }
  if (run.gullScooped) {
    run.awarded = Math.round(run.awarded * 0.8)
    run.gullScooped = false
  }
  run.score += run.awarded
  const afterCount = run.stage ? pondCount(run) : 0
  if (run.stage && !fish.visitor && !isGiant(fish.kind) && !isDebris(fish.kind)) {
    run.lastCatchCredited = afterCount > beforeCount
    if (!run.lastCatchCredited) {
      run.statWrongTarget++
      const v = run.voyage
      if (v && isFloatStage(run.stage) && !active(v, run.motion)) {
        v.warnToolAt = run.motion
      } else if (v && isKeyOrbStage(run.stage)) {
        const locked = run.stage === 82
          ? v.gates[0] <= run.motion && v.gates[1] <= run.motion
          : !v.marked
        if (locked) v.warnToolAt = run.motion
      } else if (v && isBellStage(run.stage) && !hasLuredFish(run, run.motion)) {
        v.warnToolAt = run.motion
      } else if (v && isLensStage(run.stage) && !active(v, run.motion)) {
        v.warnToolAt = run.motion
      } else if (v && isKnotStage(run.stage) && !v.charges && !v.saved) {
        v.warnToolAt = run.motion
      } else if (v && isSinkerStage(run.stage) && !active(v, run.motion)) {
        v.warnToolAt = run.motion
      } else if (v && isFlagStage(run.stage) && !active(v, run.motion)) {
        v.warnToolAt = run.motion
      }
    }
  } else {
    run.lastCatchCredited = true
  }
  if (isDebris(fish.kind)) run.statHazards++
  if (isGiant(fish.kind) || run.orderAt === run.motion || (previousScore < fishingGoal && run.score >= fishingGoal)) {
    run.dockReaction = 'cheer'
  }
  for (const neighbor of run.fish) {
    if (neighbor !== fish && neighbor.kind === fish.kind && Math.abs(neighbor.y - fish.y) < 54) {
      scatterFish(neighbor, fish.x, run.motion)
    }
  }
  fish.readyAt = fish.visitor ? Infinity : run.motion + (run.stage && ingredient ? 3300 : ingredient && run.elapsed < run.frenzyUntil ? 800 : catchTypes[fish.kind].rest)
  if (run.stage === 74 && run.voyage?.firstCatch === fish) {
    fish.readyAt = Math.max(fish.readyAt, run.voyage.until)
  }
  fish.offset += 2.4
  fish.x = fishX(run, fish, run.motion)
  run.feedback = fish.kind
  if (fish.kind === 'gold' && run.lastCatch === 'gold' && run.combo >= 2) run.feedback = 'pearl'
  run.lastCatch = fish.kind
  if (isDebris(fish.kind)) run.safeUntil = run.motion + 3000
  if (fish.kind === 'can') run.limit = Math.max(run.elapsed, run.limit - 1000)
  if (fish.kind === 'boot') {
    run.feedback = run.stage || run.count.boot % 2 ? 'octopus' : 'lid'
    run.tugs = 0
    run.tugAt = run.motion
  }
  run.feedbackAt = run.motion
  run.caught = null
  run.phase = run.feedback === 'octopus' ? 'rescue' : isGiant(fish.kind) ? 'celebrate' : run.elapsed >= run.limit ? 'done' : 'aim'
  const gripping = run.held
  resetLine(run)
  // A lost lure hands the rod back to a player who never lifted their finger.
  // Without the hold the tug loop never starts, because a fresh press needs the
  // pointer to go up first and it is already down.
  if (run.phase === 'rescue') run.held = gripping
}

export function skipKoiPractice(run: FishingRun) {
  if (!run.koiPractice) return
  run.koiPractice = false
  run.beatAt = run.motion
}

function updateFight(run: FishingRun, delta: number) {
  if (run.koiPractice) {
    const heldMs = run.koiPracticeHold ?? 0
    if (heldMs >= lessonHoldMs) {
      if (!run.held) skipKoiPractice(run)
    } else run.koiPracticeHold = run.held ? heldMs + delta : 0
    return
  }
  if (run.motion <= run.beatAt) return
  if (run.guided) {
    // Only player input advances the lesson. Early releases bank the line.
    if (run.beatPull < lessonHoldMs) {
      if (run.held) {
        run.beatPull += delta
        run.pulled = fishingPullGoal(run) * (run.beats + run.beatPull / lessonHoldMs) / 2
      }
    } else if (!run.held) {
      run.cleanBeats = ++run.beats
      run.beatPull = 0
      if (run.beats === 2) {
        run.guided = false
        run.phase = 'land'
        run.landAt = run.motion
      } else run.beatAt = run.motion + 1500
    }
    return
  }
  const fish = run.caught!
  const cycle = fightCycle(run)
  const age = run.motion - run.beatAt
  const cue = fishingFightCue(run)
  const boundary = age >= cycle
  const v = run.voyage
  if (v) tickLine(run, delta)
  if ((run.stage === 44 || run.stage === 104) && v && v.heat >= 95) run.hadOverheat = true
  if (!boundary && cue !== 'release' && run.held) {
    const takeupRate = run.rod === 'motor' ? 0.26 : 0.13
    const spent = Math.min(delta, run.slack / takeupRate)
    const pullGain = (delta - spent) * (adventureRodId(run) === 1 ? 1.15 : 1)
    run.pulled += pullGain
    run.beatPull += pullGain
    run.slack = Math.max(0, run.slack - spent * takeupRate)
  }
  const red = age - releaseAt(run)
  if (run.endless && red >= 0 && !run.lockedGraceMs) {
    run.lockedGraceMs = computeGraceMs(run)
  }
  if (run.stage && red >= 0 && !run.strained && !run.releaseGrade && !run.held) {
    const enough = run.beatPull >= requiredStagePull(run)
    const perfectMax = run.endless ? Math.max(250, Math.ceil(160 * fishingFramePace(run))) : 250
    run.releaseGrade = !enough ? 'short' : red > 0 && red - delta + run.lessonWait <= perfectMax ? 'perfect' : 'good'
    run.lastOutcome = run.releaseGrade
    run.lastOutcomeAt = run.motion
  }
  if (!boundary && red >= graceMs(run) && run.held && !run.strained && !run.releaseGrade) {
    run.strained = true
    run.statBossLate++
    if (v) v.mistake = 'late'
    if (run.anchor) run.anchor = false
    else {
      if (run.stage === 52) {
        if (run.cleanBeats > 0) {
          if (v) v.mistake = 'claw'
          run.cleanBeats--
          run.clawLostAt = run.motion
          run.pulled = Math.max(0, run.pulled - run.beatPull - 1000)
          run.lastOutcome = 'claw'
        } else {
          if (v) v.mistake = 'late'
          run.lastOutcome = 'clawZero'
        }
      } else {
        run.lastOutcome = 'late'
      }
      run.lastOutcomeAt = run.motion
      run.slips++
      if (run.stage) run.lostGrip = true
      run.slack = 32
    }
    if (run.slips >= 2) {
      fish.readyAt = run.motion + splashMs + 750
      run.caught = null
      resetLine(run)
      run.runaway = fish
      run.dockReaction = 'splash'
      run.feedback = 'splash'
      run.feedbackAt = run.motion
      run.phase = 'splash'
      return
    }
  }
  if (!boundary) return
  const clean = !run.strained && run.beatPull >= requiredStagePull(run)
  run.releaseGrade = null
  run.lessonWait = 0
  run.lockedGraceMs = 0
  run.beats++
  run.beatAt += cycle
  if (clean) run.cleanBeats++
  else if (!run.strained) {
    run.statBossShort++
    run.lastOutcome = (run.stage === 52 || run.stage === 64 || run.stage === 72) && (run.beatSlip ?? 0) > 0 ? 'slip' : 'short'
    run.lastOutcomeAt = run.motion
    if (run.stage === 4 || run.stage === 8) run.lostGrip = true
  }
  if (!clean && run.stage === 4 && run.beats === 1 && !run.endless && !run.koiPracticeUsed) {
    run.koiPracticeUsed = run.koiPractice = true
    run.koiPracticeHold = 0
  }
  if (v) {
    v.shortPull = !clean && !run.strained
    if (v.shortPull) v.mistake = 'short'
    if (!clean) v.errors++
  }
  run.beatPull = 0
  run.beatSlip = 0
  run.strained = false
  if (run.cleanBeats >= pullCount(run) && run.pulled >= fishingPullGoal(run)) {
    run.phase = 'land'
    run.landAt = run.motion
  }
  else if (run.beats >= pullCount(run) + (run.stage === 52 ? 2 : 1)) {
    fish.readyAt = run.motion + 1800
    run.feedback = 'escaped'
    run.feedbackAt = run.motion
    run.caught = null
    resetLine(run)
    run.phase = run.elapsed >= run.limit ? 'done' : 'aim'
  } else if (v && clean && needsRecast(run)) {
    v.diveX = run.hookX
    v.diveY = run.hookY
    v.landingAt = run.motion + diveMs
    v.rehookUntil = v.landingAt + rehookDuration(run)
    v.decoyHitAt = 0
    run.caught = null
    run.phase = 'aim'
    resetLine(run)
    if (run.stage === 92) v.side = fish.x < rodX ? 2 : 1
    else if (run.stage === 48 || run.stage === 68 || run.stage === 112 || run.stage === 120) v.side = fish.x < rodX ? -1 : 1
    fish.offset += Math.PI
    fish.readyAt = v.landingAt
    fish.x = bossSwimX(run, fish, swimTime(run, fish.readyAt, true))
    fish.direction = v.diveX < rodX ? -1 : 1
  } else if (v) preparePull(run)
}

function moveFishX(run: FishingRun, fish: Fish) {
  const next = fishX(run, fish, run.motion)
  const dx = next - fish.x
  // Resting hops can drift by a few floating-point bits. Keep the last facing.
  if (Math.abs(dx) > 1e-6) fish.direction = dx > 0 ? 1 : -1
  fish.x = next
}

function moveFreeFish(run: FishingRun) {
  for (let index = 0; index < run.fish.length; index++) {
    const fish = run.fish[index]
    if (fish === run.caught || !fishAvailable(run, fish, index)) continue
    moveFishX(run, fish)
  }
}

function positionBoss(run: FishingRun, strain: number, remaining: number) {
  const profile = fishPersonality(run, run.caught)
  const progress = run.stage
    ? Math.min(0.79, run.pulled / (fishingPullGoal(run) * 1.3), (run.cleanBeats + 0.65) / pullCount(run))
    : Math.min(0.79, run.pulled / 1500)
  const age = run.motion - run.beatAt
  const surge = age > 0 && remaining === 1 ? Math.max(0, Math.sin(Math.PI * (age - surgeAt(run)) / 900)) : 0
  // Ease the reattached line back to the bank during the bite cue.
  const attach = run.cleanBeats && age < 0 ? Math.min(1, (run.motion - run.fightAt) / 500) : 1
  const tension = attach * attach * (3 - 2 * attach)
  const out = Math.max(0, run.distance * (1 - progress * tension) * remaining + strain)
  let tug = 0
  let dive = 0
  if (age < 0 && remaining === 1) {
    // Wind-up coil before each surge so the player reads weight and direction.
    const coil = Math.sin(Math.min(Math.PI, (run.motion - run.fightAt) / 260))
    dive = 20 * profile.windup * coil
    tug = (run.beats % 2 ? 1 : -1) * 18 * profile.windup * coil
  }
  switch (run.stage) {
    case 4:
      tug += (48 + 14 * run.cleanBeats) * Math.sin(run.motion / 195) * profile.tug
      dive += 28 * surge * profile.dive
      break
    case 8:
      dive += surge * (48 + 12 * run.cleanBeats)
      tug += 18 * Math.sin(run.motion / 250)
      break
    case 12:
      tug += ((run.beats % 2 ? -1 : 1) * 95 * surge + 24 * Math.sin(run.motion / 135)) * profile.tug
      break
    case 16:
      tug += (35 + 9 * run.cleanBeats) * Math.sin(age * Math.PI / 400)
      dive += 22 * Math.sin(age * Math.PI / 200)
      break
    case 0:
      tug += (run.beats % 2 ? -1 : 1) * 44 * profile.tug * Math.sin(run.motion / (190 - 40 * profile.weight))
      dive += 36 * profile.dive * surge
      break
  }
  if (run.voyage) {
    const side = run.beats % 2 ? -1 : 1
    const arc = Math.sin(Math.PI * Math.max(0, age) / fightCycle(run))
    switch (run.stage) {
      case 20:
        tug += side * 105 * surge
        dive += 44 * surge * profile.dive
        break
      case 24: dive = 60 * surge - 25 * arc; break
      case 28: dive = 42 * Math.sin(age / 325); break
      case 32: tug = side * 88 * arc; break
      case 36: tug = side * 115 * surge; dive = -32 * surge; break
      case 40: dive = 75 * surge; tug = 32 * arc; break
      case 44: tug = 62 * Math.sin(4 * Math.PI * surge); break
      case 48: tug = 65 * Math.sin(age / 292); break
      case 52: tug = 45 * side * surge; dive = 30 * surge; break
      case 56: tug = side * 90 * surge; dive = -80 * surge; break
      case 60: dive = 58 * surge; tug = 22 * Math.sin(age / 125); break
      case 64: tug = 85 * side * Math.sin(2 * Math.PI * age / fightCycle(run)); break
      case 72:
        tug = side * (run.beats % 2 ? 96 * Math.sin(Math.PI * Math.min(1, Math.max(0, age) / run.voyage.holdMs)) : 42 * arc)
        break
      case 76: dive = -62 * arc; tug = side * 50 * surge; break
      case 80: dive = run.cleanBeats < 2 ? 55 * surge : -48 * arc; break
      case 84: tug = 48 * Math.sin(age / 185); dive = run.cleanBeats === 2 ? 56 * arc : 0; break
      case 88: tug = side * 106 * surge; dive = -68 * surge; break
      case 92: tug = side * 70 * arc; dive = 42 * surge; break
      case 96: dive = 60 * arc; tug = 40 * Math.sin(age / 170); break
      case 100:
        dive = run.cleanBeats < 2 ? 55 * surge : run.cleanBeats < 4 ? 50 * Math.sin(2 * Math.PI * Math.max(0, age) / fightCycle(run)) : -72 * surge
        tug = side * (run.cleanBeats < 4 ? 68 : 116) * arc
        break
      case 104:
        dive = 48 * surge
        tug = 56 * Math.sin(3 * Math.PI * surge)
        break
      case 108:
        tug = side * (run.beats % 2 ? 84 : 46) * arc
        dive = 28 * surge
        break
      case 112:
        tug = 72 * Math.sin(age / 260)
        dive = -34 * arc
        break
      case 116:
        dive = run.cleanBeats < 2 ? 62 * surge : -58 * surge
        tug = side * (run.cleanBeats < 3 ? 64 : 104) * arc
        break
      case 120:
        dive = run.cleanBeats < 2 ? 54 * surge : run.cleanBeats < 4 ? 46 * Math.sin(2 * Math.PI * Math.max(0, age) / fightCycle(run)) : -76 * surge
        tug = side * (run.cleanBeats < 4 ? 72 : 114) * arc
        break
      case 68:
        dive = run.cleanBeats < 2 ? 68 * surge : run.cleanBeats < 4 ? 24 * Math.sin(age / 120) : -82 * surge
        tug = side * (run.cleanBeats < 4 ? 48 : 112) * arc
        break
    }
  }
  const weight = Math.min(1, out / 140)
  const margin = run.voyage ? 84 : 0
  run.hookX = Math.max(margin, Math.min(fishingWidth - margin, rodX + Math.sin(run.angle) * out + tug * weight))
  run.pullWeight = Math.min(1, Math.hypot(tug, dive) * weight / 100)
  run.hookY = rodY + Math.cos(run.angle) * out + dive * weight
}

function updateFishing(run: FishingRun, delta: number, clockDelta = delta) {
  const voyage = run.voyage
  if (voyage?.rehookUntil) {
    const boss = run.fish[0]
    const landing = voyage.landingAt!
    if (run.motion < landing) {
      // The transition advances animation time only, never the stage timer.
      run.motion += delta
      if (run.motion >= landing) {
        boss.readyAt = 0
        voyage.rehookPickReal = boss.x < rodX
      }
      return
    }
    if (run.motion + delta >= voyage.rehookUntil) {
      voyage.rehookUntil = 0
      voyage.resumePull = true
      voyage.mistake = 'rehook'
      voyage.errors++
      run.statBossRehook++
      run.cleanBeats--
      run.beats--
      run.pulled = Math.min(run.pulled, run.cleanBeats * fishingPullGoal(run) / pullCount(run))
      run.feedback = 'escaped'
      run.feedbackAt = run.motion + delta
      run.lastOutcome = 'rehookTimeout'
      run.lastOutcomeAt = run.motion + delta
    }
  }
  const previousElapsed = run.elapsed
  const casting = run.phase === 'cast' && run.elapsed < run.limit
  run.motion += delta
  if (run.inkLeft) run.inkLeft = Math.max(0, run.inkLeft - delta)
  const paused = run.pauseUntil >= run.motion
  if (run.stage && run.started && !run.practice && !run.koiPractice) {
    // Only charge the original rhythm against the stage and star clocks.
    const fighting = run.phase === 'fight'
    const age = run.motion - run.beatAt
    if (fighting && firstRelease(run) && run.held && !run.releaseGrade && age > releaseAt(run)) {
      run.beatAt += delta
      run.lessonWait += delta
    } else if (!paused && run.phase !== 'celebrate' && (!fighting || age <= originalCycle(run))) {
      run.elapsed = Math.min(run.limit, run.elapsed + clockDelta)
    }
  }
  if (voyage?.rehookUntil) {
    const fish = run.fish[0]
    const landing = voyage.landingAt!
    const t = swimTime(run, landing, true) + (swimTime(run, run.motion, true) - swimTime(run, landing, true)) * .65
    const x = bossSwimX(run, fish, t)
    fish.direction = x < fish.x ? -1 : 1
    fish.x = x
    return
  }
  if (run.phase === 'rescue') {
    moveFreeFish(run)
    if (!stealingRod(run) && run.tugs < tugGoal(run)) {
      if (run.held) {
        run.rescueHoldMs += delta
        if (run.rescueHoldMs >= 420) {
          run.rescueHoldMs -= 420
          tugRod(run)
        }
      } else run.rescueHoldMs = 0
    } else run.rescueHoldMs = 0
    if (run.tugs < tugGoal(run) && run.motion - run.feedbackAt >= stealMs + rescueMs) {
      // The thief gives up and sprays ink. Adventure runs and free trips get the
      // same deadline; without it a free trip can wait in 'rescue' forever.
      run.limit = Math.max(run.elapsed, run.limit - (run.stage ? 3000 : 2000))
      run.phase = 'aim'
      run.feedback = null
      sprayInk(run)
      return
    }
    if (run.tugs === tugGoal(run) && run.motion - run.tugAt >= retreatMs) {
      run.phase = run.elapsed >= run.limit ? 'done' : 'aim'
      if (run.feedback === 'octopus' && (!run.stage || run.tugAt - run.feedbackAt > stealMs + dodgeMs)) sprayInk(run)
      else run.safeUntil = run.motion + 3000
      run.feedback = null
    }
    return
  }
  if (!run.stage && run.started && run.phase !== 'splash' && run.phase !== 'fight' && run.phase !== 'land' && run.phase !== 'celebrate') run.elapsed = Math.min(run.limit, run.elapsed + delta)

  if (run.phase === 'celebrate') {
    moveFreeFish(run)
    if (run.motion - run.feedbackAt >= celebrationMs) run.phase = run.elapsed >= run.limit ? 'done' : 'aim'
    return
  }
  if (run.phase === 'land') {
    moveFreeFish(run)
    const remaining = 1 - (run.motion - run.landAt) / landingMs
    if (remaining <= 0) finishCatch(run, run.caught!)
    else positionBoss(run, 0, remaining * remaining * (3 - 2 * remaining))
    return
  }
  if (run.phase === 'fight') {
    moveFreeFish(run)
    const beat = run.beats
    updateFight(run, delta)
    if (run.phase === 'fight') {
      // Contact coordinates are finalized after startFight. Sample them before the first tug.
      const contact = run.settleAt === undefined
      const firstPull = run.settleAt === run.fightAt && run.motion > run.beatAt
      if (run.stage && (contact || firstPull || run.beats !== beat)) {
        run.settleAt = contact ? run.fightAt : firstPull ? run.beatAt : run.motion
        run.settleMs = contact || firstPull ? 180 : 360
        run.settleX = run.hookX
        run.settleY = run.hookY
      }
      const strain = fishingFightCue(run) === 'release' ? 12 * Math.sin((run.motion - run.beatAt) / 130) : 0
      positionBoss(run, strain, 1)
    }
    return
  }
  if (run.phase === 'splash') {
    if (run.motion - run.feedbackAt >= splashMs) {
      run.runaway = null
      run.phase = run.elapsed >= run.limit ? 'done' : 'aim'
    } else {
      moveFreeFish(run)
      return
    }
  }

  if (!run.stage && run.started && run.elapsed < run.limit) updateInk(run, delta)
  if (run.phase === 'aim' && run.elapsed >= 30_000) run.lateSchool = true

  const sin = Math.sin(run.angle)
  const cos = Math.cos(run.angle)
  const pinLocked = isPinStage(run.stage) && !isPinActive(run, run.motion)
  const out = casting ? Math.min(run.distance + castStride(run), (fishingHeight - 10 - rodY) / cos, 309 / Math.max(0.01, Math.abs(sin))) : run.distance
  if (casting && run.waterHitAt === -Infinity && rodY + out * cos >= waterline) {
    run.waterHitAt = run.motion
  }
  const dx = rodX + sin * out - run.hookX
  const dy = rodY + cos * out - run.hookY
  let first = Infinity
  let deepest = 0
  let centred = false
  let hooked: Fish | null = null
  let armorHit: Fish | null = null
  for (let index = 0; index < run.fish.length; index++) {
    const fish = run.fish[index]
    if (!fishAvailable(run, fish, index) || fish === run.caught) continue
    if (run.phase === 'aim' && fish.readyAt <= run.motion) fish.readyAt = 0
    const oldY = fish.y
    if (fish.species) fish.y = swimY(fish, swimTime(run, run.motion, false))
    const oldX = fish.x
    const oldDir = fish.direction
    moveFishX(run, fish)
    if (run.phase === 'aim' && fish.kind === 'shark' && fish.readyAt === 0) {
      let closest = 190
      let targetY = fish.y
      for (const prey of run.fish) {
        if (prey.readyAt || prey.visitor || !catchTypes[prey.kind].points || isGiant(prey.kind)) continue
        const gap = Math.abs(fish.x - prey.x) + Math.abs(fish.y - prey.y)
        if (gap < closest) {
          closest = gap
          targetY = prey.y
        }
        if (gap < 46) prey.readyAt = run.motion + 3500
        else if (gap < 115) scatterFish(prey, fish.x, run.motion)
      }
      fish.y += Math.max(-0.38, Math.min(0.38, targetY - fish.y))
    }
    if (casting && fish.readyAt === 0) {
      if (pinLocked && !fish.tool && (fish.lane ?? fish.y) >= pinFishLayerY) continue
      const radius = hookRadius(run, fish, run.castElapsed)
      deepest = Math.max(deepest, fish.y + radius / run.waterScale)
      if (fish.species && !openTarget(run, fish, run.motion, fish.x)) continue
      const isTargetFish = !fish.power && !isDebris(fish.kind) && fish.kind !== 'shield' &&
        !(run.stage === 59 && fish.species === 'Jellyfish') && !(run.stage === 31 && !fish.species && fish.kind === 'minnow')
      if (isTargetFish && fish.y >= run.hookY && fish.y <= run.hookY + dy) {
        const crossing = dy > 0 ? (fish.y - run.hookY) / dy : 0
        const offset = run.hookX + dx * crossing - (oldX + (fish.x - oldX) * crossing)
        if (Math.abs(offset) < run.missGap) {
          run.missGap = Math.abs(offset)
          run.missHookX = run.hookX + dx * crossing
          run.missHookY = fish.y
          run.missSide = Math.sign(offset)
          run.missTargetDir = fish.speed !== 0 ? fish.direction : 0
        }
      }
      if (run.stage && !fish.species && !fish.visitor && catchTypes[fish.kind].points && run.hookY > fish.y + radius &&
        run.hookY < fish.y + radius + 6 && Math.abs(run.hookX - fish.x) < 58) scatterFish(fish, run.hookX, run.motion)
      const wp = bossWeakpointKind(run, fish)
      const tx0 = wp ? weakpointX(run, fish, oldX, oldDir) : oldX
      const tx1 = wp ? weakpointX(run, fish, fish.x, fish.direction) : fish.x
      const ty0 = wp ? weakpointY(run, fish, oldY) : oldY
      const ty1 = wp ? weakpointY(run, fish, fish.y) : fish.y
      const entry = hookEntry(run.hookX - tx0, (run.hookY - ty0) * run.waterScale, dx - (tx1 - tx0), (dy - (ty1 - ty0)) * run.waterScale, radius)
      const armorR = wp ? armorBodyRadius(run, fish) : 0
      const bx0 = armorR ? armorBodyX(run, fish, oldX, oldDir) : oldX
      const bx1 = armorR ? armorBodyX(run, fish, fish.x, fish.direction) : fish.x
      const armorEntry = armorR ? hookEntry(run.hookX - bx0, (run.hookY - oldY) * run.waterScale, dx - (bx1 - bx0), (dy - (fish.y - oldY)) * run.waterScale, armorR) : Infinity
      if (armorEntry < entry && armorEntry < first && (run.elapsed < run.limit || armorEntry < 1)) {
        first = armorEntry
        hooked = null
        armorHit = fish
        centred = false
      } else if (entry < first && (run.elapsed < run.limit || entry < 1)) {
        first = entry
        hooked = fish
        armorHit = null
        if (run.stage && !fish.visitor && !isGiant(fish.kind) && catchTypes[fish.kind].points) {
          centred = centredHit(run, run.hookX - tx0, (run.hookY - ty0) * run.waterScale,
            dx - (tx1 - tx0), (dy - (ty1 - ty0)) * run.waterScale, fishingRadius(fish, run.castElapsed))
        } else centred = false
      }
    }
  }
  if (run.phase === 'cast') {
    if (armorHit) {
      if (adventureRodId(run) === 6) {
        // Pirate Cannon shatters 1 armor layer with a 60 ms visual hold and reels in cleanly.
        run.magnet = false
        run.distance += (out - run.distance) * first
        run.armorBreakAt = run.motion
        run.armorBreakX = rodX + sin * run.distance
        run.armorBreakY = rodY + cos * run.distance
        run.biteStopMs = 60
        run.biteEffectMs = 0
        run.biteFlash = true
        run.caught = armorHit
        run.hookedAt = run.motion
        run.puffed = puffedAt(armorHit, run.castElapsed)
        if (isGiant(armorHit.kind)) startFight(run, armorHit)
        else run.phase = 'reel'
        return
      }
      run.magnet = false
      if (voyage) {
        voyage.powered = false
        voyage.errors++
      }
      run.distance += (out - run.distance) * first
      run.armorHits++
      run.armorAt = run.motion
      run.armorX = rodX + sin * run.distance
      run.armorY = rodY + cos * run.distance
      run.feedback = 'armor'
      run.feedbackAt = run.motion
      run.lastOutcome = 'armor'
      run.lastOutcomeAt = run.motion
      run.awarded = 0
      const penalty = armorPenaltyMs(run)
      if (penalty > 0) run.limit = Math.max(run.elapsed, run.limit - penalty)
      run.caught = null
      run.held = false
      run.phase = 'reel'
      run.hookX = run.armorX
      run.hookY = run.armorY
      if (run.elapsed >= run.limit) run.phase = 'done'
      return
    }
    if (hooked) {
      if (voyage) {
        voyage.contact = run.motion
        voyage.pending = hooked.species ? missionSide(run, hooked, run.motion, hooked.x) : 0
      }
      run.magnet = false
      if (hooked.power) {
        if (voyage) voyage.powered = false
        takePower(run, hooked)
        resetLine(run)
        run.phase = 'aim'
        return
      }
      const hazard = isDebris(hooked.kind) || (run.stage === 59 && hooked.species === 'Jellyfish') ||
        (run.stage === 31 && !hooked.species && hooked.kind === 'minnow')
      if (run.stage && hazard && blockHazard(run)) {
        if (voyage) voyage.powered = false
        hooked.readyAt = run.motion + 4500
        resetLine(run)
        run.phase = 'aim'
        return
      }
      if (voyage && hazard) voyage.errors++
      run.perfect = centred
      if (voyage && run.stage === 31 && !hooked.species && hooked.kind === 'minnow') {
        run.perfect = false
        run.statHazards++
        run.feedback = 'decoy'
        run.feedbackAt = run.motion
        if (run.combo > 0) run.streakBreaks++
        run.combo = 0
        hooked.readyAt = run.motion + 1700
        resetLine(run)
        run.phase = 'aim'
        return
      }
      if (hooked.species === 'Jellyfish') {
        if (run.stage === 59) {
          run.perfect = false
          run.statHazards++
          run.feedbackAt = run.motion
          run.feedback = 'sting'
          run.bombHits++
          if (run.combo > 0) run.streakBreaks++
          run.combo = 0
          run.limit = Math.max(run.elapsed, run.limit - 1500)
          run.phase = 'aim'
          resetLine(run)
        } else {
          // A camera flash registers at contact. The jellyfish stays underwater.
          finishCatch(run, hooked)
        }
        if (run.voyage) run.voyage.powered = false
        return
      }
      if (hooked.tool) {
        resetLine(run)
        useTool(run, hooked)
        return
      }
      if (hooked.kind === 'bomb' || hooked.kind === 'shield') {
        touchItem(run, hooked)
        return
      }
      run.distance += (out - run.distance) * first
      run.hookedAt = run.motion
      run.biteStopMs = isGiant(hooked.kind) ? 110 : 70
      run.biteEffectMs = 0
      run.biteFlash = true
      run.caught = hooked
      run.puffed = puffedAt(hooked, run.castElapsed)
      if (isGiant(hooked.kind)) {
        startFight(run, hooked)
      } else run.phase = 'reel'
    } else if (pinLocked && voyage && casting && rodY + out * cos >= pinFishLayerY) {
      const deflectDist = Math.min(out, Math.max(0, (pinFishLayerY - rodY) / cos))
      run.distance = deflectDist
      voyage.pinDeflected = true
      voyage.pinDeflectAt = run.motion
      voyage.pinDeflectX = rodX + sin * deflectDist
      voyage.pinDeflectY = rodY + cos * deflectDist
      voyage.pinDeflectDir = current(run.stage, run.motion) >= 0 ? 1 : -1
      voyage.powered = false
      run.lastCatchCredited = false
      run.phase = 'reel'
    } else {
      run.distance = out
      if (!casting || (!pinLocked && rodY + out * cos >= deepest) || out * cos >= fishingHeight - 10 - rodY - 0.01 || out * Math.abs(sin) >= 308.99) {
        if (adventureRodId(run) === 7 && !run.gullUTurnUsed && !run.recalled && !pinLocked) {
          run.gullUTurnUsed = true
          run.gullUTurnAt = run.motion
          run.gullUTurnX = Math.max(26, Math.min(614, rodX + sin * run.distance))
          run.gullUTurnY = rodY + cos * run.distance
        }
        run.phase = 'reel'
      }
    }
  } else if (run.phase === 'reel') {
    if (!run.caught && adventureRodId(run) === 7 && run.gullUTurnUsed && !run.gullScooped && !run.recalled && !voyage?.pinDeflected) {
      const gx = Math.max(26, Math.min(614, rodX + sin * run.distance))
      const gy = rodY + cos * run.distance
      for (let i = 0; i < run.fish.length; i++) {
        const fish = run.fish[i]
        if (fish.readyAt > run.motion || fish.power || fish.tool || isDebris(fish.kind) || fish.kind === 'shield' || isGiant(fish.kind) || !fishAvailable(run, fish, i)) continue
        const fy = fish.y
        if (Math.hypot(gx - fish.x, (gy - fy) * run.waterScale) <= fishingRadius(fish, run.motion) + 18) {
          run.caught = fish
          run.gullScooped = true
          run.hookedAt = run.motion
          run.biteStopMs = 50
          run.biteEffectMs = 0
          run.biteFlash = true
          run.puffed = puffedAt(fish, run.motion)
          break
        }
      }
    }
    const caught = run.caught
    const rodReel = adventureRodId(run) === 3 ? 1.18 : 1
    const pull = voyage?.pinDeflected ? 1.85 : (caught ? catchTypes[caught.kind].pull * (run.puffed ? 0.48 : 1) * (run.rod === 'motor' ? 1.25 : 1) : 0.92) * rodReel
    run.magnet = false
    if (run.stage) {
      // Ease into the return stroke. Larger catches fight against the reel.
      const resistance = caught && !caught.visitor ? 0.13 * Math.sin(run.motion / 85) : 0
      run.reelSpeed += (pull * (1 - resistance) - run.reelSpeed) * (caught ? 0.085 : 0.32)
    }
    run.distance = Math.max(0, run.distance - delta * (run.stage ? run.reelSpeed : pull) * (run.motion <= run.turboUntil ? 3 : run.elapsed < run.frenzyUntil ? 2 : 1))
    if (run.distance === 0) {
      if (run.feedback === 'armor') {
        run.phase = run.elapsed >= run.limit ? 'done' : 'aim'
      } else if (!caught && voyage?.pinDeflected) {
        voyage.pinDeflected = false
        run.recalled = false
        run.missReason = null
        run.phase = run.elapsed >= run.limit ? 'done' : 'aim'
      } else {
        run.feedbackAt = run.motion
        run.feedback = caught?.kind ?? 'miss'
        if (!caught) run.awarded = 0
        if (caught) finishCatch(run, caught)
        else if (run.practice) {
          if (!run.recalled) run.practiceMisses = (run.practiceMisses ?? 0) + 1
          run.recalled = false
          run.missReason = null
          run.started = false
          run.phase = 'aim'
        } else {
          if (run.recalled) {
            run.missReason = 'recalled'
            run.statRecalls++
          } else {
            run.statMisses++
            if (run.missGap < 95 && run.missTargetDir !== 0 && run.missSide !== 0) {
              if (run.missSide * run.missTargetDir > 0) {
                run.missReason = 'early'
                run.statEarly++
              } else {
                run.missReason = 'late'
                run.statLate++
              }
            } else run.missReason = 'wide'
          }
          run.recalled = false
          const v = run.voyage
          if (v?.tool === 'knot' && v.charges) {
            v.charges = 0
            v.saved = true
            run.clawGuard = false
            run.lostGrip = true
          } else if (run.stage && run.combo && run.clawGuard) {
            run.clawGuard = false
            if (v?.tool === 'knot') {
              v.saved = true
              v.charges = 0
            }
          } else if (!(run.stage && run.combo && blockHazard(run))) {
            if (v) v.errors++
            if (run.combo > 0) run.streakBreaks++
            run.combo = 0
            if (v?.tool === 'knot') {
              v.progress = 0
              v.saved = false
            }
          }
          run.phase = run.elapsed >= run.limit ? 'done' : 'aim'
        }
      }
    }
  }
  if (run.phase === 'aim') {
    if (run.voyage) run.voyage.powered = false
    if (run.holdAt !== undefined) {
      if (run.elapsed >= run.limit) {
        run.holdAt = undefined
        run.holdAngle = undefined
      } else if (run.motion - run.holdAt >= aimHoldMs) {
        run.holdAt = undefined
        run.holdAngle = undefined
        castFishing(run)
      } else if (run.holdAngle !== undefined) {
        run.angle = run.holdAngle
      }
    } else {
      const brake = aimStepScale(run, run.angle, run.motion - stepMs, run.elapsed)
      run.aimPhase += (run.started ? aimTime(previousElapsed + delta) - aimTime(previousElapsed) : delta * openingSpeed) * aimSpeed(run) * brake
      run.angle = aimAngle(run, run.aimPhase, run.elapsed)
    }
  }
  const swing = run.stage && run.phase === 'reel' && run.caught ? Math.sin(run.motion / 105) * Math.min(12, run.distance / 8) : 0
  run.hookX = rodX + sin * run.distance + swing
  run.hookY = rodY + cos * run.distance
  if (run.elapsed >= run.limit && (run.phase === 'aim' || (run.phase === 'reel' && !run.caught))) run.phase = 'done'
}

export function stepFishing(run: FishingRun, delta: number, clockDelta = delta) {
  run.carry += Math.max(0, delta)
  const clockScale = delta > 0 ? clockDelta / delta : 1
  while (run.carry >= stepMs && run.phase !== 'done') {
    run.carry -= stepMs
    updateFishing(run, stepMs, stepMs * clockScale)
    if (run.stage) {
      const noPins = run.stage === 30 && run.voyage?.pins === 0 && run.motion >= run.voyage.until && run.phase === 'aim'
      if (noPins || (pondStars(run) && run.phase !== 'celebrate') || (run.elapsed >= run.limit && run.phase !== 'celebrate' && (!run.caught || run.phase === 'fight'))) {
        run.phase = 'done'
        run.caught = null
        run.held = false
      }
    } else if (run.phase === 'aim' && run.started) updateSchool(run)
  }
}

export const bossFightPace = 0.65

export function fishingFramePace(run: FishingRun) {
  if (run.practice && run.practiceMisses === 2) return 0.65
  if (!run.stage || !pondStages[run.stage - 1]?.boss || run.phase !== 'fight') return 1
  const base = run.stage <= 16 ? 0.78
    : run.stage <= 40 ? 0.86
    : run.stage <= 72 ? 0.94
    : run.stage <= 96 ? 1
    : 1.06
  return run.endless ? Math.min(1.15, base * (run.endlessScale ?? 1)) : base
}

export function stepFishingFrame(run: FishingRun, delta: number, reduced = false) {
  let left = Math.max(0, delta)
  // Advance in real-time slices, stopping at the first simulation step that bites.
  // Carry stays in simulation units and is never charged during the freeze.
  run.biteFlash = run.biteEffectMs === 0 && (run.biteStopMs ?? 0) > 0
  while (left > 0) {
    if ((run.biteStopMs ?? 0) > 0) {
      if (reduced) {
        run.biteStopMs = 0
        run.biteFlash = true
      } else {
        const frozen = Math.min(left, run.biteStopMs!)
        run.biteStopMs! -= frozen
        run.biteEffectMs = (run.biteEffectMs ?? 0) + frozen
        left -= frozen
        if (!left) return
      }
    }
    const pace = fishingFramePace(run)
    const slice = Math.min(left, Math.max(.001, (stepMs - run.carry) / pace))
    if (run.biteEffectMs !== undefined) run.biteEffectMs += slice
    stepFishing(run, slice * pace, run.endless ? slice : slice * pace)
    left -= slice
    if (reduced && (run.biteStopMs ?? 0) > 0) run.biteStopMs = 0
  }
}

// Presentation only. Delays sample the same motion clock even after a dropped frame.
export function lineLoad(run: FishingRun, delay = 0): number {
  const now = run.motion - delay
  if (run.phase === 'celebrate' || run.feedback === 'escaped' && !run.caught) {
    const age = Math.max(0, now - run.feedbackAt)
    return Math.exp(-age / 145) * Math.cos(age / 52)
  }
  if (!run.caught) return 0
  if (run.phase === 'land') {
    const lift = Math.min(1, Math.max(0, (now - run.landAt) / 260))
    return .18 + .58 * lift * lift * (3 - 2 * lift)
  }
  if (run.phase !== 'fight') return .28 + .12 * Math.sin(now / 48)
  const age = Math.max(0, now - run.fightAt)
  const cue = fishingFightCue(run)
  if (cue === 'bite') return .38 + .85 * Math.sin(Math.min(Math.PI, age / 95))
  if (!run.held && run.releasedAt !== undefined && now >= run.releasedAt) {
    const free = now - run.releasedAt
    return .18 + (cue === 'release' ? .92 : .46) * Math.exp(-free / 175) * Math.cos(free / 57)
  }
  if (cue === 'release') return run.strained ? 1.24 : 1.08 + .12 * Math.sin(now / 32)
  const profile = fishPersonality(run, run.caught)
  const period = run.caught.kind === 'tuna' ? 66 : run.caught.kind === 'whale' ? 201 : Math.round(135 - 35 * profile.weight)
  const surge = Math.sin((now - run.beatAt) / period + run.beats)
  return (run.held ? .42 + .12 * profile.weight : .18) + .18 * (run.pullWeight ?? 0) + (.25 + .12 * profile.weight) * surge * surge + (bossWarning(run) ? .28 : 0)
}
