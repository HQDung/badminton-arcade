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
const stonePattern = patternIndex('stone')
const grassPattern = patternIndex('grass')
const floor = -1.4
const submergedCoast = -2.35

export function makeMountainBackdrop(scene: Scene, material: Material, name: string, landforms: readonly Landform[]) {
  const data = new VertexData()
  const positions: number[] = [], normals: number[] = [], indices: number[] = []
  const colors: number[] = [], uvs: number[] = [], uv2s: number[] = []
  const tint = new Color3()

  for (const [seed, { x, z, width, depth, height, turn, haze = 0 }] of landforms.entries()) {
    const cell = haze > 0.45 ? 3.6 : 2.4
    // Heights sit on the corners; every cell between four of them is two flat slopes.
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
        const fold = Math.sin(a * 9 + b * 5 + phase) * 0.09 + Math.sin(b * 15 - a * 4) * 0.035
        const coast = Math.hypot(a * 0.82, b * 1.06) + Math.sin(a * 11 - b * 8 + phase) * 0.045
        const skirt = Math.max(0, 1 - coast * 1.18)
        let rock = 0
        for (const [cx, cz, spread, run, peak] of crests) {
          const dx = a - cx, dz = b - cz + dx * 0.42 + fold
          const slope = Math.hypot(dx / spread, dz / run)
          rock = Math.max(rock, peak * Math.pow(Math.max(0, 1 - slope), 0.92))
        }
        const detail = Math.sin(a * 24 + b * 18) * Math.cos(b * 13 + phase) * 0.035
        const taper = Math.max(0, Math.min(1, (1 - Math.max(Math.abs(u), Math.abs(v))) * 9))
        const elevation = height * Math.max(0, 0.25 * skirt + rock * 0.84 + detail * skirt) * taper
        const i = row * columns + col
        elevations[i] = elevation
        treeline[i] = height * (0.22 + fold * 0.72)
      }
    }

    // Corners stray from the grid, so ridges do not run in straight rows.
    const corner = (col: number, row: number) => {
      const i = row * columns + col
      const height = elevations[i]
      const stray = height > 0 ? cell * 0.3 : 0
      return [
        x + (col - (columns - 1) / 2) * cell + Math.sin(i * 12.9898 + phase) * stray,
        height > -baseY * 0.5 ? baseY + height : submergedCoast,
        z + (row - (rows - 1) / 2) * cell + Math.sin(i * 78.233 + phase) * stray,
        treeline[i],
      ]
    }

    function slope(a: number[], b: number[], c: number[], variation: number) {
      if (Math.max(a[1], b[1], c[1]) <= submergedCoast + 0.01) return
      const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2]
      const vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2]
      let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx
      const length = Math.hypot(nx, ny, nz) || 1
      nx /= length; ny /= length; nz /= length
      const altitude = (a[1] + b[1] + c[1]) / 3 - baseY
      const grassy = altitude < (a[3] + b[3] + c[3]) / 3
      const light = Math.max(0, Math.min(1, 0.12 + ny * 0.62 + nx * 0.24 - nz * 0.22))
      Color3.LerpToRef(grassy ? shadedMoss : stone, grassy ? moss : warmStone, light, tint)
      if (!grassy && altitude > height * 0.6) {
        Color3.LerpToRef(tint, crown, Math.min(0.76, (altitude / height - 0.58) * 2.6), tint)
      }
      tint.scaleInPlace(1 + variation)
      // A shallow marine layer softens the foot of each ridge, leaving summits crisp.
      const lowMist = Math.max(0, 1 - altitude / 12)
      Color3.LerpToRef(tint, mist, haze + (1 - haze) * 0.28 * lowMist, tint)
      const start = positions.length / 3
      for (const point of [a, b, c]) {
        positions.push(point[0], point[1], point[2])
        normals.push(nx, ny, nz)
        colors.push(tint.r, tint.g, tint.b, 1)
        uvs.push(0, 0)
        uv2s.push(grassy ? grassPattern : stonePattern, 0)
      }
      // Babylon winds clockwise as seen from outside.
      indices.push(start, start + 2, start + 1)
    }

    for (let row = 0; row < rows - 1; row++) {
      for (let col = 0; col < columns - 1; col++) {
        const a = corner(col, row), b = corner(col + 1, row), c = corner(col + 1, row + 1), d = corner(col, row + 1)
        const variation = Math.sin(col * 1.91 + row * 2.83 + phase) * 0.045
        // Fold each cell along its lower diagonal: ridges stay sharp.
        if (Math.abs(a[1] - c[1]) < Math.abs(b[1] - d[1])) {
          slope(a, c, b, variation)
          slope(a, d, c, -variation)
        } else {
          slope(a, d, b, variation)
          slope(b, d, c, -variation)
        }
      }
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
