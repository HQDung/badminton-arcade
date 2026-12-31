// The dam above the flooded park has burst (the level with `dam`): after each rush but the last the water comes
// one step nearer to the gate and swallows the ground there. Two mounds with a place to hold on each stay dry.
// Only numbers, in world metres. No DOM or Babylon.
import { laterMaps } from './otherMaps.ts'
import type { Point } from './walkmap'

/** Where the water ends after each rise, counted like every z over there: the gate is at 0. */
export const floodEnds = [-50, -36, -22] as const
/** Seconds the ground to go under is lit before the water comes. */
export const floodWarn = 12
/** The mounds: round the two places furthest from the gate. */
export const mounds: readonly Point[] = laterMaps[3].areas.filter(({ id }) => id !== 'hall').map(({ lamp }) => lamp)
export const moundWide = 4.5, moundHigh = 0.1
/** The far end of the water: the foot of the dam. */
export const damFoot = -78

export function onMound(x: number, z: number) {
  for (let i = 0; i < mounds.length; i++) if ((x - mounds[i].x) * (x - mounds[i].x) + (z - mounds[i].z) * (z - mounds[i].z) < moundWide * moundWide) return true
  return false
}
/** Whether this ground lies under water once it has risen so many times. */
export const drowned = (x: number, z: number, risen: number) => risen > 0 && z < floodEnds[Math.min(risen, floodEnds.length) - 1] && !onMound(x, z)
