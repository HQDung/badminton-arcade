import { copyFor, defaultLocale, type Copy } from '../../../i18n'
import type { RallyState } from './rally'

// Use the awarded charge so stretched returns match the score and HUD.
export function returnAccent(state: { fireSmash: boolean; perfectCharge: number; clutchSave: boolean }) {
  return state.fireSmash ? 'fire' : state.clutchSave ? 'clutch' : state.perfectCharge > 0 ? 'perfect' : 'good'
}

export const nearMissFreezeMs = 150
export const perfectHitStopMs = 50
export const fireSmashHitStopMs = 60
export const cameraNudgeMs = 240
export const retryLockMs = 300
export const streakLightTier1 = 5
export const streakLightTier2 = 10

export function freezeRemaining(startedAt: number, now: number, duration: number, reducedMotion: boolean) {
  if (reducedMotion || now < startedAt) return 0
  return Math.max(0, duration - (now - startedAt))
}

export function nearMissFreezeRemaining(startedAt: number, now: number, reducedMotion: boolean) {
  return freezeRemaining(startedAt, now, nearMissFreezeMs, reducedMotion)
}

export function hitStopMs(fireSmash: boolean) {
  return fireSmash ? fireSmashHitStopMs : perfectHitStopMs
}

// Sine decay used for the small camera nudge on a Fire Smash or a miss.
export function cameraNudgeAt(age: number, duration = cameraNudgeMs) {
  if (!Number.isFinite(age) || age < 0 || age >= duration) return 0
  const fade = 1 - age / duration
  return Math.sin(age * 0.11) * fade * fade
}

export function rallyMusicLevel(streak: number) {
  if (!Number.isFinite(streak) || streak <= 0) return 0
  return Math.min(1, streak / streakLightTier2)
}

export function canTapRetry(finishedAt: number, now: number) {
  return now - finishedAt >= retryLockMs
}

export function streakSignTier(streak: number): 0 | 1 | 2 {
  if (streak >= streakLightTier2) return 2
  if (streak >= streakLightTier1) return 1
  return 0
}

export function scoreMultiplier(streak: number) {
  return streakSignTier(streak) + 1
}

export function streakTierLabel(streak: number, text: Copy = copyFor[defaultLocale]) {
  return text.rally.tier[streakSignTier(streak)]
}

export function isPressureRimActive(streak: number) {
  return streak >= streakLightTier2
}

export function shouldTriggerRecordFireworks(streak: number, previousBestStreak: number, alreadyCelebrated: boolean) {
  return !alreadyCelebrated && previousBestStreak > 0 && streak > previousBestStreak
}

export type OpponentTelegraph = {
  kind: 'drive' | 'lift' | 'standard'
  crouch: number
  lean: number
  swingOffset: number
  windupLift: number
}

export function opponentTelegraph(reply: RallyState['reply'], sinceLaunch: number): OpponentTelegraph {
  if (sinceLaunch < -560 || sinceLaunch > 90) {
    return { kind: 'standard', crouch: 0, lean: 0, swingOffset: 0, windupLift: 0 }
  }
  const phase = sinceLaunch <= 0 ? (sinceLaunch + 560) / 560 : sinceLaunch / 90
  // Both gestures meet the shared racket-contact pose before following through.
  const intensity = Math.sin(Math.PI * phase) ** 2
  if (reply === 'drive') {
    // Low compact crouch + aggressive forward lean + sharp flat snap
    return {
      kind: 'drive',
      crouch: -0.14 * intensity,
      lean: 0.24 * intensity,
      swingOffset: -0.18 * intensity,
      windupLift: -0.08 * intensity,
    }
  }
  if (reply === 'lift') {
    // Deep coil then upward scoop + back-leaning high swing
    return {
      kind: 'lift',
      crouch: -0.05 * intensity,
      lean: -0.18 * intensity,
      swingOffset: 0.22 * intensity,
      windupLift: 0.16 * intensity,
    }
  }
  return { kind: 'standard', crouch: 0, lean: 0, swingOffset: 0, windupLift: 0 }
}

// The reach peaks before the rival contacts the return and settles by the next feed.
export function quickCornerReach(progress: number, reducedMotion: boolean) {
  if (reducedMotion || progress <= 0 || progress >= 1) return 0
  return Math.sin(Math.PI * progress) * 0.3
}
