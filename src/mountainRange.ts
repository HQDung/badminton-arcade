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

// Match Babylon's box winding. Each entry describes one outside edge of a terrace.
const edges = [[0, 1, 0, -1], [1, 2, 1, 0], [2, 3, 0, 1], [3, 0, -1, 0]] as const

export function makeMountainBackdrop(scene: Scene, material: Material, name: string, landforms: readonly Landform[]) {
  const data = new VertexData()
  const positions: number[] = [], normals: number[] = [], indices: number[] = []
  const colors: number[] = [], uvs: number[] = [], uv2s: number[] = []
  const tint = new Color3()

  for (const [seed, { x, z, width, depth, height, turn, haze = 0 }] of landforms.entries()) {
    const cell = haze > 0.45 ? 2.7 : 1.65
    const rise = haze > 0.45 ? 1.6 : 1.05
    const columns = Math.ceil(width / cell), rows = Math.ceil(depth / cell)
    const elevations = new Float32Array(columns * rows)
    const treeline = new Float32Array(elevations.length)
    const cos = Math.cos(turn), sin = Math.sin(turn)
    const phase = seed * 2.41
    // Overlapping coastlines share a height grid. Offset the surfaces to avoid flickering.
    const baseY = floor - seed * 0.014

    for (let row = 0; row < rows; row++) {
      for (let col = 0; col < columns; col++) {
        const u = (col + 0.5) / columns * 2 - 1
        const v = (row + 0.5) / rows * 2 - 1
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
        elevations[i] = Math.round(elevation / rise) * rise
        treeline[i] = height * (0.22 + fold * 0.72)
      }
    }

    const sample = (col: number, row: number) =>
      col < 0 || col >= columns || row < 0 || row >= rows ? 0 : elevations[row * columns + col]

    for (let row = 0; row < rows; row++) {
      for (let col = 0; col < columns; col++) {
        const top = sample(col, row)
        if (top <= -baseY) continue
        const green = treeline[row * columns + col]
        const x0 = x + (col - columns / 2) * cell
        const z0 = z + (row - rows / 2) * cell
        const corners = [[x0, z0], [x0 + cell, z0], [x0 + cell, z0 + cell], [x0, z0 + cell]]
        const variation = Math.sin(col * 1.91 + row * 2.83 + phase) * 0.036
        const recess = Math.max(sample(col - 1, row), sample(col, row - 1)) - top

        function face(cornersAtHeight: readonly [number, number][], nx: number, ny: number, nz: number, altitude: number) {
          const grassy = altitude < green
          const light = ny ? 0.78 : 0.23 + nx * 0.24 - nz * 0.22
          Color3.LerpToRef(grassy ? shadedMoss : stone, grassy ? moss : warmStone, light, tint)
          if (!grassy && altitude > height * 0.69) {
            Color3.LerpToRef(tint, crown, Math.min(0.76, (altitude / height - 0.68) * (ny ? 3.6 : 1.9)), tint)
          }
          const band = Math.sin(altitude * 0.8 + col * 0.13 - row * 0.22) * (grassy ? 0.025 : 0.075)
          tint.scaleInPlace(1 + band + variation - (ny ? Math.max(0, Math.min(0.18, recess * 0.035)) : 0))
          // A shallow marine layer softens the foot of each ridge, leaving summits crisp.
          const lowMist = Math.max(0, 1 - altitude / 12)
          Color3.LerpToRef(tint, mist, haze + (1 - haze) * 0.28 * lowMist, tint)
          const start = positions.length / 3
          for (const [corner, elevation] of cornersAtHeight) {
            positions.push(corners[corner][0], baseY + elevation, corners[corner][1])
            normals.push(nx, ny, nz)
            colors.push(tint.r, tint.g, tint.b, 1)
            uvs.push(0, 0)
            uv2s.push(grassy ? grassPattern : stonePattern, 0)
          }
          indices.push(start, start + 1, start + 2, start, start + 2, start + 3)
        }

        face([[0, top], [1, top], [2, top], [3, top]], 0, 1, 0, top)
        for (const [a, b, dx, dz] of edges) {
          const neighbor = sample(col + dx, row + dz)
          let base = neighbor <= -baseY ? submergedCoast - baseY : neighbor
          while (base < top) {
            // Split only exposed walls into bands. Buried faces never enter the mesh.
            const nextBand = (Math.floor(base / (rise * 2) + 1e-6) + 1) * rise * 2
            const end = Math.min(top, nextBand, base < green ? green : Infinity)
            face([[a, base], [b, base], [b, end], [a, end]], dx, 0, dz, (base + end) / 2)
            base = end
          }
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
