import type { Vector3 } from '@babylonjs/core/Maths/math.vector'

export function rockMooredShip(rotation: Vector3, now: number, reducedMotion: boolean) {
  rotation.x = reducedMotion ? 0 : 0.004 * Math.sin(now * 0.00061)
  rotation.z = reducedMotion ? 0 : 0.008 * Math.sin(now * 0.00084)
}
