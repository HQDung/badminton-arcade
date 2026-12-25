import type { Timing } from './game'
import { smoothStep } from './highlight'
import type { Smash } from './highlight'

export const baseZ = 4.84
export const readyHipHeight = 0.945
export const jumpLandAt = 175
export const recoverBy = 740

// Coordinates in the racket's grip frame. Both renderers use the same grip and string centre.
export const gripFromWrist = [0.035, 0.043, 0.015] as const
export const megaRacketFace = [0, 0.63, 0.0065] as const
export const faceFromGrip = [0, 0.452, 0.0065] as const

export const phaseBetween = (age: number, start: number, end: number) => smoothStep((age - start) / (end - start))
export const travelWeight = (age: number, window: number) => phaseBetween(age, -window - 540, -window - 55)

export function strokePhases(beforeContact: number, window: number, sinceShot: number, timing?: Timing, smash?: Smash) {
  const swingStarted = timing !== undefined && timing !== 'miss'
  const hit = timing === 'hit'
  const impactTime = beforeContact - sinceShot
  const load = hit ? phaseBetween(impactTime, -window - 345, -window + 20) : 0
  const recover = swingStarted ? phaseBetween(sinceShot, 170, recoverBy) : 0
  const swing = swingStarted ? phaseBetween(sinceShot, 0, 132) : 0
  const jumpAtStrike = hit && smash === 'jump'
    ? phaseBetween(impactTime, -105, 10) * (1 - phaseBetween(impactTime, 40, jumpLandAt))
    : 0
  const jump = jumpAtStrike * (1 - phaseBetween(sinceShot, 15, jumpLandAt))
  return { impactTime, load, recover, swing, jump, jumpAtStrike }
}
