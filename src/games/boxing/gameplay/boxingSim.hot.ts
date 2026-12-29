// Zero-allocation fixed-timestep simulation for "Đấm vào mồm" (Jawbreaker Ring).
// Enforced by src/hot.test.ts: no allocations inside any function.
import {
  AIR_DRAG,
  BASE_DAZE_GAIN,
  BASE_IMPULSE,
  CANVAS_FRICTION,
  DASH_ACTIVE_SEC,
  DASH_COOLDOWN,
  DASH_SPEED,
  FIGHTER_RADIUS,
  GRAVITY,
  HEAVY_DAZE_BONUS,
  HEAVY_IMPULSE_BONUS,
  MAX_CHARGE_SEC,
  MAX_DAZE,
  MAX_MOVE_SPEED,
  MOVE_ACCEL,
  PUNCH_ACTIVE_SEC,
  PUNCH_ARC_COS,
  PUNCH_COOLDOWN,
  PUNCH_RANGE,
  RING_HALF,
  ROPE_BREAK_SPEED,
  ROPE_BREAK_Y,
  SUDDEN_DEATH_SEC,
  type BoxingFighter,
  type BoxingMatch,
} from './boxingRules.ts'

function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v
}

function resolvePunch(match: BoxingMatch, attackerIdx: number, chargeRatio: number): void {
  const attacker = match.fighters[attackerIdx]
  const fx = Math.sin(attacker.yaw)
  const fz = Math.cos(attacker.yaw)
  const lunge = 1.5 + chargeRatio * 1.8
  attacker.vx += fx * lunge
  attacker.vz += fz * lunge

  const suddenMult = match.suddenDeath ? 1.5 : 1
  const dazeMult = match.suddenDeath ? 1.35 : 1
  const count = match.fighters.length

  for (let j = 0; j < count; j++) {
    if (j === attackerIdx) continue
    const target = match.fighters[j]
    if (!target.alive) continue
    // Brief i-frames during active dash
    if (target.dashActiveSec > 0.04) continue

    const dx = target.x - attacker.x
    const dz = target.z - attacker.z
    const distSq = dx * dx + dz * dz
    const maxDist = PUNCH_RANGE + chargeRatio * 0.35
    if (distSq > maxDist * maxDist || distSq < 0.0001) continue

    const dist = Math.sqrt(distSq)
    const nx = dx / dist
    const nz = dz / dist
    const dot = nx * fx + nz * fz
    if (dot < PUNCH_ARC_COS) continue

    // Smash-style escalating Daze knockback: low-Daze jabs bounce off ropes,
    // high-Daze hits & charged haymakers launch opponents over the ropes.
    const dazeGain = (BASE_DAZE_GAIN + chargeRatio * HEAVY_DAZE_BONUS) * dazeMult
    target.daze = Math.min(MAX_DAZE, target.daze + dazeGain)
    const knockScale = 1 + target.daze / 95
    const impulse = (BASE_IMPULSE + chargeRatio * HEAVY_IMPULSE_BONUS) * knockScale * suddenMult

    target.vx = nx * impulse
    target.vz = nz * impulse
    target.vy = 1.6 + chargeRatio * 2.8 + (target.daze / 140) * 2.4
    target.stunSec = 0.2 + chargeRatio * 0.24 + Math.min(0.28, target.daze / 480)
    target.hitFlashSec = 0.22
    target.chargeSec = 0
    target.lastAttacker = attackerIdx
    attacker.hitsLanded += 1

    if (impulse > match.lastHitPower) {
      match.lastHitPower = impulse
      match.lastHitTarget = j
      match.lastHitAttacker = attackerIdx
    }
  }
}

function stepFighter(match: BoxingMatch, idx: number, dt: number): void {
  const f = match.fighters[idx]
  if (f.hitFlashSec > 0) f.hitFlashSec = Math.max(0, f.hitFlashSec - dt)
  if (f.punchCooldownSec > 0) f.punchCooldownSec = Math.max(0, f.punchCooldownSec - dt)
  if (f.punchActiveSec > 0) f.punchActiveSec = Math.max(0, f.punchActiveSec - dt)
  if (f.dashCooldownSec > 0) f.dashCooldownSec = Math.max(0, f.dashCooldownSec - dt)
  if (f.dashActiveSec > 0) f.dashActiveSec = Math.max(0, f.dashActiveSec - dt)

  if (!f.alive) {
    // Eliminated fighters fall off the apron and settle on the floor below (-0.9 m)
    if (f.y > -0.9) {
      f.vy -= GRAVITY * dt
      f.x += f.vx * dt
      f.z += f.vz * dt
      f.y += f.vy * dt
      f.vx *= Math.max(0, 1 - AIR_DRAG * dt)
      f.vz *= Math.max(0, 1 - AIR_DRAG * dt)
      if (f.y < -0.9) {
        f.y = -0.9
        f.vy = 0
        f.vx *= 0.25
        f.vz *= 0.25
      }
    }
    return
  }

  const stunned = f.stunSec > 0
  if (stunned) f.stunSec = Math.max(0, f.stunSec - dt)

  // Normalize movement input
  let ix = f.inputX
  let iz = f.inputZ
  const ilen = Math.hypot(ix, iz)
  if (ilen > 1) {
    ix /= ilen
    iz /= ilen
  }

  // Movement & facing
  if (!stunned) {
    if (ilen > 0.08) {
      f.yaw = Math.atan2(ix, iz)
    }

    // Dash trigger
    if (f.inputDash && f.dashCooldownSec <= 0) {
      const dx = ilen > 0.08 ? ix : Math.sin(f.yaw)
      const dz = ilen > 0.08 ? iz : Math.cos(f.yaw)
      f.vx = dx * DASH_SPEED
      f.vz = dz * DASH_SPEED
      f.dashActiveSec = DASH_ACTIVE_SEC
      f.dashCooldownSec = DASH_COOLDOWN
      f.chargeSec = 0
    }

    // Charge / release punch
    if (f.inputPunchHeld && f.punchCooldownSec <= 0) {
      f.chargeSec = Math.min(MAX_CHARGE_SEC, f.chargeSec + dt)
    } else if (f.prevPunchHeld && !f.inputPunchHeld && f.punchCooldownSec <= 0) {
      const ratio = clamp(f.chargeSec / MAX_CHARGE_SEC, 0, 1)
      f.chargeSec = 0
      f.punchChargeUsed = ratio
      f.punchActiveSec = PUNCH_ACTIVE_SEC
      f.punchCooldownSec = PUNCH_COOLDOWN + ratio * 0.24
      resolvePunch(match, idx, ratio)
    } else if (!f.inputPunchHeld) {
      f.chargeSec = 0
    }

    // Walk acceleration (slower while charging a haymaker)
    const speedCap = f.chargeSec > 0.1 ? MAX_MOVE_SPEED * 0.52 : MAX_MOVE_SPEED
    if (f.dashActiveSec <= 0 && ilen > 0.05) {
      f.vx += ix * MOVE_ACCEL * dt
      f.vz += iz * MOVE_ACCEL * dt
      const spd = Math.hypot(f.vx, f.vz)
      if (spd > speedCap && f.y <= 0.01) {
        // Gently damp toward speedCap without erasing knockback instantaneously
        const keep = speedCap + (spd - speedCap) * Math.max(0, 1 - 6 * dt)
        const s = keep / spd
        f.vx *= s
        f.vz *= s
      }
    }
  } else {
    f.chargeSec = 0
  }

  f.prevPunchHeld = f.inputPunchHeld
  f.inputDash = false

  // Integrate position & vertical arc
  const drag = f.y > 0.01 ? AIR_DRAG : CANVAS_FRICTION
  const frictionFactor = Math.max(0, 1 - drag * dt)
  if (f.dashActiveSec <= 0 && (stunned || ilen <= 0.05 || f.y > 0.01)) {
    f.vx *= frictionFactor
    f.vz *= frictionFactor
  }

  f.x += f.vx * dt
  f.z += f.vz * dt
  if (f.y > 0 || f.vy > 0) {
    f.vy -= GRAVITY * dt
    f.y += f.vy * dt
    if (f.y < 0 && Math.abs(f.x) <= RING_HALF && Math.abs(f.z) <= RING_HALF) {
      f.y = 0
      f.vy = 0
    }
  }

  // Rope check: light touches and low-Daze jabs bounce off the ropes;
  // high-impulse launches fly OVER the ropes for a Ring-Out KO!
  const edgeLimit = RING_HALF - FIGHTER_RADIUS * 0.5
  const overX = Math.abs(f.x) > edgeLimit
  const overZ = Math.abs(f.z) > edgeLimit
  if (overX || overZ) {
    const speed = Math.hypot(f.vx, f.vz)
    const launched = speed >= ROPE_BREAK_SPEED || f.y >= ROPE_BREAK_Y
    if (!launched) {
      // Elastic rope bounce saves low-Daze fighters and rebounds them inward
      if (overX) {
        f.x = f.x > 0 ? edgeLimit : -edgeLimit
        f.vx = -f.vx * 0.48
      }
      if (overZ) {
        f.z = f.z > 0 ? edgeLimit : -edgeLimit
        f.vz = -f.vz * 0.48
      }
    } else if (Math.abs(f.x) > RING_HALF + 0.4 || Math.abs(f.z) > RING_HALF + 0.4) {
      // RING-OUT ELIMINATION!
      f.alive = false
      f.eliminatedAtSec = match.elapsedSec
      match.lastKoVictim = idx
      match.lastKoAttacker = f.lastAttacker
      if (f.lastAttacker >= 0 && f.lastAttacker < match.fighters.length) {
        match.fighters[f.lastAttacker].kos += 1
      }
    }
  }
}

function separateFighters(fighters: BoxingFighter[]): void {
  const n = fighters.length
  const minDist = FIGHTER_RADIUS * 2
  const minDistSq = minDist * minDist
  for (let i = 0; i < n; i++) {
    const a = fighters[i]
    if (!a.alive) continue
    for (let j = i + 1; j < n; j++) {
      const b = fighters[j]
      if (!b.alive) continue
      const dx = b.x - a.x
      const dz = b.z - a.z
      const dSq = dx * dx + dz * dz
      if (dSq >= minDistSq || dSq < 0.00001) continue
      const d = Math.sqrt(dSq)
      const push = (minDist - d) * 0.5
      const nx = dx / d
      const nz = dz / d
      a.x -= nx * push
      a.z -= nz * push
      b.x += nx * push
      b.z += nz * push
    }
  }
}

/** Advances the boxing match by one fixed timestep (`dt`, typically 1/60s). Zero allocations. */
export function stepBoxingTick(match: BoxingMatch, dt: number): void {
  match.lastKoVictim = -1
  match.lastKoAttacker = -1
  match.lastHitPower = 0
  match.lastHitTarget = -1
  match.lastHitAttacker = -1

  if (match.phase === 'finished') {
    for (let i = 0; i < match.fighters.length; i++) {
      if (!match.fighters[i].alive) stepFighter(match, i, dt)
    }
    return
  }

  if (match.phase === 'countdown') {
    match.countdownSec = Math.max(0, match.countdownSec - dt)
    if (match.countdownSec <= 0) {
      match.phase = 'fighting'
    }
    return
  }

  match.tick += 1
  match.elapsedSec += dt
  if (!match.suddenDeath && match.elapsedSec >= SUDDEN_DEATH_SEC) {
    match.suddenDeath = true
  }

  const count = match.fighters.length
  for (let i = 0; i < count; i++) {
    stepFighter(match, i, dt)
  }
  separateFighters(match.fighters)

  // Check last survivor
  let alive = 0
  let lastAlive = -1
  for (let i = 0; i < count; i++) {
    if (match.fighters[i].alive) {
      alive += 1
      lastAlive = i
    }
  }
  if (alive <= 1) {
    match.phase = 'finished'
    match.winnerIndex = lastAlive
  }
}
