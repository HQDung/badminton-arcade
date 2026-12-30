// What every map beyond the gate is raised with: still batches, the lights of each place to
// hold with their pools on the ground, and the sky.
import { Color3 } from '@babylonjs/core/Maths/math.color'
import { Mesh } from '@babylonjs/core/Meshes/mesh'
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData'
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import type { Scene } from '@babylonjs/core/scene'
import { rand, range } from '../../../gateShapes'
import type { makeGeometry } from '../../../geometry'
import { move } from '../../../itemShapes'
import { cutIntoCells } from '../../../meshCells'
import { guardThings } from './guardThings'
import { moreWays } from '../../../moreWays'
import { areaAt, otherX, type Area, type MapId } from '../../../otherSide'
import type { Piece } from '../../../peopleShapes'
import { forTheWorld } from '../../../roundShapes'
import { adoptThings } from '../../../seeThrough'
import type { Dam } from './damStage'
import { seen, type Air } from './otherAir'

export type Geometry = ReturnType<typeof makeGeometry>
/** One map, standing. */
export type Raised = {
  root: TransformNode; meshes: Mesh[]; sky: Mesh
  /** The lights of a place, by its order in `areas`. */
  setPlace(area: number, on: boolean): void
  /** What stands behind the gate, away while the map is shown from above and behind. */
  behind?: Mesh
  /** What lies on the ground for each way, or for several that share a stretch: there only in a level that comes by one of them. */
  paths: readonly { mesh: Mesh; ways: readonly number[] }[]
  /** What stands in a way while a level does not come by it. */
  blocks: readonly { mesh: Mesh; way: number }[]
  /** What is guarded at each place, by its order in `areas`: away in a level that does not hold it. `lives` and the light round it are gone too once it is lost. */
  guarded: readonly { stays: Mesh; lives: Mesh; glow: Mesh }[]
  /** The map as it lies in ruins: what is gone then, what is there instead, and the arcs round the gate that show where friends stand well. */
  ruin?: { whole: readonly Mesh[]; broken: readonly Mesh[]; arcs: Mesh; /** What is guarded there, in place of the map's own. */ guarded: Raised['guarded'] }
  /** The burst dam, its mounds and its water, there only in the level where it has burst (flood.ts). */
  dam?: Dam
  /** What is there only in the last level of the map: another sky, what the storm has torn down. */
  last?: readonly Mesh[]
  /** Every level held brings some light back. */
  setHeld?(levels: number): void
}
type Box = [x0: number, y0: number, z0: number, x1: number, y1: number, z1: number]

/** Every place is counted from the middle of the gate, so the numbers read like the sample's. */
export function makeKit(scene: Scene, geometry: Geometry, root: TransformNode, areas: readonly Area[], name: string, cells = false) {
  const meshes: Mesh[] = []
  const keep = (mesh: Mesh) => {
    mesh.parent = root
    mesh.isPickable = false
    mesh.freezeWorldMatrix()
    mesh.doNotSyncBoundingInfo = true
    meshes.push(mesh)
    return mesh
  }
  const shining = (title: string, hex: string) => {
    const paint = geometry.paint(title, hex, 1)
    paint.disableLighting = true
    return paint
  }
  const white = geometry.paint('other side', '#ffffff'), glowing = shining('other lights', '#ffcf82')
  // Lights and pools of each place to hold, and last those of nowhere in particular.
  const lit: Piece[][] = [...areas.map(() => []), []], pools: Pool[][] = lit.map(() => []), of = (x: number, z: number) => { const at = areaAt(otherX + x, z, areas); return at < 0 ? areas.length : at }
  let batch: Piece[] = [], boxes: Box[] = []
  // What lives at each place to hold, in its own colours, gone when the place is lost.
  const alive: Piece[][] = areas.map(() => []), still: Piece[][] = areas.map(() => []), under: Pool[][] = areas.map(() => []), round: Box[][] = areas.map(() => [])
  const put = (make: () => readonly Piece[], x = 0, y = 0, z = 0, yaw = 0, size = 1, into = batch) => { for (const piece of forTheWorld(() => move(make(), x, y, z, yaw, size))) into.push(piece) }
  return {
    meshes, keep, put, shining, of,
    /** All of them one warm colour: a glowing paint takes none from the corners. */
    light: (make: () => readonly Piece[], x = 0, y = 0, z = 0, yaw = 0, area = of(x, z)) => put(make, x, y, z, yaw, 1, lit[area]),
    pool: (x: number, z: number, across: number, y = 0.045) => { pools[of(x, z)].push({ x, y, z, r: across / 2 }) },
    /** Stands what is guarded at a place: the part that stays with everything else, the part that lives apart. */
    guard(thing: { stays: () => readonly Piece[]; lives: () => readonly Piece[] }, x: number, z: number, y: number) {
      const area = of(x, z)
      put(thing.stays, x, 0.03, z, 0, 1, still[area])
      under[area].push({ x, y, z, r: 5.5 })
      put(thing.lives, x, 0.03, z, 0, 1, alive[area])
      round[area]?.push([otherX + x - 1, 0, z - 1, otherX + x + 1, 3, z + 1])
    },
    hides: (x0: number, y0: number, z0: number, x1: number, y1: number, z1: number) => { boxes.push([otherX + x0, y0, z0, otherX + x1, y1, z1]) },
    finish(title: string) {
      const mesh = keep(geometry.item(title, batch, otherX, 0, 0, white))
      adoptThings(scene, [mesh], Float32Array.from(boxes.flat()))
      // In squares, so that only what is in view is drawn; nothing small is left out far away.
      if (cells) cutIntoCells(mesh, 10, false)
      batch = []
      boxes = []
      return mesh
    },
    /** What is guarded at each place, once all are set. */
    guarded: () => areas.map((_, i) => {
      const [stays, lives] = [still, alive].map((pieces, k) => {
        const mesh = keep(geometry.item(`${name} ${k ? 'guarded' : 'stays'} ${i}`, pieces[i], otherX, 0, 0, white))
        adoptThings(scene, [mesh], Float32Array.from(round[i].flat()))
        return mesh
      })
      return { stays, lives, glow: keep(poolMesh(scene, geometry, `${name} glow ${i}`, under[i])) }
    }),
    /** The lights and the pools of each place, once all are set. */
    lights: () => lit.map((pieces, i) => [
      ...(pieces.length ? [keep(geometry.item(`${name} lights ${i}`, pieces, otherX, 0, 0, glowing))] : []),
      ...(pools[i].length ? [keep(poolMesh(scene, geometry, `${name} pools ${i}`, pools[i]))] : []),
    ].map((mesh, k) => { if (!k && pieces.length) adoptThings(scene, [mesh], new Float32Array(0)); return mesh })),
  }
}

/** What is guarded at the places a map has only for more people (moreWays.ts): in a kit of its own, so that no light of the map belongs to them. */
export function moreGuarded(scene: Scene, geometry: Geometry, root: TransformNode, map: MapId, y: number, fallen = false) {
  const spots = moreWays[map].map(({ area, ruin }) => fallen && ruin || area), kit = makeKit(scene, geometry, root, spots, fallen ? 'more ruin' : `more ${map}`)
  for (const { lamp } of spots) kit.guard(guardThings[map as keyof typeof guardThings], lamp.x - otherX, lamp.z, y)
  const guarded = kit.guarded()
  // Nothing of it is there until somebody holds it.
  for (const { stays, lives, glow } of guarded) for (const mesh of [stays, lives, glow]) mesh.setEnabled(false)
  return { guarded, meshes: kit.meshes }
}

export type Pool = { x: number; y: number; z: number; r: number }
/** Lamplight on the ground: discs that are clear at their edge. */
export function poolMesh(scene: Scene, geometry: Geometry, name: string, pools: readonly Pool[]) {
  const paint = geometry.paint('other pools', '#ffb765', 1), sides = 28, rings = [[0, 0.6], [0.22, 0.46], [0.45, 0.27], [0.72, 0.09], [1, 0]] as const
  paint.disableLighting = true
  paint.fogEnabled = false
  paint.zOffset = -2
  paint.backFaceCulling = false
  const data = new VertexData(), positions: number[] = [], normals: number[] = [], colors: number[] = [], indices: number[] = []
  for (const { x, y, z, r } of pools) {
    const base = positions.length / 3
    rings.forEach(([far, alpha], k) => range(sides).forEach((i) => {
      const a = i / sides * Math.PI * 2
      positions.push(x + Math.cos(a) * r * far, y, z + Math.sin(a) * r * far)
      normals.push(0, 1, 0)
      colors.push(1, 1, 1, alpha)
      if (!k) return
      const [p, q, s, t] = [base + (k - 1) * sides + i, base + (k - 1) * sides + (i + 1) % sides, base + k * sides + i, base + k * sides + (i + 1) % sides]
      indices.push(p, q, s, q, t, s)
    }))
  }
  Object.assign(data, { positions, normals, colors, indices })
  const mesh = new Mesh(name, scene)
  data.applyToMesh(mesh)
  mesh.hasVertexAlpha = true
  mesh.position.x = otherX
  mesh.material = paint
  return mesh
}

/** The dusk overhead, painted corner by corner. The mist reaches well above the roofs, so nothing
 * far away shows its outline; the stars and the moon are for whoever looks up. */
export function skyMesh(scene: Scene, geometry: Geometry, name: string, heights: Air['sky']) {
  const paint = geometry.paint('other sky', '#ffffff', 1), r = seen * 0.94, positions: number[] = [], normals: number[] = [], colors: number[] = [], indices: number[] = []
  paint.disableLighting = true
  paint.fogEnabled = false
  paint.backFaceCulling = false
  const corner = (x: number, y: number, z: number, { r: red, g, b }: { r: number; g: number; b: number }) => { positions.push(x, y, z); normals.push(0, 1, 0); colors.push(red, g, b, 1) }
  const tone = (up: number) => {
    const k = Math.max(1, heights.findIndex(([y]) => up >= y)), [high, a] = heights[k - 1], [low, b] = heights[k]
    return Color3.Lerp(Color3.FromHexString(b), Color3.FromHexString(a), (up - low) / (high - low))
  }
  const rows = 40, sides = 32
  for (const row of range(rows + 1)) {
    const up = Math.PI * (0.5 - row / rows * 0.62), color = tone(up / (Math.PI / 2))
    for (const i of range(sides)) {
      const a = i / sides * Math.PI * 2
      corner(Math.cos(a) * Math.cos(up) * r, Math.sin(up) * r, Math.sin(a) * Math.cos(up) * r, color)
      if (row) indices.push((row - 1) * sides + i, (row - 1) * sides + (i + 1) % sides, row * sides + i, (row - 1) * sides + (i + 1) % sides, row * sides + (i + 1) % sides, row * sides + i)
    }
  }
  /** A small round thing in the sky, `a` round and `up` above the edge of the land. */
  const disc = (a: number, up: number, wide: number, far: number, color: Color3, edge = color) => {
    const base = positions.length / 3, at = [Math.cos(a) * Math.cos(up), Math.sin(up), Math.sin(a) * Math.cos(up)], side = [-Math.sin(a), 0, Math.cos(a)], over = [-Math.cos(a) * Math.sin(up), Math.cos(up), -Math.sin(a) * Math.sin(up)], n = wide > 2 ? 32 : 6
    corner(at[0] * far, at[1] * far, at[2] * far, color)
    for (const i of range(n)) {
      const t = i / n * Math.PI * 2, u = Math.cos(t) * wide, v = Math.sin(t) * wide
      corner(at[0] * far + side[0] * u + over[0] * v, at[1] * far + side[1] * u + over[1] * v, at[2] * far + side[2] * u + over[2] * v, edge)
      indices.push(base, base + 1 + i, base + 1 + (i + 1) % n)
    }
  }
  for (const i of range(160)) {
    const up = (0.56 + rand(i * 3) * 0.42) * Math.PI / 2
    disc(rand(i * 2) * Math.PI * 2, up, 0.22 + rand(i) * 0.2, r * 0.985, Color3.Lerp(tone(up / (Math.PI / 2)), Color3.FromHexString('#d9e6d2'), 0.25 + rand(i) * 0.5))
  }
  {
    const a = -Math.PI / 2, up = 0.98, back = tone(up / (Math.PI / 2))
    disc(a + 0.2, up, 24, r * 0.98, Color3.Lerp(back, Color3.FromHexString('#dfeacb'), 0.34), back)
    disc(a + 0.2, up, 3.6, r * 0.97, Color3.FromHexString('#e9efd2'))
  }
  const data = new VertexData(), mesh = new Mesh(name, scene)
  Object.assign(data, { positions, normals, colors, indices })
  data.applyToMesh(mesh)
  mesh.material = paint
  mesh.alwaysSelectAsActiveMesh = true
  mesh.isPickable = false
  return mesh
}
