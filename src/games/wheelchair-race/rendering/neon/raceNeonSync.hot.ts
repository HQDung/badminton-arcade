import type { Mesh } from '@babylonjs/core/Meshes/mesh'
import { Quaternion, type Vector3 } from '@babylonjs/core/Maths/math.vector'

const coinRock = new Quaternion()

export function stepNeonSyncMotion(
  coins: readonly Mesh[], rest: readonly (Quaternion | undefined)[], motes: Mesh, seconds: number, eye?: Vector3,
): void {
  motes.position.set(Math.sin(seconds * 0.7) * 0.62, Math.sin(seconds * 1.1) * 0.28, Math.sin(seconds * 0.5) * 0.85)
  for (let i = 0; i < coins.length; i++) {
    const coin = coins[i]
    if (eye) {
      const dx = coin.position.x - eye.x
      const dy = coin.position.y - eye.y
      const dz = coin.position.z - eye.z
      if (dx * dx + dy * dy + dz * dz > 42 * 42 || !coin.isEnabled()) continue
    }
    const phase = i * 1.73
    const breath = Math.sin(seconds * 2.4 + phase) - Math.sin(phase)
    coin.scaling.setAll(1 + 0.045 * breath)
    const rotation = coin.rotationQuaternion
    const base = rest[i]
    if (rotation && base) {
      Quaternion.RotationYawPitchRollToRef(0.13 * breath, 0.085 * breath, 0, coinRock)
      base.multiplyToRef(coinRock, rotation)
    }
  }
}
