import { Color3 } from '@babylonjs/core/Maths/math.color'
import { Mesh } from '@babylonjs/core/Meshes/mesh'
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData'
import type { Material } from '@babylonjs/core/Materials/material'
import type { Scene } from '@babylonjs/core/scene'
import { patternIndex } from './blockStyle'

type Landform = {
  x: number
  z: number
  width: number
  depth: number
  height: number
  turn: number
  haze?: number
}

// Each entry is a summit or a spur: centre, two slope lengths and peak height.
const crests = [
  [-0.50, 0.19, 0.42, 0.54, 0.74],
  [-0.13, 0.02, 0.50, 0.61, 1.00],
  [0.31, -0.30, 0.37, 0.49, 0.86],
  [0.64, -0.18, 0.30, 0.53, 0.55],
  [0.23, 0.37, 0.34, 0.53, 0.54],
  [-0.35, -0.49, 0.33, 0.46, 0.49],
] as const

const stone = Color3.FromHexString('#655f89')
const warmStone = Color3.FromHexString('#d89081')
const shadedMoss = Color3.FromHexString('#426c50')
const moss = Color3.FromHexString('#79a671')
const crown = Color3.FromHexString('#ffd1a8')
const mist = Color3.FromHexString('#bd8ca8')
const plain = patternIndex('plain')
const floor = -1.4
const submergedCoast = -2.35

export function makeMountainBackdrop(scene: Scene, material: Material, name: string, landforms: readonly Landform[]) {
  const data = new VertexData()
  const positions: number[] = [], normals: number[] = [], indices: number[] = []
  const colors: number[] = [], uvs: number[] = [], uv2s: number[] = []
  const tint = new Color3(), rockTint = new Color3()

  for (const [seed, { x, z, width, depth, height, turn, haze = 0 }] of landforms.entries()) {
    const cell = haze > 0.45 ? 3.2 : 2.1
    // Heights sit on the corners; the normals run on across them, so that slopes are rounded.
    const columns = Math.ceil(width / cell) + 1, rows = Math.ceil(depth / cell) + 1
    const elevations = new Float32Array(columns * rows)
    const treeline = new Float32Array(elevations.length)
    const cos = Math.cos(turn), sin = Math.sin(turn)
    const phase = seed * 2.41
    // Overlapping coastlines share a height grid. Offset the surfaces to avoid flickering.
    const baseY = floor - seed * 0.014

    for (let row = 0; row < rows; row++) {
      for (let col = 0; col < columns; col++) {
        const u = col / (columns - 1) * 2 - 1
        const v = row / (rows - 1) * 2 - 1
        const a = u * cos - v * sin
        const b = u * sin + v * cos
        const fold = Math.sin(a * 7 + b * 4 + phase) * 0.08
        const coast = Math.hypot(a * 0.82, b * 1.06) + Math.sin(a * 11 - b * 8 + phase) * 0.045
        const skirt = Math.max(0, 1 - coast * 1.18)
        let rock = 0
        for (const [cx, cz, spread, run, peak] of crests) {
          const dx = a - cx, dz = b - cz + dx * 0.42 + fold
          // A summit is a dome that runs out into long flanks; neighbours grow together.
          const slope = Math.sqrt((dx / spread) ** 2 + (dz / run) ** 2 + 0.02) - 0.1414
          const rise = peak * Math.max(0, 1 - slope) ** 1.18, near = Math.max(0, 0.12 - Math.abs(rock - rise)) / 0.12
          rock = Math.max(rock, rise) + near * near * 0.03
        }
        const detail = Math.sin(a * 13 + b * 9) * Math.cos(b * 8 + phase) * 0.04
        const taper = Math.max(0, Math.min(1, (1 - Math.max(Math.abs(u), Math.abs(v))) * 9))
        const elevation = height * Math.max(0, 0.25 * skirt + rock * 0.84 + detail * skirt) * taper
        const i = row * columns + col
        elevations[i] = elevation
        treeline[i] = height * (0.22 + fold * 0.72)
      }
    }

    const at = (col: number, row: number) => elevations[Math.max(0, Math.min(rows - 1, row)) * columns + Math.max(0, Math.min(columns - 1, col))]
    const start = positions.length / 3
    for (let row = 0; row < rows; row++) for (let col = 0; col < columns; col++) {
      const i = row * columns + col, altitude = elevations[i]
      const dry = altitude > -baseY * 0.5
      let nx = (at(col - 1, row) - at(col + 1, row)) / (2 * cell), nz = (at(col, row - 1) - at(col, row + 1)) / (2 * cell)
      const long = Math.hypot(nx, 1, nz)
      nx /= long; nz /= long
      const ny = 1 / long
      // Grass gives way to rock over a band, not at a line.
      const bare = Math.max(0, Math.min(1, (altitude - treeline[i]) / (height * 0.07) + 0.5))
      const light = Math.max(0, Math.min(1, 0.12 + ny * 0.62 + nx * 0.24 - nz * 0.22))
      Color3.LerpToRef(shadedMoss, moss, light, tint)
      Color3.LerpToRef(stone, warmStone, light, rockTint)
      if (altitude > height * 0.58) Color3.LerpToRef(rockTint, crown, Math.min(0.76, (altitude / height - 0.58) * 2.6), rockTint)
      Color3.LerpToRef(tint, rockTint, bare, tint)
      // A shallow marine layer softens the foot of each ridge, leaving summits crisp.
      Color3.LerpToRef(tint, mist, haze + (1 - haze) * 0.28 * Math.max(0, 1 - altitude / 12), tint)
      positions.push(x + (col - (columns - 1) / 2) * cell, dry ? baseY + altitude : submergedCoast, z + (row - (rows - 1) / 2) * cell)
      normals.push(nx, ny, nz)
      colors.push(tint.r, tint.g, tint.b, 1)
      uvs.push(0, 0)
      uv2s.push(plain, 0)
    }
    for (let row = 0; row < rows - 1; row++) for (let col = 0; col < columns - 1; col++) {
      const a = start + row * columns + col, b = a + 1, c = b + columns, d = a + columns
      if (Math.max(...[a, b, c, d].map((i) => positions[i * 3 + 1])) <= submergedCoast + 0.01) continue
      // Babylon winds clockwise as seen from outside.
      if (Math.abs(positions[a * 3 + 1] - positions[c * 3 + 1]) < Math.abs(positions[b * 3 + 1] - positions[d * 3 + 1])) indices.push(a, b, c, a, c, d)
      else indices.push(a, b, d, b, c, d)
    }
  }

  data.positions = positions
  data.normals = normals
  data.indices = indices
  data.colors = colors
  data.uvs = uvs
  data.uvs2 = uv2s
  const mesh = new Mesh(name, scene)
  data.applyToMesh(mesh)
  mesh.material = material
  mesh.isPickable = false
  mesh.freezeWorldMatrix()
  return mesh
}
