import { Matrix, Quaternion, Vector3 } from '@babylonjs/core/Maths/math.vector'
import type { Mesh } from '@babylonjs/core/Meshes/mesh'
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode'

export type Befriending = 'hug' | 'pet' | 'rub' | 'charm' | 'water' | 'incense'
type Part = { mesh: Mesh; at: Float32Array; n: number }
export type BefriendFx = { walker: TransformNode; kind: Befriending; left: number; x: number; y: number; z: number; leaf: Part; hand: Part; charm: Part; spark: Part; heart: Part; drop: Part; stick: Part }

const matrix = Matrix.Identity(), scale = Vector3.One(), turn = Quaternion.Identity(), spot = Vector3.Zero()
function put(part: Part, x: number, y: number, z: number, yaw: number, roll: number, size: number) {
  Quaternion.RotationYawPitchRollToRef(yaw, 0, roll, turn)
  Matrix.ComposeToRef(scale.setAll(size), turn, spot.copyFromFloats(x, y, z), matrix)
  matrix.copyToArray(part.at, part.n * 16)
  part.n++
}
function show(part: Part) {
  part.mesh.thinInstanceCount = part.n
  part.mesh.setEnabled(part.n > 0)
  if (part.n) part.mesh.thinInstanceBufferUpdated('matrix')
}

/** True while something is to be drawn. */
export function playBefriend(fx: BefriendFx, dt: number): boolean {
  if (fx.left <= 0) return false
  fx.left -= dt
  const t = playBefriend.long - fx.left, over = fx.left <= 0
  fx.leaf.n = fx.hand.n = fx.charm.n = fx.spark.n = fx.heart.n = fx.drop.n = fx.stick.n = 0
  const walker = fx.walker, dx = fx.x - walker.position.x, dz = fx.z - walker.position.z, yaw = Math.atan2(-dx, -dz)
  if (!over) {
    // Leaning in to it, with a little bob.
    walker.rotation.y = yaw
    walker.rotation.x = fx.kind === 'charm' ? Math.sin(Math.min(1, t * 2) * Math.PI) * 0.18 : -0.22 - Math.abs(Math.sin(t * 7)) * 0.1
    if (t < 1.5) {
      if (fx.kind === 'hug') for (let i = 0; i < 14; i++) {
        const a = i * 0.45 + t * 4
        put(fx.leaf, fx.x + Math.cos(a) * (1.3 - t * 0.5), fx.y + 0.3 + i * 0.13, fx.z + Math.sin(a) * (1.3 - t * 0.5), a, 0.5, 2.4)
      } else if (fx.kind === 'water') for (let i = 0; i < 14; i++) {
        const fall = (t * 1.6 + i / 14) % 1, a = i * 2.4
        put(fx.drop, fx.x + Math.cos(a) * 0.45 * fall, fx.y + 2.2 - fall * 2, fx.z + Math.sin(a) * 0.45 * fall, 0, 0, 1.8)
      } else if (fx.kind === 'incense') {
        // Three sticks stand before it, and their smoke winds up.
        for (let i = 0; i < 3; i++) put(fx.stick, fx.x - dx * 0.3 + (i - 1) * 0.18, fx.y + 0.35, fx.z - dz * 0.3, 0, (i - 1) * 0.12, 1)
        for (let i = 0; i < 14; i++) {
          const up = (t * 0.7 + i / 14) % 1
          put(fx.spark, fx.x - dx * 0.3 + Math.sin(up * 7 + i) * 0.25 * up, fx.y + 0.75 + up * 1.8, fx.z - dz * 0.3, 0, 0, 0.5 + up)
        }
      } else if (fx.kind === 'pet') put(fx.hand, fx.x + Math.sin(t * 8) * 0.35, fx.y + 1.5, fx.z, yaw, Math.sin(t * 8) * 0.3, 1.8)
      else if (fx.kind === 'rub') put(fx.hand, fx.x + Math.cos(t * 9) * 0.35, fx.y + 0.9 + Math.sin(t * 9) * 0.2, fx.z, yaw, t * 3, 1.8)
      else {
        // The charm flies across, then sparks close in round the ghost.
        const k = Math.min(1, t / 0.7)
        put(fx.charm, walker.position.x + dx * k, walker.position.y + 1.3 + Math.sin(k * Math.PI) * 0.8, walker.position.z + dz * k, yaw + t * 14, 0, 1.2)
        if (k >= 1) for (let i = 0; i < 14; i++) {
          const a = i / 14 * Math.PI * 2 + t * 6, r = Math.max(0.15, 1.5 - (t - 0.7) * 1.8)
          put(fx.spark, fx.x + Math.cos(a) * r, fx.y + 1 + Math.sin(a * 3) * 0.35, fx.z + Math.sin(a) * r, 0, 0, 1)
        }
      }
    } else put(fx.heart, fx.x, fx.y + 1.6 + (t - 1.5) * 1.4, fx.z, yaw, 0, 2.2 + Math.sin((t - 1.5) * 12) * 0.12)
  } else walker.rotation.x = 0
  show(fx.leaf)
  show(fx.hand)
  show(fx.charm)
  show(fx.spark)
  show(fx.heart)
  show(fx.drop)
  show(fx.stick)
  return true
}
playBefriend.long = 2.3
