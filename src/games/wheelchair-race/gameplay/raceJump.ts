import { computeKiteSegment, type KiteSegment } from './raceKite.ts'
import { lanternRows, tailwindStrips, trickZones, wrappedDist } from './raceRules.ts'
import { rockObstacles, trackLength, type TrackPoint } from '../track/grandPrix.ts'

import { RACE_JUMP_TUNING } from './raceTuning.ts'
export { RACE_JUMP_TUNING } from './raceTuning.ts'

export type RaceJump = { active: boolean; gap: boolean; elapsed: number; trickAt: number; held: boolean; consumed: boolean; landingS: number }
export function createRaceJump(): RaceJump { return { active: false, gap: false, elapsed: 0, trickAt: -1, held: false, consumed: false, landingS: 0 } }
export function cancelRaceJump(jump: RaceJump): void { jump.active = false; jump.trickAt = -1 }
export function raceRampPositions(points: readonly TrackPoint[], kite: KiteSegment = computeKiteSegment(points)): number[] {
  const length = trackLength(points), rocks = rockObstacles(points), rows = lanternRows(points), strips = tailwindStrips(points)
  return trickZones(points).filter(zone => zone.label === 'crest' &&
    (zone.s < kite.gapStartS - 18 || zone.s > kite.gapEndS + 18) &&
    rocks.every(rock => Math.abs(wrappedDist(zone.s, rock.s, length)) > 12) &&
    rows.every(row => Math.abs(wrappedDist(zone.s, row.s, length)) > 12) &&
    strips.every(strip => Math.abs(wrappedDist(zone.s, strip.s, length)) > 12)).map(zone => zone.s)
}
/** Called only on an actual button transition; cancel never counts as a release. */
export function raceJumpButton(jump: RaceJump, held: boolean, cancel = false): boolean {
  if (cancel) { jump.held = false; jump.consumed = false; cancelRaceJump(jump); return false }
  const fresh = held && !jump.held
  jump.held = held
  if (!held) jump.consumed = false
  if (fresh && jump.active && jump.trickAt >= 0) jump.consumed = true
  if (!fresh || !jump.active || jump.trickAt >= 0 || jump.elapsed > RACE_JUMP_TUNING.inputWindowSec) return false
  jump.trickAt = jump.elapsed
  jump.consumed = true
  return true
}
/** Returns true exactly once for a successful trick landing. */
export function stepRaceJump(jump: RaceJump, previous: number, current: number, speed: number, dt: number,
  length: number, ramps: readonly number[], kite: KiteSegment, gapEnabled: boolean, invalid: boolean): boolean {
  if (invalid) { cancelRaceJump(jump); return false }
  if (!jump.active && previous >= 0 && current > previous && speed >= RACE_JUMP_TUNING.minSpeed) {
    const lap = Math.floor(previous / length), start = lap * length
    const gapLip = start + kite.gapStartS
    if (gapEnabled && previous < gapLip && current >= gapLip) {
      jump.active = true; jump.gap = true; jump.elapsed = 0; jump.trickAt = -1; jump.landingS = start + kite.gapEndS
    } else {
      for (const ramp of ramps) {
        const lip = start + ramp
        if (previous < lip && current >= lip) { jump.active = true; jump.gap = false; jump.elapsed = 0; jump.trickAt = -1; jump.landingS = lip; break }
      }
    }
  }
  if (!jump.active) return false
  jump.elapsed += Math.max(0, dt)
  if ((jump.gap && current >= jump.landingS && current > previous) || (!jump.gap && jump.elapsed >= RACE_JUMP_TUNING.smallFlightSec)) {
    const reward = jump.trickAt >= 0 && jump.elapsed - jump.trickAt >= RACE_JUMP_TUNING.spinSec
    cancelRaceJump(jump)
    return reward
  }
  return false
}
export function raceJumpLift(jump: RaceJump): number {
  return jump.active && !jump.gap ? RACE_JUMP_TUNING.smallHeight * Math.sin(Math.PI * Math.min(1, jump.elapsed / RACE_JUMP_TUNING.smallFlightSec)) : 0
}
export function raceJumpSpin(jump: RaceJump): number {
  if (!jump.active || jump.trickAt < 0) return 0
  return Math.PI * 2 * Math.min(1, Math.max(0, (jump.elapsed - jump.trickAt) / RACE_JUMP_TUNING.spinSec))
}
