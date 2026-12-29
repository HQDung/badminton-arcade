// Deterministic bot AI for "Đấm vào mồm" (Jawbreaker Ring).
// Mutates fighter input slots in place. No DOM or Babylon.
import { PUNCH_RANGE, RING_HALF, type BoxingDifficulty, type BoxingMatch } from './boxingRules.ts'

function nextRand(match: BoxingMatch): number {
  // Mulberry-style LCG step, deterministic per tick
  match.seed = (Math.imul(match.seed, 1664525) + 1013904223) >>> 0
  return match.seed / 4294967296
}

const aggressionByDiff: Record<BoxingDifficulty, number> = {
  chill: 0.45,
  brawl: 0.72,
  pro: 0.94,
}

const chargeChanceByDiff: Record<BoxingDifficulty, number> = {
  chill: 0.18,
  brawl: 0.38,
  pro: 0.56,
}

/** Writes AI steering/punch/dash inputs into every alive bot fighter in `match`. */
export function stepBoxingBots(match: BoxingMatch): void {
  if (match.phase !== 'fighting') return
  const count = match.fighters.length
  const agg = aggressionByDiff[match.difficulty]
  const chargeChance = chargeChanceByDiff[match.difficulty]

  for (let i = 0; i < count; i++) {
    const bot = match.fighters[i]
    if (!bot.bot || !bot.alive) continue

    // 1. Pick best target (nearest alive foe, biased toward higher daze or closer to edge)
    let targetIdx = -1
    let bestScore = Infinity
    for (let j = 0; j < count; j++) {
      if (j === i) continue
      const foe = match.fighters[j]
      if (!foe.alive) continue
      const d = Math.hypot(foe.x - bot.x, foe.z - bot.z)
      const foeEdge = RING_HALF - Math.max(Math.abs(foe.x), Math.abs(foe.z))
      const score = d - foe.daze * 0.012 - Math.max(0, 2 - foeEdge) * 0.6
      if (score < bestScore) {
        bestScore = score
        targetIdx = j
      }
    }

    if (targetIdx < 0) {
      bot.inputX = 0
      bot.inputZ = 0
      bot.inputPunchHeld = false
      bot.inputDash = false
      continue
    }

    const foe = match.fighters[targetIdx]
    const dx = foe.x - bot.x
    const dz = foe.z - bot.z
    const dist = Math.hypot(dx, dz) || 1
    const nx = dx / dist
    const nz = dz / dist

    // 2. Edge survival: retreat toward centre when close to the ropes unless we have a finishing punch lined up
    const edgeDist = RING_HALF - Math.max(Math.abs(bot.x), Math.abs(bot.z))
    if (edgeDist < 1.1 && (bot.daze >= 50 || dist > PUNCH_RANGE)) {
      const toCenterLen = Math.hypot(bot.x, bot.z) || 1
      bot.inputX = -bot.x / toCenterLen
      bot.inputZ = -bot.z / toCenterLen
      bot.inputPunchHeld = false
      bot.inputDash = edgeDist < 0.7 && bot.dashCooldownSec <= 0 && nextRand(match) < agg * 0.5
      continue
    }

    // Dodge if foe is charging a haymaker right in front of us
    const foeChargingNear = foe.chargeSec > 0.25 && dist < PUNCH_RANGE + 0.5
    if (foeChargingNear && bot.dashCooldownSec <= 0 && nextRand(match) < agg * 0.35) {
      // Sidestep perpendicular toward center
      bot.inputX = -nz
      bot.inputZ = nx
      bot.inputDash = true
      bot.inputPunchHeld = false
      continue
    }

    // Approach target with slight strafe
    const desiredDist = PUNCH_RANGE * 0.72
    if (dist > desiredDist) {
      bot.inputX = nx
      bot.inputZ = nz
    } else {
      // Face target while circling slightly
      bot.inputX = nx * 0.35
      bot.inputZ = nz * 0.35
    }

    // Punch / Charge decision (deliberate boxing cadence, not spam)
    if (bot.chargeSec > 0) {
      const releaseAt = 0.38 + (foe.daze > 60 ? 0.34 : 0.1)
      bot.inputPunchHeld = bot.chargeSec < releaseAt && dist < PUNCH_RANGE + 0.65
    } else if (dist <= PUNCH_RANGE && bot.punchCooldownSec <= 0) {
      if (nextRand(match) < agg * 0.11) {
        // Start a jab or a charged haymaker
        bot.inputPunchHeld = true
        if (nextRand(match) >= chargeChance) {
          // Quick jab: release next tick
          bot.chargeSec = 0.01
        }
      }
    } else {
      bot.inputPunchHeld = false
    }
    bot.inputDash = false
  }
}
