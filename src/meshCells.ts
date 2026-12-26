import { SubMesh } from '@babylonjs/core/Meshes/subMesh'
import type { Mesh } from '@babylonjs/core/Meshes/mesh'
import type { Plane } from '@babylonjs/core/Maths/math.plane'

// How far away a piece is still drawn, by its longest side in metres. Past that it is only
// a few pixels on a phone: a rivet at 18 m, a cup at 38 m, a stool at 95 m.
export const reaches: readonly (readonly [size: number, metres: number])[] = [[0.12, 18], [0.35, 38], [1, 95], [Infinity, Infinity]]

// One merged world mesh is always on screen, so all of it would be drawn in every frame. This cuts it
// into square cells of `size` metres, each with its large and its small pieces apart, and the camera
// leaves out the cells behind it and the small pieces far away. Nothing moves and no corner is added:
// only the order of the triangles changes. Pieces must lie one after another, as every batch lays them.
export function cutIntoCells(mesh: Mesh, size = 32) {
  const at = mesh.getVerticesData('position'), indices = mesh.getIndices()
  if (!at || !indices || !indices.length) return mesh
  const cells = new Map<number, { reach: number; spans: number[]; count: number }>()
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
    const long = Math.max(x1 - x0, y1 - y0, z1 - z0) + 0.001, tier = reaches.findIndex(([most]) => long < most)
    const key = ((Math.floor(((x0 + x1) / 2 + 0.001) / size) + 512) * 1024 + Math.floor(((z0 + z1) / 2 + 0.001) / size) + 512) * reaches.length + tier
    let cell = cells.get(key)
    if (!cell) cells.set(key, cell = { reach: reaches[tier][1], spans: [], count: 0 })
    cell.spans.push(from, i)
    cell.count += i - from
  }
  if (cells.size < 2) return mesh
  const order = new Uint32Array(indices.length)
  let next = 0
  for (const { spans } of cells.values()) for (let s = 0; s < spans.length; s += 2) for (let k = spans[s]; k < spans[s + 1]; k++) order[next++] = indices[k]
  mesh.setIndices(order, at.length / 3)
  mesh.subMeshes.length = 0
  let start = 0
  for (const { reach, count } of cells.values()) {
    const part = SubMesh.CreateFromIndices(0, start, count, mesh)
    start += count
    if (reach !== Infinity) keepNear(part, reach)
  }
  return mesh
}

// A second drawing of a mesh cut into cells, kept to the cells that touch a box given anew in every frame.
export function sameCells(source: Mesh, copy: Mesh, low: ArrayLike<number>, high: ArrayLike<number>) {
  if (source.subMeshes.length < 2) return
  // Cells are asked one by one only when the mesh as a whole is not forced into view.
  copy.alwaysSelectAsActiveMesh = false
  copy.isInFrustum = () => true
  copy.subMeshes.length = 0
  for (const { indexStart, indexCount } of source.subMeshes) {
    const part = SubMesh.CreateFromIndices(0, indexStart, indexCount, copy)
    part.isInFrustum = function () {
      const { minimumWorld: a, maximumWorld: b } = this.getBoundingInfo().boundingBox
      return a.x < high[0] && b.x > low[0] && a.y < high[1] && b.y > low[1] && a.z < high[2] && b.z > low[2]
    }
  }
}

function keepNear(part: SubMesh, reach: number) {
  const inView = part.isInFrustum
  part.isInFrustum = function (planes: Plane[]) {
    const camera = this.getMesh().getScene().activeCamera
    if (camera) {
      const { minimumWorld: low, maximumWorld: high } = this.getBoundingInfo().boundingBox, { x, y, z } = camera.globalPosition
      const dx = Math.max(low.x - x, 0, x - high.x), dy = Math.max(low.y - y, 0, y - high.y), dz = Math.max(low.z - z, 0, z - high.z)
      if (dx * dx + dy * dy + dz * dz > reach * reach) return false
    }
    return inView.call(this, planes)
  }
}
