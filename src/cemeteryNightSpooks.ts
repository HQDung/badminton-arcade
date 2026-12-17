// Pure rules for the night's ghosts and grave reactions: where the wanderers
// drift and when they fade, which way a portrait looks, how a soul rises from
// its mound, how fast a chaser comes. No Babylon or DOM imports.
import { cemeteryNightGraves, nightSmokeRadius, type GraveStep } from './cemeteryNight'
import { cemeteryZone } from './walkmap'

// One reaction per night grave (the biters lunge in city.ts's shade loop).
export type GraveReaction = 'watcher' | 'biter' | 'riser'
export const graveReactions: readonly GraveReaction[] = ['watcher', 'biter', 'riser', 'watcher', 'biter', 'riser']

export const wanderers = 3
const lane = { x0: cemeteryZone.x0 + 14, x1: cemeteryZone.x1 - 14, z0: cemeteryZone.z0 + 6, z1: cemeteryZone.z1 - 6 }

// A slow loop through the lawns, a different phase and speed for each ghost.
export function wanderPoint(index: number, t: number): { x: number; z: number } {
  const phase = index * 2.094
  const speed = 0.05 + index * 0.013
  const cx = (lane.x0 + lane.x1) / 2
  const cz = (lane.z0 + lane.z1) / 2
  return {
    x: cx + Math.sin(t * speed + phase) * ((lane.x1 - lane.x0) / 2),
    z: cz + Math.sin(t * speed * 1.7 + phase * 1.3) * ((lane.z1 - lane.z0) / 2),
  }
}

// Surfaces for about half of a 16 s cycle and melts away the rest, with soft edges.
export function wanderAlpha(index: number, t: number): number {
  const cycle = 16
  const k = (((t + index * 5.3) % cycle) + cycle) % cycle / cycle
  const wave = Math.sin(k * Math.PI * 2) * 1.6
  return Math.max(0, Math.min(1, wave)) * 0.85
}

// -1 look left, 1 look right, 0 straight ahead; a dead zone stops it twitching.
export function gazeFor(graveX: number, playerX: number): -1 | 0 | 1 {
  const dx = playerX - graveX
  return dx < -0.8 ? -1 : dx > 0.8 ? 1 : 0
}

// 0 buried, 1 fully risen: 1.2 s up, held until 4.2 s, 1.2 s back down.
export function riseHeight(age: number): number {
  if (age <= 0 || age >= 5.4) return 0
  if (age < 1.2) return age / 1.2
  if (age < 4.2) return 1
  return (5.4 - age) / 1.2
}

// Metres per second; the chaser always stays a little slower than a walking
// visitor, and a quarter quicker once the incense is past half.
export function chaseSpeed(hurt: number, late = false): number {
  return Math.min(2.6, (1.4 + hurt * 0.4) * (late ? 1.25 : 1))
}

// The biter graves only wake once the great incense is past half.
export function bitersAwake(ember: number): boolean {
  return ember < 0.5
}

// Same test as nightSmoke, from the per-grave steps the 3D scene is handed.
export function smokeAtSteps(steps: readonly number[], x: number, z: number): boolean {
  return cemeteryNightGraves.some((grave, index) => (steps[index] as GraveStep | undefined) === 3 && Math.hypot(x - grave.x, z - grave.z) <= nightSmokeRadius)
}

// How far the dawn has come, 0..1: 2.5 s of sunrise, held until 8.5 s, gone by 12 s.
export function dawnLevel(age: number): number {
  if (age <= 0 || age >= 12) return 0
  if (age < 2.5) return age / 2.5
  if (age < 8.5) return 1
  return (12 - age) / 3.5
}
