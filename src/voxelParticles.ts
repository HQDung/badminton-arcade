import { Color3 } from '@babylonjs/core/Maths/math.color'
import '@babylonjs/core/Meshes/thinInstanceMesh'
import type { Scene } from '@babylonjs/core/scene'
import type { makeGeometry } from './geometry'
import { capacity, stepParticles } from './voxelParticles.hot'
import type { HotParticle } from './voxelParticles.hot'

export function makeVoxelParticles(_scene: Scene, { ball, paint }: ReturnType<typeof makeGeometry>) {
  const material = paint('voxel particles', '#ffffff')
  material.disableLighting = true
  material.emissiveColor.copyFromFloats(1, 1, 1)
  const mesh = ball('voxel particle pool', 0, -10, 0, 1.15, 1.15, 1.15, material, 6)
  mesh.isPickable = false
  mesh.alwaysSelectAsActiveMesh = true
  mesh.setEnabled(false)

  const matrices = new Float32Array(capacity * 16)
  const colors = new Float32Array(capacity * 4)
  const pool: HotParticle[] = Array.from({ length: capacity }, () => ({
    active: false, age: 0, life: 1, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, gravity: 0, size: 0.05, r: 1, g: 1, b: 1,
  }))

  let cursor = 0
  let activeCount = 0
  let seed = 1337
  const rand = () => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0
    return seed / 4294967296
  }

  function spawn(x: number, y: number, z: number, vx: number, vy: number, vz: number,
    gravity: number, size: number, life: number, hex: string) {
    const p = pool[cursor]
    cursor = (cursor + 1) % capacity
    if (!p.active) activeCount++
    const c = Color3.FromHexString(hex)
    p.active = true
    p.age = 0
    p.life = life
    p.x = x
    p.y = y
    p.z = z
    p.vx = vx
    p.vy = vy
    p.vz = vz
    p.gravity = gravity
    p.size = size
    p.r = c.r
    p.g = c.g
    p.b = c.b
  }

  function emitFootDust(x: number, z: number, dirX: number) {
    const palette = ['#f0ebda', '#d5eadc', '#e6dfc9']
    for (let i = 0; i < 6; i++) {
      const spreadX = (rand() - 0.5) * 0.48
      const spreadZ = (rand() - 0.5) * 0.34
      spawn(
        x + spreadX * 0.35, 0.06, z + spreadZ * 0.35,
        -dirX * (0.9 + rand() * 0.9) + spreadX * 1.1,
        0.95 + rand() * 0.85,
        spreadZ * 1.1,
        4.2,
        0.065 + rand() * 0.04,
        0.28 + rand() * 0.14,
        palette[i % palette.length],
      )
    }
  }

  function emitImpactSparks(x: number, y: number, z: number, fireSmash: boolean) {
    const count = fireSmash ? 16 : 9
    const palette = fireSmash
      ? ['#fff58a', '#ffae2b', '#ff4d1a', '#ffffff']
      : ['#fff699', '#d3f65a', '#ffcf65']
    for (let i = 0; i < count; i++) {
      const angle = (i / count) * Math.PI * 2 + (rand() - 0.5) * 0.35
      const speed = (fireSmash ? 2.6 : 1.7) + rand() * (fireSmash ? 2.2 : 1.2)
      spawn(
        x, y, z,
        Math.cos(angle) * speed,
        Math.sin(angle) * speed * 0.75 + (fireSmash ? 1.1 : 0.6),
        (rand() - 0.5) * speed * 0.85,
        fireSmash ? 3.2 : 3.8,
        (fireSmash ? 0.085 : 0.062) + rand() * 0.04,
        (fireSmash ? 0.42 : 0.28) + rand() * 0.16,
        palette[i % palette.length],
      )
    }
  }

  function emitGiantConfetti(x: number, y: number, z: number, lite: boolean) {
    const palette = ['#ff72b6', '#59eaff', '#ffdb62', '#b6f572']
    const count = lite ? 8 : 16
    for (let i = 0; i < count; i++) {
      const angle = i / count * Math.PI * 2
      const speed = 1.2 + rand() * 1.6
      spawn(x, y, z, Math.cos(angle) * speed, 0.7 + rand() * 1.8, Math.sin(angle) * speed,
        5, 0.052 + rand() * 0.04, 0.32 + rand() * 0.22, palette[i % palette.length])
    }
  }

  function emitCornerFireworks() {
    const corners: [number, number][] = [[-3.3, -6.9], [3.3, -6.9], [-3.3, 6.9], [3.3, 6.9]]
    const palette = ['#ffef5c', '#ff5a36', '#4ff2ff', '#d3f65a', '#ff7ae5']
    for (const [cx, cz] of corners) {
      for (let i = 0; i < 12; i++) {
        const angle = (i / 12) * Math.PI * 2 + (rand() - 0.5) * 0.4
        const radial = 0.7 + rand() * 1.6
        spawn(
          cx, 0.35 + rand() * 0.4, cz,
          Math.cos(angle) * radial,
          4.2 + rand() * 2.6,
          Math.sin(angle) * radial,
          5.2,
          0.11 + rand() * 0.06,
          0.75 + rand() * 0.35,
          palette[(i + Math.round(Math.abs(cx + cz))) % palette.length],
        )
      }
    }
  }

  function clear() {
    for (const p of pool) p.active = false
    activeCount = 0
    mesh.setEnabled(false)
  }

  function update(deltaMs: number, reducedMotion: boolean) {
    if (reducedMotion) {
      if (activeCount > 0) clear()
      return
    }
    if (activeCount === 0) {
      mesh.setEnabled(false)
      return
    }
    activeCount = stepParticles(pool, matrices, colors, deltaMs)
    if (activeCount === 0) {
      mesh.setEnabled(false)
      return
    }
    mesh.thinInstanceSetBuffer('matrix', matrices, 16, false)
    mesh.thinInstanceSetBuffer('color', colors, 4, false)
    mesh.setEnabled(true)
  }

  return { mesh, emitFootDust, emitImpactSparks, emitGiantConfetti, emitCornerFireworks, update, clear }
}
