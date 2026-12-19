import type { Gear } from './fishingRods'
import { fishPersonality } from './fishPersonality'
import { powerAvailable, takePower, swimTime, type Power, type Slot } from './fishingPowers.hot'
import { needsRecast, preparePull, requiredPull, tickLine } from './voyageBoss.hot'
import { bossSwimX, pinDuration, current, missionSide, openTarget, recordCatch, swimX, swimY, useTool, type Voyage } from './voyage.hot'
import type { Tool } from './voyage'
import { pondCount, pondStages, pondStars, tugGoal, pullCount } from './pond.hot'
export const fishingWidth = 640
export const fishingHeight = 520
export const fishingGoal = 500
export const fishingTime = 45_000
export const waterline = 136
export const rodX = 320
export const rodY = 97
const stepMs = 10
const castSpeed = 0.42
export const lessonHoldMs = 1600
export const stumbleMs = 1800
export const impactMs = stumbleMs + 450
export const splashMs = impactMs + 1550
export const stealMs = 1500
export const rescueMs = 2500
export const dodgeMs = 1800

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
export type FestivalReturn = 'cheer' | 'splash'

export type FishingRun = {
  gear?: Gear
  slots: [Slot, Slot]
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
  guided: boolean
  pullWeight?: number
  releasedAt?: number
  settleAt?: number
  settleMs?: number
  settleX?: number
  settleY?: number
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
  recalled: boolean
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
  feedback: CatchKind | 'practice' | 'power' | 'decoy' | 'sting' | 'tool' | 'chest' | 'clock' | 'crab' | 'pearl' | 'miss' | 'splash' | 'escaped' | 'octopus' | 'lid' | null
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
export const tapMs = 5000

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
    if (run.stage === 92) voyage.side = 0
    preparePull(run)
  }
  run.strained = false
}

export function tapRadius(run: FishingRun, unit: number) {
  const boss = run.fish[0]
  return Math.max(44 * unit, 64) * hookRadius(run, boss, run.elapsed) / 36
}

// Offsets are measured from the boss in projected canvas coordinates.
// Keyboard and switch controls activate the same target without coordinates.
export function tapBoss(run: FishingRun, dx: number, dy: number, unit: number) {
  const v = run.voyage
  if (run.phase !== 'aim' || !v?.rehookUntil || run.motion < v.landingAt! ||
      run.motion >= v.rehookUntil || Math.hypot(dx, dy) > tapRadius(run, unit)) return false
  const boss = run.fish[0]
  run.angle = Math.atan2(boss.x - rodX, boss.y - rodY)
  run.distance = Math.hypot(boss.x - rodX, boss.y - rodY)
  run.hookX = boss.x
  run.hookY = boss.y
  run.hookedAt = run.motion
  run.caught = boss
  run.held = false
  startFight(run, boss)
  return true
}

export function castFishing(run: FishingRun) {
  if (run.voyage?.rehookUntil) return tapBoss(run, 0, 0, 1)
  if (run.phase !== 'aim' || run.elapsed >= run.limit) return false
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
  run.phase = 'cast'
  resetLine(run)
  run.recalled = false
  run.missReason = null
  run.missTargetDir = 0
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
  if (run.voyage?.marked === fish) radius += 9
  if (run.voyage?.rehookUntil && run.stage >= 68 && isGiant(fish.kind)) radius += 7
  const magnet = run.phase === 'cast' ? run.magnet : run.magnetCasts > 0
  if (magnet && !fish.visitor && catchTypes[fish.kind].points > 0 &&
      !(run.stage === 59 && fish.species === 'Jellyfish') && !(run.stage === 31 && !fish.species)) radius += 22
  return radius
}

function fishX(run: FishingRun, fish: Fish, motion: number) {
  const now = motion
  if (run.iceUntil && catchTypes[fish.kind].points && !fish.visitor) motion = swimTime(run, motion, isGiant(fish.kind))
  if (fish.species) {
    if (fish.kind === 'grouper') return bossSwimX(run, fish, motion)
    const x = swimX(fish, motion)
    if ((fish.luredUntil ?? 0) > now) return rodX + (x - rodX) * 0.45
    if (fish.species === 'Salmon' || fish.species === 'Seahorse' || fish.species === 'Flying Fish' || fish.species === 'Gale Mackerel' || fish.species === 'Sun Skipper' || run.stage === 67) {
      const v = run.voyage!
      const pinned = v.tool === 'pin' && v.until > now
      return x + 42 * current(run.stage, pinned ? v.until - (run.stage === 30 ? pinDuration : 4000) : motion)
    }
    return x
  }
  const age = motion - (fish.scatterAt ?? -Infinity)
  const scatter = age >= 0 && age < 780 ? 24 * Math.sin(age / 780 * Math.PI) * (fish.scatterSide ?? 0) : 0
  const dart = fish.kind === 'gold' && fish.speed ? 28 * Math.sin(motion * 0.004 + fish.offset) : 0
  return Math.max(12, Math.min(fishingWidth - 12, (fish.center ?? rodX) + fish.span * Math.sin(fish.offset + motion * 0.55 * fish.speed) + scatter + dart))
}

function castStride(run: FishingRun) {
  const v = run.voyage
  const fast = v?.tool === 'sinker' && (run.phase === 'cast' ? v.powered : v.charges > 0)
  return castSpeed * stepMs * (fast ? 1.3 : 1)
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
  if (run.stage === 1 && !run.started) return 0.75
  if (run.voyage) {
    const precision = pondStages[run.stage - 1].metric === 'perfect' || run.voyage.tool === 'pearl' && run.stage !== 46
    if (run.stage === 79 || run.stage === 75 || run.stage === 98 || run.stage === 82) return 0.62
    if (run.stage === 71 || run.stage === 87) return 0.72
    if (run.stage === 55) return 0.62
    if (run.stage >= 53 && pondStages[run.stage - 1].metric === 'combo') return 0.72
    return precision ? 0.65 : 0.86 + (run.stage - 17) * 0.003
  }
  if (pondStages[run.stage - 1]?.metric === 'combo') return 0.78
  return run.rod === 'precision' || pondStages[run.stage - 1]?.metric === 'perfect' ? 0.65 : 1
}

export function fishingLeadAngle(run: FishingRun, delay = 0) {
  const wait = Math.floor((delay + run.carry) / stepMs) * stepMs
  if (!wait) return run.angle
  const frozen = Math.min(wait, Math.max(0, run.pauseUntil - run.motion))
  const elapsed = run.elapsed + (run.started ? wait - frozen : 0)
  const advance = run.started ? aimTime(elapsed) - aimTime(run.elapsed) +
    frozen / stepMs * (aimTime(run.elapsed + stepMs) - aimTime(run.elapsed)) : wait * openingSpeed
  return aimAngle(run, run.aimPhase + advance * aimSpeed(run), elapsed)
}

// Distance from the target centre to the hook's path relative to the swimming fish.
function centredHit(run: FishingRun, x: number, y: number, vx: number, vy: number, radius: number) {
  return Math.abs(x * vy - y * vx) <= radius * (run.voyage && run.stage >= 41 ? 0.47 : 0.4) * Math.hypot(vx, vy)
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
  const limit = Math.min((fishingHeight - 10 - rodY) / vy, 309 / Math.max(0.01, Math.abs(vx)))
  const remaining = run.limit - elapsed + Math.max(0, frozen - wait)
  const stride = castStride(run)
  let first = Infinity
  let target = -1
  for (let i = 0; i < run.fish.length; i++) {
    const fish = run.fish[i]
    if (!unlocked(run, fish, start, elapsed) || (!run.stage && isGiant(fish.kind) && elapsed < 8000 && !run.count.minnow) ||
      (!run.stage && i === 7 && !run.lateSchool && elapsed < 30_000) || fish.readyAt > start) continue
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
      const entry = hookEntry(rodX + out * vx - x0, (y - y0) * run.waterScale, segment * vx - (x1 - x0), (segment * vy - (y1 - y0)) * run.waterScale, radius)
      if (entry < Infinity && j + entry < first && ((j + 1) * stepMs < remaining || entry < 1)) {
        target = !perfectOnly || (!(run.stage === 59 && fish.species === 'Jellyfish') && (run.stage !== 31 || !!fish.species) && !fish.visitor && !isGiant(fish.kind) && catchTypes[fish.kind].points > 0 && centredHit(run, rodX + out * vx - x0, (y - y0) * run.waterScale,
          segment * vx - (x1 - x0), (segment * vy - (y1 - y0)) * run.waterScale, fishingRadius(fish, elapsed))) ? i : -1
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
  return run.stage >= 68 ? 500 : run.stage >= 20 ? 600 : 700
}

export function fightCycle(run: FishingRun) {
  const cycle = originalCycle(run)
  return run.stage ? Math.max(cycle, releaseAt(run) + releaseWindow(run) + 300) : cycle
}

function firstRelease(run: FishingRun) {
  return run.stage === 4 && !run.beats
}

function graceMs(run: FishingRun) {
  if (!run.stage) return 200
  return releaseWindow(run) - (run.voyage?.heat === 100 ? 80 : 0)
}

export function fishingMeterPercent(run: FishingRun) {
  if (run.phase !== 'fight') return 0
  // The final tick is already red, so only earlier ticks can earn line.
  if (pondStages[run.stage - 1]?.boss) {
    return Math.max(0, Math.min(100, Math.floor(100 * run.beatPull / (releaseAt(run) - stepMs))))
  }
  if (run.guided || run.voyage) {
    const goal = run.voyage ? requiredPull(run) : lessonHoldMs
    return Math.min(100, Math.floor(100 * run.beatPull / goal))
  }
  return fishingLandingPercent(run)
}

export function bossWarning(run: FishingRun) {
  if (!run.stage || run.phase !== 'fight') return false
  const left = releaseAt(run) - (run.motion - run.beatAt)
  return left > 0 && left <= 400
}

export function releasePercent(run: FishingRun) {
  if (!run.stage || run.phase !== 'fight' || firstRelease(run)) return 100
  const age = run.motion - run.beatAt - releaseAt(run)
  return Math.max(0, Math.min(100, Math.ceil(100 * (1 - age / graceMs(run)))))
}

export function fishingFightCue(run: FishingRun) {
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
      run.statHazards++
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
    resetLine(run)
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
  if (fish.rare) {
    run.rareCaught = true
    fish.rare = false
    run.awarded += 150
  }
  run.score += run.awarded
  const afterCount = run.stage ? pondCount(run) : 0
  if (run.stage && !fish.visitor && !isGiant(fish.kind) && !isDebris(fish.kind)) {
    run.lastCatchCredited = afterCount > beforeCount
    if (!run.lastCatchCredited) run.statWrongTarget++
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
  resetLine(run)
}

function updateFight(run: FishingRun, delta: number) {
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
  if (!boundary && cue !== 'release' && run.held) {
    const takeupRate = run.rod === 'motor' ? 0.26 : 0.13
    const spent = Math.min(delta, run.slack / takeupRate)
    run.slack = Math.max(0, run.slack - spent * takeupRate)
    run.pulled += delta - spent
    run.beatPull += delta - spent
  }
  const red = age - releaseAt(run)
  if (run.stage && red >= 0 && !run.strained && !run.releaseGrade && !run.held) {
    const enough = run.beatPull >= (v ? requiredPull(run) : 200)
    run.releaseGrade = !enough ? 'short' : red > 0 && red - delta + run.lessonWait <= 250 ? 'perfect' : 'good'
  }
  if (!boundary && red >= graceMs(run) && run.held && !run.strained && !run.releaseGrade) {
    run.strained = true
    run.statBossLate++
    if (v) v.mistake = 'late'
    if (run.anchor) run.anchor = false
    else {
      if (run.stage === 52 && run.cleanBeats > 0) {
        if (v) v.mistake = 'claw'
        run.cleanBeats--
        run.pulled = Math.max(0, run.pulled - run.beatPull - 1000)
      }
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
  run.releaseGrade = null
  run.lessonWait = 0
  run.beats++
  run.beatAt += cycle
  const clean = !run.strained && run.beatPull >= (v ? requiredPull(run) : 200)
  if (clean) run.cleanBeats++
  if (!clean && !run.strained) run.statBossShort++
  if (v) {
    v.shortPull = !clean && !run.strained
    if (v.shortPull) v.mistake = 'short'
    if (!clean) v.errors++
  }
  run.beatPull = 0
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
    v.rehookUntil = v.landingAt + tapMs
    run.caught = null
    run.phase = 'aim'
    resetLine(run)
    if (run.stage === 92) v.side = fish.x < rodX ? 2 : 1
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

function updateFishing(run: FishingRun, delta: number) {
  const voyage = run.voyage
  if (voyage?.rehookUntil) {
    const boss = run.fish[0]
    const landing = voyage.landingAt!
    if (run.motion < landing) {
      // The transition advances animation time only, never the stage timer.
      run.motion += delta
      if (run.motion >= landing) boss.readyAt = 0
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
    }
  }
  const previousElapsed = run.elapsed
  const casting = run.phase === 'cast' && run.elapsed < run.limit
  run.motion += delta
  if (run.inkLeft) run.inkLeft = Math.max(0, run.inkLeft - delta)
  const paused = run.pauseUntil >= run.motion
  if (run.stage && run.started && !run.practice) {
    // Only charge the original rhythm against the stage and star clocks.
    const fighting = run.phase === 'fight'
    const age = run.motion - run.beatAt
    if (fighting && firstRelease(run) && run.held && !run.releaseGrade && age > releaseAt(run)) {
      run.beatAt += delta
      run.lessonWait += delta
    } else if (!paused && run.phase !== 'celebrate' && (!fighting || age <= originalCycle(run))) {
      run.elapsed = Math.min(run.limit, run.elapsed + delta)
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
    if (run.stage && run.tugs < tugGoal(run) && run.motion - run.feedbackAt >= stealMs + rescueMs) {
      run.limit = Math.max(run.elapsed, run.limit - 3000)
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
  for (let index = 0; index < run.fish.length; index++) {
    const fish = run.fish[index]
    if (!fishAvailable(run, fish, index) || fish === run.caught) continue
    if (run.phase === 'aim' && fish.readyAt <= run.motion) fish.readyAt = 0
    const oldY = fish.y
    if (fish.species) fish.y = swimY(fish, swimTime(run, run.motion, false))
    const oldX = fish.x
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
          run.missSide = Math.sign(offset)
          run.missTargetDir = fish.speed !== 0 ? fish.direction : 0
        }
      }
      if (run.stage && !fish.species && !fish.visitor && catchTypes[fish.kind].points && run.hookY > fish.y + radius &&
        run.hookY < fish.y + radius + 6 && Math.abs(run.hookX - fish.x) < 58) scatterFish(fish, run.hookX, run.motion)
      const entry = hookEntry(run.hookX - oldX, (run.hookY - oldY) * run.waterScale, dx - (fish.x - oldX), (dy - (fish.y - oldY)) * run.waterScale, radius)
      if (entry < first && (run.elapsed < run.limit || entry < 1)) {
        first = entry
        hooked = fish
        if (run.stage && !fish.visitor && !isGiant(fish.kind) && catchTypes[fish.kind].points) {
          centred = centredHit(run, run.hookX - oldX, (run.hookY - oldY) * run.waterScale,
            dx - (fish.x - oldX), (dy - (fish.y - oldY)) * run.waterScale, fishingRadius(fish, run.castElapsed))
        } else centred = false
      }
    }
  }
  if (run.phase === 'cast') {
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
      run.caught = hooked
      run.puffed = puffedAt(hooked, run.castElapsed)
      if (isGiant(hooked.kind)) {
        startFight(run, hooked)
      } else run.phase = 'reel'
    } else {
      run.distance = out
      if (!casting || rodY + out * cos >= deepest || out * cos >= fishingHeight - 10 - rodY - 0.01 || out * Math.abs(sin) >= 308.99) run.phase = 'reel'
    }
  } else if (run.phase === 'reel') {
    const caught = run.caught
    let pull = caught ? catchTypes[caught.kind].pull * (run.puffed ? 0.48 : 1) * (run.rod === 'motor' ? 1.25 : 1) : 0.92
    run.magnet = false
    if (run.stage) {
      // Ease into the return stroke. Larger catches fight against the reel.
      const resistance = caught && !caught.visitor ? 0.13 * Math.sin(run.motion / 85) : 0
      run.reelSpeed += (pull * (1 - resistance) - run.reelSpeed) * (caught ? 0.085 : 0.32)
    }
    run.distance = Math.max(0, run.distance - delta * (run.stage ? run.reelSpeed : pull) * (run.motion <= run.turboUntil ? 3 : run.elapsed < run.frenzyUntil ? 2 : 1))
    if (run.distance === 0) {
      run.feedbackAt = run.motion
      run.feedback = caught?.kind ?? 'miss'
      if (caught) finishCatch(run, caught)
      else if (run.practice) {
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
          run.lostGrip = true
        } else if (!(run.stage && run.combo && blockHazard(run))) {
          if (v) v.errors++
          run.combo = 0
          if (v?.tool === 'knot') v.progress = 0
        }
        run.phase = run.elapsed >= run.limit ? 'done' : 'aim'
      }
    }
  }
  if (run.phase === 'aim') {
    if (run.voyage) run.voyage.powered = false
    run.aimPhase += (run.started ? aimTime(previousElapsed + delta) - aimTime(previousElapsed) : delta * openingSpeed) * aimSpeed(run)
    run.angle = aimAngle(run, run.aimPhase, run.elapsed)
  }
  const swing = run.stage && run.phase === 'reel' && run.caught ? Math.sin(run.motion / 105) * Math.min(12, run.distance / 8) : 0
  run.hookX = rodX + sin * run.distance + swing
  run.hookY = rodY + cos * run.distance
  if (run.elapsed >= run.limit && (run.phase === 'aim' || (run.phase === 'reel' && !run.caught))) run.phase = 'done'
}

export function stepFishing(run: FishingRun, delta: number) {
  run.carry += Math.max(0, delta)
  while (run.carry >= stepMs && run.phase !== 'done') {
    run.carry -= stepMs
    updateFishing(run, stepMs)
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
