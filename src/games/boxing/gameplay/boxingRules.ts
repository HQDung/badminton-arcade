// Pure deterministic rules and state types for "Đấm vào mồm" (Jawbreaker Ring).
// Shared by solo play and the authoritative multiplayer room server. No DOM or Babylon.

export const BOXING_MIN_FIGHTERS = 2
export const BOXING_MAX_FIGHTERS = 6
export const BOXING_DEFAULT_FIGHTERS = 4
export const BOXING_TICK_HZ = 60
export const BOXING_DT = 1 / BOXING_TICK_HZ

// Match arena is a spacious 17 m x 17 m boxing ring (half = 8.5 m) so 2-6
// fighters have room to footwork, dodge, and build Daze before ring-outs.
export const RING_HALF = 8.5
export const FIGHTER_RADIUS = 0.46
export const MOVE_ACCEL = 18
export const MAX_MOVE_SPEED = 3.85
export const CANVAS_FRICTION = 7.2
export const AIR_DRAG = 1.05
export const GRAVITY = 22

export const PUNCH_RANGE = 2.05
export const PUNCH_ARC_COS = 0.25 // ~75 deg half-cone
export const PUNCH_COOLDOWN = 0.56
export const PUNCH_ACTIVE_SEC = 0.22
export const MAX_CHARGE_SEC = 0.95
export const BASE_IMPULSE = 4.6
export const HEAVY_IMPULSE_BONUS = 5.6
export const BASE_DAZE_GAIN = 13
export const HEAVY_DAZE_BONUS = 20
export const MAX_DAZE = 300
export const ROPE_BREAK_SPEED = 8.4
export const ROPE_BREAK_Y = 1.2
export const DASH_SPEED = 8.4
export const DASH_ACTIVE_SEC = 0.18
export const DASH_COOLDOWN = 2.1
export const SUDDEN_DEATH_SEC = 65
export const COUNTDOWN_SEC = 3

export type BoxingDifficulty = 'chill' | 'brawl' | 'pro'

export type FighterInput = {
  moveX: number
  moveZ: number
  /** Held state of the punch/charge button. Release triggers a punch (jab if quick, haymaker if held). */
  punchHeld: boolean
  /** Edge-triggered dash request. */
  dash: boolean
}

export type BoxingFighter = {
  id: string
  name: string
  color: string
  look?: string | null
  bot: boolean
  x: number
  y: number
  z: number
  vx: number
  vy: number
  vz: number
  yaw: number
  daze: number
  alive: boolean
  eliminatedAtSec: number
  stunSec: number
  punchCooldownSec: number
  punchActiveSec: number
  punchChargeUsed: number
  chargeSec: number
  prevPunchHeld: boolean
  dashCooldownSec: number
  dashActiveSec: number
  hitFlashSec: number
  kos: number
  hitsLanded: number
  lastAttacker: number
  /** Reusable input slot so per-tick stepping never allocates. */
  inputX: number
  inputZ: number
  inputPunchHeld: boolean
  inputDash: boolean
}

export type BoxingPhase = 'countdown' | 'fighting' | 'finished'

export type BoxingMatch = {
  phase: BoxingPhase
  countdownSec: number
  elapsedSec: number
  tick: number
  suddenDeath: boolean
  winnerIndex: number
  /** Index of fighter eliminated on the most recent tick (-1 if none), for audio/HUD hooks. */
  lastKoVictim: number
  lastKoAttacker: number
  /** Highest hit impulse landed this tick (0 if none), for hitstop/shake/audio. */
  lastHitPower: number
  lastHitTarget: number
  lastHitAttacker: number
  difficulty: BoxingDifficulty
  seed: number
  fighters: BoxingFighter[]
}

export const FIGHTER_PALETTE: readonly string[] = [
  '#d93b3b', // crimson
  '#2d7cd6', // cobalt
  '#e09a24', // gold
  '#2ea36b', // emerald
  '#8c4dd6', // violet
  '#e05a8f', // rose
]

export const BOT_NAMES: readonly string[] = [
  'Tý Đấm',
  'Bắp Cải',
  'Sấm Sét',
  'Mèo Lì',
  'Gấu Trâu',
  'Hổ Báo',
]

export type FighterSeed = {
  id: string
  name: string
  bot: boolean
  color?: string
  look?: string | null
}

/** Deterministic circular spawn layout inside the ring, facing inward. */
export function createBoxingMatch(
  roster: readonly FighterSeed[],
  difficulty: BoxingDifficulty = 'brawl',
  seed = 73129,
): BoxingMatch {
  const count = Math.max(BOXING_MIN_FIGHTERS, Math.min(BOXING_MAX_FIGHTERS, roster.length))
  const spawnRadius = Math.min(RING_HALF - 2.2, 4.2 + count * 0.42)
  const fighters: BoxingFighter[] = []
  for (let i = 0; i < count; i++) {
    const entry = roster[i]
    const angle = (i / count) * Math.PI * 2 - Math.PI / 2
    const x = Math.cos(angle) * spawnRadius
    const z = Math.sin(angle) * spawnRadius
    const yaw = Math.atan2(-x, -z)
    fighters.push({
      id: entry.id,
      name: entry.name,
      color: entry.color ?? FIGHTER_PALETTE[i % FIGHTER_PALETTE.length],
      look: entry.look ?? null,
      bot: entry.bot,
      x,
      y: 0,
      z,
      vx: 0,
      vy: 0,
      vz: 0,
      yaw,
      daze: 0,
      alive: true,
      eliminatedAtSec: -1,
      stunSec: 0,
      punchCooldownSec: 0,
      punchActiveSec: 0,
      punchChargeUsed: 0,
      chargeSec: 0,
      prevPunchHeld: false,
      dashCooldownSec: 0,
      dashActiveSec: 0,
      hitFlashSec: 0,
      kos: 0,
      hitsLanded: 0,
      lastAttacker: -1,
      inputX: 0,
      inputZ: 0,
      inputPunchHeld: false,
      inputDash: false,
    })
  }
  return {
    phase: 'countdown',
    countdownSec: COUNTDOWN_SEC,
    elapsedSec: 0,
    tick: 0,
    suddenDeath: false,
    winnerIndex: -1,
    lastKoVictim: -1,
    lastKoAttacker: -1,
    lastHitPower: 0,
    lastHitTarget: -1,
    lastHitAttacker: -1,
    difficulty,
    seed: seed >>> 0,
    fighters,
  }
}

export function createSoloRoster(
  playerName: string,
  totalFighters: number,
  playerLook?: string | null,
): FighterSeed[] {
  const count = Math.max(BOXING_MIN_FIGHTERS, Math.min(BOXING_MAX_FIGHTERS, totalFighters))
  const list: FighterSeed[] = [
    { id: 'player', name: playerName || 'You', bot: false, color: FIGHTER_PALETTE[0], look: playerLook ?? null },
  ]
  for (let i = 1; i < count; i++) {
    list.push({
      id: `bot-${i}`,
      name: BOT_NAMES[(i - 1) % BOT_NAMES.length],
      bot: true,
      color: FIGHTER_PALETTE[i % FIGHTER_PALETTE.length],
    })
  }
  return list
}

export function aliveCount(match: BoxingMatch): number {
  let n = 0
  for (let i = 0; i < match.fighters.length; i++) if (match.fighters[i].alive) n++
  return n
}

export function boxingRewardXu(won: boolean, kos: number, totalFighters: number): number {
  const base = won ? 30 + totalFighters * 5 : 10
  return base + kos * 8
}
