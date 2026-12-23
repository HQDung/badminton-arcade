// The few shapes the map items are made of, all with soft edges.
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial'
import { Color3 } from '@babylonjs/core/Maths/math.color'
import { Vector3 } from '@babylonjs/core/Maths/math.vector'
import { Mesh } from '@babylonjs/core/Meshes/mesh'
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData'
import { CreateLathe } from '@babylonjs/core/Meshes/Builders/latheBuilder'
import { CreateSphere } from '@babylonjs/core/Meshes/Builders/sphereBuilder'
import { CreateTorus } from '@babylonjs/core/Meshes/Builders/torusBuilder'
import { CreateTube } from '@babylonjs/core/Meshes/Builders/tubeBuilder'
import type { Scene } from '@babylonjs/core/scene'

let scene: Scene
export const setScene = (next: Scene) => { scene = next }
export type V = readonly [number, number, number]
const v = (p: V) => new Vector3(p[0], p[1], p[2])

export function paint<T extends Mesh>(mesh: T, colour: string, at: V = [0, 0, 0], turn: V = [0, 0, 0]): T {
  const material = new StandardMaterial(colour, scene)
  material.diffuseColor = Color3.FromHexString(colour)
  // A little light of its own keeps the shaded side in colour, not grey.
  material.emissiveColor = material.diffuseColor.scale(.09)
  material.specularColor = new Color3(.22, .22, .2)
  material.specularPower = 48
  mesh.material = material
  mesh.position = v(at)
  mesh.rotation = v(turn)
  return mesh
}

// Bends each point of a fine-grained surface; the normals follow.
export function bend(mesh: Mesh, move: (p: Vector3) => void): Mesh {
  const points = mesh.getVerticesData('position')!
  const p = new Vector3()
  for (let i = 0; i < points.length; i += 3) {
    p.set(points[i], points[i + 1], points[i + 2]); move(p)
    points[i] = p.x; points[i + 1] = p.y; points[i + 2] = p.z
  }
  const normals: number[] = []
  VertexData.ComputeNormals(points, mesh.getIndices()!, normals)
  mesh.setVerticesData('position', points)
  mesh.setVerticesData('normal', normals)
  return mesh
}

// A block w wide, h high and d deep with round edges, its middle at `at`.
// `shape` may move its points, which keeps the edges round.
export function block(size: V, colour: string, at: V, turn?: V, round = .08, shape?: (p: Vector3) => void): Mesh {
  const r = Math.min(round, ...size.map((s) => s / 2))
  const half = size.map((s) => s / 2)
  const n = 24
  // Closely spaced at the edges, where the rounding is.
  const step = (i: number, h: number) => {
    const k = 6
    if (i <= k) return -h + r * (i / k)
    if (i >= n - k) return h - r * ((n - i) / k)
    return -h + r + (2 * h - 2 * r) * (i - k) / (n - 2 * k)
  }
  const points: number[] = [], normals: number[] = [], indices: number[] = []
  for (let axis = 0; axis < 3; axis++) for (const side of [-1, 1]) {
    const [a, b] = [(axis + 1) % 3, (axis + 2) % 3]
    const start = points.length / 3
    for (let i = 0; i <= n; i++) for (let j = 0; j <= n; j++) {
      const p = [0, 0, 0]
      p[axis] = side * half[axis]; p[a] = step(i, half[a]); p[b] = step(j, half[b])
      const inner = p.map((c, k) => Math.max(-half[k] + r, Math.min(half[k] - r, c)))
      const out = p.map((c, k) => c - inner[k])
      const length = Math.hypot(...out) || 1
      points.push(...inner.map((c, k) => c + out[k] / length * r))
      normals.push(...out.map((c) => c / length))
      if (i < n && j < n) {
        const q = start + i * (n + 1) + j
        const quad = [q, q + n + 1, q + 1, q + 1, q + n + 1, q + n + 2]
        indices.push(...(side > 0 ? quad : quad.reverse()))
      }
    }
  }
  const mesh = new Mesh('block', scene)
  const data = new VertexData()
  data.positions = points; data.normals = normals; data.indices = indices
  data.applyToMesh(mesh, true)
  if (shape) bend(mesh, shape)
  // Bending may turn the normals inwards; the light needs them outwards.
  const now = mesh.getVerticesData('position')!, facing = mesh.getVerticesData('normal')!
  const middle = [0, 1, 2].map((k) => { let sum = 0; for (let i = k; i < now.length; i += 3) sum += now[i]; return sum / (now.length / 3) })
  if (now.reduce((sum, c, i) => sum + (c - middle[i % 3]) * facing[i], 0) < 0) mesh.setVerticesData('normal', Array.from(facing, (c) => -c))
  paint(mesh, colour, at, turn).material!.backFaceCulling = false
  return mesh
}

export const ball = (size: V | number, colour: string, at: V, turn?: V) => {
  const [x, y, z] = typeof size === 'number' ? [size, size, size] : size
  return paint(CreateSphere('ball', { diameterX: x, diameterY: y, diameterZ: z, segments: 32 }, scene), colour, at, turn)
}
// A round shape from its outline: [distance from the middle, height] pairs.
export const turned = (outline: readonly (readonly [number, number])[], colour: string, at: V = [0, 0, 0], turn?: V) =>
  paint(CreateLathe('turned', { shape: outline.map(([x, y]) => new Vector3(x, y, 0)), tessellation: 64, closed: true, sideOrientation: Mesh.DOUBLESIDE }, scene), colour, at, turn)
export const ring = (across: number, thick: number, colour: string, at: V, turn?: V) =>
  paint(CreateTorus('ring', { diameter: across, thickness: thick, tessellation: 64 }, scene), colour, at, turn)
export const rod = (path: readonly V[], radius: number, colour: string) => {
  const ends = [path[0], path[path.length - 1]]
  for (const end of ends) ball(radius * 2, colour, end)
  return paint(CreateTube('rod', { path: path.map(v), radius, tessellation: 20 }, scene), colour)
}
export const arc = (n: number, at: (t: number) => V): V[] => Array.from({ length: n + 1 }, (_, i) => at(i / n))
