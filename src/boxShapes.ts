import { CreateBoxVertexData } from '@babylonjs/core/Meshes/Builders/boxBuilder'

// A box whose edges are eased: each face shrinks inside its outline, and strips join the
// faces. The flat light turns each strip into a clean cut, for the same 24 vertices.
const cube = CreateBoxVertexData({ size: 2 })
export const cubeAt = Array.from(cube.positions!)
const cubeNormals = Array.from(cube.normals!)
const cubeUvs = Array.from(cube.uvs!)
export const cubeIndices = Array.from(cube.indices!)
const easedIndices = (() => {
  const at = (i: number) => cubeAt.slice(i * 3, i * 3 + 3)
  const indices = cubeIndices.slice()
  const [a, b, c] = indices.map(at)
  const cross = (p: number[], q: number[], r: number[]) => {
    const u = q.map((v, k) => v - p[k])
    const w = r.map((v, k) => v - p[k])
    return [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]]
  }
  const along = (p: number[], q: number[]) => p[0] * q[0] + p[1] * q[1] + p[2] * q[2]
  const winding = Math.sign(along(cross(a, b, c), cubeNormals.slice(indices[0] * 3, indices[0] * 3 + 3)))
  const inset = (i: number) => at(i).map((v, k) => cubeNormals[i * 3 + k] ? v : v * 0.8)
  const add = (i: number, j: number, k: number) => {
    const [p, q, r] = [i, j, k].map(inset)
    const outward = along(cross(p, q, r), p.map((v, n) => v + q[n] + r[n]))
    indices.push(i, ...(Math.sign(outward) === winding ? [j, k] : [k, j]))
  }
  const same = (i: number, j: number) => at(i).every((v, k) => v === at(j)[k])
  const twin = (i: number, face: number) => [0, 1, 2, 3].map((k) => face * 4 + k).find((j) => same(i, j))
  for (let face = 0; face < 6; face++) for (let other = face + 1; other < 6; other++) {
    const shared = [0, 1, 2, 3].map((k) => face * 4 + k).filter((i) => twin(i, other) !== undefined)
    if (shared.length !== 2) continue
    const [i, j] = shared
    add(i, j, twin(j, other)!)
    add(i, twin(j, other)!, twin(i, other)!)
  }
  for (let i = 0; i < 24; i++) {
    const corner = Array.from({ length: 24 }, (_, j) => j).filter((j) => same(i, j))
    if (corner[0] === i) add(corner[0], corner[1], corner[2])
  }
  return indices
})()
const widestEase = 0.075
// Lines, trims and thin plates stay plain: their edges are too small to see.
const thinnestEased = 0.1

/** Corner positions and triangles of a box with eased edges, before it is placed. */
export function easedBoxData(width: number, height: number, depth: number) {
  const size = [width || 1, height || 1, depth || 1]
  const least = Math.min(...size)
  const ease = least < thinnestEased ? 0 : Math.min(widestEase, least * 0.3)
  return {
    positions: cubeAt.map((v, i) => v * (size[i % 3] / 2 - (cubeNormals[i] ? 0 : ease))),
    normals: cubeNormals,
    uvs: cubeUvs,
    indices: ease ? easedIndices : cubeIndices,
  }
}
