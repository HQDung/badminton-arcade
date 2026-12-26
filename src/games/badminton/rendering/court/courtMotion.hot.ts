import type { Vector3 } from '@babylonjs/core/Maths/math.vector'

export function flightDistance(t: number, drag: number) {
  return t + drag * t * (1 - t)
}

export function bounceHeight(age: number) {
  const t = Math.min(1, Math.max(0, age / 215))
  return 0.52 * t * (1 - t)
}

export function flagWind(rotation: Vector3, now: number, still: boolean) {
  rotation.y = still ? 0 : 0.028 * Math.sin(now * 0.0027) + 0.012 * Math.sin(now * 0.0061)
  rotation.z = still ? 0 : 0.009 * Math.sin(now * 0.0039)
}

export function netWave(age: number) {
  return age < 0 || age > 400 ? 0 : 0.06 * Math.sin(age * 0.05) * (1 - age / 400) ** 2
}

export function frameMotion(position: Vector3, base: Vector3, x: number, age: number, smash: boolean, landed: number, still: boolean) {
  const focus = still ? 0 : Math.min(1, Math.max(0, landed / 340))
  const punch = still || !smash ? 0 : Math.max(0, 1 - age / 380)
  position.set(base.x + x * (still ? 0 : 0.032 + focus * 0.108), base.y + focus * 0.16, base.z - punch * 0.22 - focus * 0.28)
}

export function readyDip(untilServe: number, at: number) {
  const step = Math.max(0, 1 - Math.abs(untilServe - 35) / 155)
  return 0.21 + 0.12 * Math.sin(at * 0.006) + step * 0.63
}

// Ease back onto the original path with matching velocity before input opens.
export function approachDistance(t: number, lock: number, drag: number) {
  if (t <= 0 || t >= lock) return t
  return t + drag * t * (1 - t / lock) ** 2
}

export function recoil(age: number) {
  return age >= 190 ? 0 : Math.sin(age * 0.091) * 0.21 * (1 - age / 190)
}
