import { Matrix, Quaternion, Vector3 } from '@babylonjs/core/Maths/math.vector'

export type HotParticle = {
  active: boolean
  age: number
  life: number
  x: number
  y: number
  z: number
  vx: number
  vy: number
  vz: number
  gravity: number
  size: number
  r: number
  g: number
  b: number
}

export const capacity = 84

const hiddenScale = Vector3.Zero()
const hiddenQuat = Quaternion.Identity()
const hiddenAt = Vector3.Zero()
const scale = Vector3.One()
const at = Vector3.Zero()
const matrix = Matrix.Identity()

function park(matrices: Float32Array, colors: Float32Array, index: number) {
  Matrix.ComposeToRef(hiddenScale, hiddenQuat, hiddenAt.set(0, -10, 0), matrix)
  matrix.copyToArray(matrices, index * 16)
  colors[index * 4] = 0
  colors[index * 4 + 1] = 0
  colors[index * 4 + 2] = 0
  colors[index * 4 + 3] = 0
}

export function stepParticles(pool: HotParticle[], matrices: Float32Array, colors: Float32Array, deltaMs: number) {
  const dt = Math.min(0.05, Math.max(0, deltaMs / 1000))
  let alive = 0
  for (let i = 0; i < pool.length; i++) {
    const p = pool[i]
    if (!p.active) {
      park(matrices, colors, i)
      continue
    }
    p.age += dt
    if (p.age >= p.life) {
      p.active = false
      park(matrices, colors, i)
      continue
    }
    alive++
    p.vy -= p.gravity * dt
    p.x += p.vx * dt
    p.y = Math.max(0.03, p.y + p.vy * dt)
    p.z += p.vz * dt
    const t = 1 - p.age / p.life
    Matrix.ComposeToRef(scale.setAll(p.size * (0.35 + 0.65 * t)), hiddenQuat, at.set(p.x, p.y, p.z), matrix)
    matrix.copyToArray(matrices, i * 16)
    colors[i * 4] = p.r
    colors[i * 4 + 1] = p.g
    colors[i * 4 + 2] = p.b
    colors[i * 4 + 3] = 1
  }
  return alive
}
