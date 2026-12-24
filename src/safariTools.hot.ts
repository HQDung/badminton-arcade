// What the animals' steps share. Nothing here allocates (docs/HOT-PATH.md).
import type { AnimalKind } from './safariKinds'
import { groundY, inLava, safariGateX, safariSwamp } from './safariLand'
import type { PuffLook, Safari } from './safariSim'

const dry = 0.9 - 2.3
const high = 26 - 2.3
const seaLevel = -2.1

export function chance(safari: Safari): number {
  safari.seed = safari.seed * 16807 % 2147483647
  return safari.seed / 2147483647
}
// How high the water stands here: the swamp or the sea.
export function waterY(x: number, z: number): number {
  return ((x - safariSwamp.x) / safariSwamp.rx) ** 2 + ((z - safariSwamp.z) / safariSwamp.rz) ** 2 < 1 ? safariSwamp.y : seaLevel
}
export function canStand(kind: AnimalKind, x: number, z: number): boolean {
  if (x > safariGateX - 2) return false
  if (inLava(x, z)) return false
  const y = groundY(x, z)
  if (kind.bank && y > waterY(x, z) + 0.12) return false
  // Only those of the mountain go up to its very top.
  return y > (kind.swims ? -3 : dry) && y < (kind.home === 'tuyet' ? high + 8 : high)
}
export function turnTo(from: number, to: number, most: number): number {
  const d = Math.atan2(Math.sin(to - from), Math.cos(to - from))
  return from + Math.max(-most, Math.min(most, d))
}

export function burst(safari: Safari, look: PuffLook, count: number, x: number, y: number, z: number, wide: number, rise: number, size: number, life: number) {
  for (let i = 0; i < count; i++) {
    safari.puff(look, x + (chance(safari) - 0.5) * 0.6, y, z + (chance(safari) - 0.5) * 0.6,
      (chance(safari) - 0.5) * wide, rise * (0.4 + chance(safari) * 0.8), (chance(safari) - 0.5) * wide, size, life)
  }
}
