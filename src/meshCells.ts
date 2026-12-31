import { Material } from '@babylonjs/core/Materials/material'
import { Vector3 } from '@babylonjs/core/Maths/math.vector'
import { Mesh } from '@babylonjs/core/Meshes/mesh'
import type { Node } from '@babylonjs/core/node'
import type { SubMesh } from '@babylonjs/core/Meshes/subMesh'
import type { Scene } from '@babylonjs/core/scene'
import type { FarJob, FarLook } from './farShape'
import { farErrors, farFrom, pickCells, pickSeen, runs, touchCells, type Cells, type Touches } from './meshCells.hot'

// How far away a piece is still drawn, by its longest side in metres. Past that it is only
// a few pixels on a phone: a rivet at 18 m, a cup at 38 m, a stool at 95 m.
export const reaches: readonly (readonly [size: number, metres: number])[] = [[0.12, 18], [0.35, 38], [1, 95], [Infinity, Infinity]]

type Drawn = { _draw: (part: SubMesh, fillMode: number, copies?: number) => Mesh }
type Cut = { local: Float32Array; cells: Cells; place: number }
const cuts = new WeakMap<Mesh, Cut>()
// Cut meshes still without a far look.
const waiting = new WeakMap<Scene, Mesh[]>()
const mostCells = runs.length / 2
// The wind moves flags and leaves a little beyond the place they were built in.
const sway = 0.1
// Things stand on round numbers: with its edges a little aside, no cell depends on how a sum was rounded.
const aside = 0.0137
const corner = new Vector3()

// One merged world mesh is always on screen, so all of it would be drawn in every frame. This cuts it
// into square cells of `size` metres, each with its large and its small pieces apart, and leaves out the
// cells out of view and the small pieces far away (`fades` off keeps those). Nothing moves and no corner is
// added: only the order of the triangles changes. Pieces must lie one after another, as every batch lays them.
// The mesh stays one thing to the engine, so its paint is set up once however many cells are drawn.
export function cutIntoCells(mesh: Mesh, size = 10, fades = true) {
  const at = mesh.getVerticesData('position'), indices = mesh.getIndices()
  if (!at || !indices || !indices.length || cuts.has(mesh)) return mesh
  const found = new Map<number, { reach: number; spans: number[]; count: number; box: number[] }>()
  for (let from = 0, i = 0; from < indices.length; from = i) {
    // A piece ends where the next triangle uses only corners that have not been seen.
    let top = -1, x0 = Infinity, y0 = Infinity, z0 = Infinity, x1 = -Infinity, y1 = -Infinity, z1 = -Infinity
    for (i = from; i < indices.length; i += 3) {
      if (i > from && Math.min(indices[i], indices[i + 1], indices[i + 2]) > top) break
      for (let k = i; k < i + 3; k++) {
        const corner = indices[k], x = at[corner * 3], y = at[corner * 3 + 1], z = at[corner * 3 + 2]
        if (corner > top) top = corner
        if (x < x0) x0 = x
        if (x > x1) x1 = x
        if (y < y0) y0 = y
        if (y > y1) y1 = y
        if (z < z0) z0 = z
        if (z > z1) z1 = z
      }
    }
    // A millimetre of slack: a piece exactly on a border falls on the same side however its corners were summed.
    const long = Math.max(x1 - x0, y1 - y0, z1 - z0) + 0.001, tier = fades ? reaches.findIndex(([most]) => long < most) : reaches.length - 1
    // Sorted by size first and then by place, so that neighbours are often drawn in one go.
    const key = (tier * 1024 + Math.floor(((x0 + x1) / 2 + 0.001) / size + aside) + 512) * 1024 + Math.floor(((z0 + z1) / 2 + 0.001) / size + aside) + 512
    let cell = found.get(key)
    if (!cell) found.set(key, cell = { reach: reaches[tier][1], spans: [], count: 0, box: [x0, y0, z0, x1, y1, z1] })
    cell.spans.push(from, i)
    cell.count += i - from
    const { box } = cell
    if (x0 < box[0]) box[0] = x0
    if (y0 < box[1]) box[1] = y0
    if (z0 < box[2]) box[2] = z0
    if (x1 > box[3]) box[3] = x1
    if (y1 > box[4]) box[4] = y1
    if (z1 > box[5]) box[5] = z1
  }
  if (found.size < 2 || found.size > mostCells) return mesh
  const list = [...found].sort(([a], [b]) => a - b).map(([, cell]) => cell)
  const order = new Uint32Array(indices.length)
  const cells: Cells = { count: list.length, boxes: new Float32Array(list.length * 6), spans: new Uint32Array(list.length * 2), far: new Uint32Array(list.length * farErrors.length * 2), reach: Float32Array.from(list, ({ reach }) => reach) }
  let next = 0
  list.forEach(({ spans, count }, c) => {
    cells.spans.set([next, count], c * 2)
    for (let s = 0; s < spans.length; s += 2) for (let k = spans[s]; k < spans[s + 1]; k++) order[next++] = indices[k]
  })
  mesh.setIndices(order, at.length / 3)
  cuts.set(mesh, { local: Float32Array.from(list.flatMap(({ box }) => box)), cells, place: -1 })
  const scene = mesh.getScene()
  if (!waiting.has(scene)) waiting.set(scene, [])
  waiting.get(scene)!.push(mesh)
  mesh.onDisposeObservable.addOnce(stopWaiting)
  drawCells(mesh, mesh, false)
  return mesh
}

function pickView(mesh: Mesh, afar: boolean) {
  const scene = mesh.getScene(), camera = scene.activeCamera, cells = placedCells(mesh)!
  // Shadows and reflections are made of whole cells, small pieces and all.
  if (!camera || scene._isInIntermediateRendering()) return afar ? 0 : pickCells(cells, scene.frustumPlanes)
  const { x, y, z } = camera.globalPosition
  return pickSeen(cells, scene.frustumPlanes, afar, x, y, z, pixelsPerMetre(scene))
}

/**
 * Makes the far looks of all cut meshes and figures that have none yet. A worker does the thinking; the page only
 * hands over one mesh at a time and takes in the answer, each in a frame of its own.
 */
export async function makeFarLooks(scene: Scene) {
  const list = waiting.get(scene)
  if (!list?.length || typeof Worker === 'undefined') return
  const worker = new Worker(new URL('./farShape.worker.ts', import.meta.url), { type: 'module' })
  const think = (job: FarJob) => new Promise<FarLook>((resolve, reject) => {
    worker.onmessage = ({ data }) => resolve(data)
    worker.onerror = reject
    worker.onmessageerror = reject
    worker.postMessage(job, [job.positions.buffer, job.normals.buffer, job.indices.buffer, job.spans.buffer, ...job.colors ? [job.colors.buffer] : []])
  })
  try {
    while (list.length) {
      await new Promise((resolve) => { setTimeout(resolve, 16) })
      if (scene.isDisposed) return
      const mesh = list.shift()!, cells = cuts.get(mesh)?.cells
      if (mesh.isDisposed() || !canThin(mesh)) continue
      const colors = mesh.getVerticesData('color'), indices = Uint32Array.from(mesh.getIndices()!)
      const look = await think({
        positions: Float32Array.from(mesh.getVerticesData('position')!), normals: Float32Array.from(mesh.getVerticesData('normal')!),
        colors: colors && Float32Array.from(colors), indices, spans: cells ? cells.spans.slice() : Uint32Array.of(0, indices.length),
      })
      if (mesh.isDisposed()) continue
      if (cells) wearCells(mesh, cells, look)
      else wearFigure(mesh, look)
    }
  } finally {
    worker.terminate()
  }
}

// Pictures would slide on a surface with fewer corners, and bones and morphs bend the ones left out.
const canThin = (mesh: Mesh) => mesh.getVerticesDataKinds().every((kind) => /^(position|normal|color|uv2?|world\d|matrix)$/.test(kind))
  && mesh.isVerticesDataPresent('normal') && !mesh.morphTargetManager && !mesh.material?.getActiveTextures().length

// Minimum source index count and triangle savings required before creating a separate `afar` twin mesh.
const minFarIndices = 18_000
const minFarSavingsRatio = 0.25

function wearCells(mesh: Mesh, cells: Cells, { indices, far }: FarLook) {
  if (!indices.length) return
  const sourceIndices = mesh.getTotalIndices()
  if (sourceIndices < minFarIndices) return
  // Check whether the coarsest level actually saves enough triangles to justify a second draw call.
  const levels = farErrors.length
  let farTotal = 0
  for (let c = 0; c < cells.count; c++) {
    let best = cells.spans[c * 2 + 1]
    for (let level = 0; level < levels; level++) {
      const len = far[(c * levels + level) * 2 + 1]
      if (len > 0 && len < best) best = len
    }
    farTotal += best
  }
  if (farTotal > sourceIndices * (1 - minFarSavingsRatio)) return
  const twin = farMesh(mesh, indices)
  twin.parent = mesh
  twin.alwaysSelectAsActiveMesh = true
  twin.freezeWorldMatrix()
  drawCells(twin, mesh, true)
  cells.far = far
}

// A figure is swapped as a whole, so each of its looks is a mesh of its own.
function wearFigure(mesh: Mesh, { indices, far }: FarLook) {
  const scene = mesh.getScene()
  farErrors.forEach((error, level) => {
    if (!far[level * 2 + 1]) return
    const twin = farMesh(mesh, indices.slice(far[level * 2], far[level * 2] + far[level * 2 + 1]))
    looks.get(scene)!.push({ mesh, twin, error })
    mesh.addLODLevel(farFrom(error, pixelsPerMetre(scene)), twin)
  })
}

// The corners stay shared: only the list of triangles is new.
function farMesh(mesh: Mesh, indices: Uint32Array) {
  const twin = new Mesh(`${mesh.name} afar`, mesh.getScene())
  for (const kind of mesh.getVerticesDataKinds()) {
    const buffer = mesh.getVertexBuffer(kind)
    if (buffer && !buffer.getIsInstanced()) twin.setVerticesBuffer(buffer, false)
  }
  twin.setIndices(indices, mesh.getTotalVertices())
  // Clear only the twin's own CPU index copy (never call clearCachedData() here, because vertex buffers are shared with source).
  if (twin.geometry) {
    const geom = twin.geometry as unknown as { _totalIndices: number; _indices: number[] }
    geom._totalIndices = indices.length
    geom._indices = []
  }
  twin.material = mesh.material
  twin.sideOrientation = mesh.sideOrientation
  twin.receiveShadows = mesh.receiveShadows
  twin.isPickable = false
  return twin
}

/** How many pixels a metre takes a metre away from the camera. */
function pixelsPerMetre(scene: Scene) {
  return scene.getEngine().getRenderHeight() / (2 * Math.tan((scene.activeCamera?.fov ?? 0.9) / 2))
}

const looks = new WeakMap<Scene, { mesh: Mesh; twin: Mesh; error: number }[]>()
/** Figures that move as a whole and never bend: they get far looks as well, each at its own distance. */
export function thinAfar(scene: Scene, figures: readonly Mesh[]) {
  if (!waiting.has(scene)) waiting.set(scene, [])
  waiting.get(scene)!.push(...figures.filter((mesh) => mesh.getTotalIndices() >= 4500))
  if (looks.has(scene)) return
  looks.set(scene, [])
  // A sharper or larger picture shows a detail from further away.
  const engine = scene.getEngine(), resized = engine.onResizeObservable.add(() => {
    for (const { mesh, twin, error } of looks.get(scene)!) if (!mesh.isDisposed()) {
      mesh.removeLODLevel(twin)
      mesh.addLODLevel(farFrom(error, pixelsPerMetre(scene)), twin)
    }
  })
  scene.onDisposeObservable.addOnce(() => { engine.onResizeObservable.remove(resized) })
}

/** The cells of a cut mesh, where they stand in the world now. */
export function placedCells(mesh: Mesh) {
  const cut = cuts.get(mesh)
  if (!cut) return
  const world = mesh.getWorldMatrix()
  if (cut.place !== world.updateFlag) {
    cut.place = world.updateFlag
    const { local, cells: { boxes } } = cut
    for (let i = 0; i < local.length; i += 6) {
      boxes.fill(Infinity, i, i + 3)
      boxes.fill(-Infinity, i + 3, i + 6)
      for (let k = 0; k < 8; k++) {
        Vector3.TransformCoordinatesFromFloatsToRef(local[k & 1 ? i + 3 : i], local[k & 2 ? i + 4 : i + 1], local[k & 4 ? i + 5 : i + 2], world, corner)
        boxes[i] = Math.min(boxes[i], corner.x)
        boxes[i + 1] = Math.min(boxes[i + 1], corner.y)
        boxes[i + 2] = Math.min(boxes[i + 2], corner.z)
        boxes[i + 3] = Math.max(boxes[i + 3], corner.x)
        boxes[i + 4] = Math.max(boxes[i + 4], corner.y)
        boxes[i + 5] = Math.max(boxes[i + 5], corner.z)
      }
      for (let k = 0; k < 6; k++) boxes[i + k] += k < 3 ? -sway : sway
    }
  }
  return cut.cells
}

/** Cuts still scenery that is large enough to gain from it. Nothing is ever left out but what is out of view. */
export function cutScenery(mesh: Mesh) {
  if (mesh.getTotalIndices() < 9000 || mesh.subMeshes?.length !== 1 || mesh.hasThinInstances || mesh.hasInstances
    || !mesh.isWorldMatrixFrozen || mesh.geometry?.meshes.length !== 1 || mesh.material?.needAlphaBlendingForMesh(mesh)) return
  cutIntoCells(mesh, 10, false)
}

// Scenery taken away before its turn, or the list would hold on to it for good.
function stopWaiting(gone: Node) {
  const list = waiting.get(gone.getScene()), at = list?.indexOf(gone as Mesh) ?? -1
  if (at >= 0) list!.splice(at, 1)
}

// Apart from where the lists are made: a function written there keeps all of them for as long as the mesh is drawn.
const drawCells = (drawn: Mesh, cut: Mesh, afar: boolean) => drawInRuns(drawn, () => pickView(cut, afar))

function drawInRuns(mesh: Mesh, pick: () => number) {
  const drawn = mesh as unknown as Drawn, whole = drawn._draw, engine = mesh.getEngine()
  drawn._draw = function (part, fillMode, copies) {
    if (fillMode !== Material.TriangleFillMode) return whole.call(this, part, fillMode, copies)
    for (let i = 0, end = pick(); i < end; i += 2) engine.drawElementsType(fillMode, runs[i], runs[i + 1], copies)
    return mesh
  }
}

// A second drawing of a mesh cut into cells, kept to the cells in view that `touches` picks in every frame.
export function sameCells(source: Mesh, copy: Mesh, touches: Touches) {
  if (cuts.has(source)) drawInRuns(copy, () => touchCells(placedCells(source)!, source.getScene().frustumPlanes, touches))
}
