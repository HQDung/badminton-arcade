import { VertexBuffer } from '@babylonjs/core/Buffers/buffer'
import { Vector3 } from '@babylonjs/core/Maths/math.vector'
import type { Mesh } from '@babylonjs/core/Meshes/mesh'
import type { AbstractMesh } from '@babylonjs/core/Meshes/abstractMesh'
import type { Rect } from './walkmap'

// Finds the separate things in a scene that is drawn as one merged mesh: blocks
// that touch belong to one thing. Six numbers per box: x0, y0, z0, x1, y1, z1.
export const boxStride = 6
// Blocks that end below this height are ground: slabs, kerbs, painted lines.
const groundTop = 0.3
// Wider than twice the room the shader leaves round a thing (seeThrough.ts), so
// nothing standing close to a wall is cut in half when the wall fades.
const touch = 0.13

// Merges touching blocks while the result stays within `span` metres each way,
// so a long fence or stand goes piece by piece instead of all at once. The walls
// and ceilings of `rooms` stay apart: only the side facing the camera should go
// while the walker is in there.
export function groupBlocks(blocks: ArrayLike<number>, span = 13, rooms: readonly Rect[] = []) {
  const apart = (at: number) => {
    if (Math.max(blocks[at + 3] - blocks[at], blocks[at + 4] - blocks[at + 1], blocks[at + 5] - blocks[at + 2]) < 2.4) return false
    const x = (blocks[at] + blocks[at + 3]) / 2
    const z = (blocks[at + 2] + blocks[at + 5]) / 2
    return rooms.some((room) => x > room.x0 - 0.5 && x < room.x1 + 0.5 && z > room.z0 - 0.5 && z < room.z1 + 0.5)
  }
  const order: number[] = []
  for (let i = 0; i < blocks.length; i += boxStride) if (blocks[i + 4] > groundTop) order.push(i)
  order.sort((a, b) => blocks[a] - blocks[b])
  const count = order.length
  const alone = order.map(apart)
  const owner = Array.from({ length: count }, (_, i) => i)
  const find = (i: number) => {
    while (owner[i] !== i) i = owner[i] = owner[owner[i]]
    return i
  }
  const box = new Float64Array(count * boxStride)
  order.forEach((from, i) => { for (let k = 0; k < boxStride; k++) box[i * boxStride + k] = blocks[from + k] })
  for (let i = 0; i < count; i++) {
    const a = order[i]
    if (alone[i]) continue
    for (let j = i + 1; j < count; j++) {
      const b = order[j]
      if (blocks[b] > blocks[a + 3] + touch) break
      if (alone[j]) continue
      if (blocks[b + 2] > blocks[a + 5] + touch || blocks[a + 2] > blocks[b + 5] + touch
        || blocks[b + 1] > blocks[a + 4] + touch || blocks[a + 1] > blocks[b + 4] + touch) continue
      const m = find(i) * boxStride
      const n = find(j) * boxStride
      if (m === n) continue
      if (Math.max(box[m + 3], box[n + 3]) - Math.min(box[m], box[n]) > span
        || Math.max(box[m + 5], box[n + 5]) - Math.min(box[m + 2], box[n + 2]) > span) continue
      for (let k = 0; k < 3; k++) {
        box[m + k] = Math.min(box[m + k], box[n + k])
        box[m + 3 + k] = Math.max(box[m + 3 + k], box[n + 3 + k])
      }
      owner[n / boxStride] = m / boxStride
    }
  }
  const roots = order.map((_, i) => i).filter((i) => find(i) === i).map((i) => i * boxStride)
  const size = (at: number) => (box[at + 3] - box[at]) * (box[at + 4] - box[at + 1]) * (box[at + 5] - box[at + 2])
  roots.sort((a, b) => size(b) - size(a))
  const kept: number[] = []
  for (const at of roots) {
    // A small thing in the corner of a big one's outline, such as a letterbox
    // under the eaves, goes with it instead of being cut where the outline ends.
    const host = kept.find((big) => size(at) < size(big) * 0.1 && [0, 1, 2].every((k) =>
      box[at + k] < box[big + k + 3] + touch && box[at + k + 3] > box[big + k] - touch
      && box[at + k] > box[big + k] - 0.5 && box[at + k + 3] < box[big + k + 3] + 0.5))
    if (host === undefined) {
      kept.push(at)
      continue
    }
    for (let k = 0; k < 3; k++) {
      box[host + k] = Math.min(box[host + k], box[at + k])
      box[host + 3 + k] = Math.max(box[host + 3 + k], box[at + 3 + k])
    }
  }
  return new Float32Array(kept.flatMap((at) => Array.from(box.subarray(at, at + boxStride))))
}

// What fades with what. `cluster` numbers the things so that whatever hangs on
// another shares its number: a banner on its gate, a sign on its shop. A thing
// can also hang between several, as an emblem does across two walls; `links`
// lists, from `first[i]` to `first[i + 1]`, every cluster it goes along with.
export type Clusters = {
  things: Float32Array<ArrayBuffer>
  cluster: Int32Array<ArrayBuffer>
  first: Int32Array<ArrayBuffer>
  links: Int32Array<ArrayBuffer>
}

export function clusterThings(things: ArrayLike<number>): Clusters {
  const count = things.length / boxStride
  const cluster = new Int32Array(count).fill(-1)
  const hanging: number[] = []
  const resting: number[] = []
  const reached: number[] = []
  for (let i = 0; i < count; i++) {
    const at = i * boxStride
    const width = Math.min(things[at + 3] - things[at], things[at + 5] - things[at + 2])
    const raised = things[at + 1] > 0.8 && things[at + 1] < 10
    if (raised && width < 3) hanging.push(i)
    else {
      // A roof or balcony goes along with its walls, but does not take them along.
      if (raised && width < 11) resting.push(i)
      cluster[i] = i
      reached.push(i)
    }
  }
  const touching = (i: number, j: number) => {
    const a = i * boxStride
    const b = j * boxStride
    for (let k = 0; k < 3; k++) if (things[a + k] > things[b + 3 + k] + touch || things[b + k] > things[a + 3 + k] + touch) return false
    return true
  }
  // Whether i lies inside j.
  const inside = (i: number, j: number) => {
    const a = i * boxStride
    const b = j * boxStride
    for (let k = 0; k < 3; k++) if (things[a + k] < things[b + k] - 0.05 || things[a + 3 + k] > things[b + 3 + k] + 0.05) return false
    return true
  }
  // Biggest first, so a string between a gate and a pole goes with the gate.
  const size = (i: number) => {
    const at = i * boxStride
    return (things[at + 3] - things[at]) * (things[at + 4] - things[at + 1]) * (things[at + 5] - things[at + 2])
  }
  reached.sort((a, b) => size(b) - size(a))
  // Outward from what stands on the ground, so a sign on an awning finds its shop.
  for (let next = 0; next < reached.length; next++) {
    for (const i of hanging) {
      if (cluster[i] >= 0 || !touching(i, reached[next])) continue
      cluster[i] = cluster[reached[next]]
      reached.push(i)
    }
  }
  for (const i of hanging) if (cluster[i] < 0) cluster[i] = i

  const along = Array.from(cluster, (name) => new Set([name]))
  for (const i of [...hanging, ...resting]) for (let j = 0; j < count; j++) if (j !== i && touching(i, j)) along[i].add(cluster[j])

  // What lies inside a bigger box that fades whenever it does needs no box.
  const members = new Map<number, number[]>()
  cluster.forEach((name, i) => members.set(name, [...members.get(name) ?? [], i]))
  const covered = (i: number, j: number) => inside(i, j) && [...along[i]].every((name) => along[j].has(name))
  const kept = Array.from(cluster, (_, i) => i).filter((i) =>
    // Of two that cover each other the first stays.
    !members.get(cluster[i])!.some((j) => j !== i && covered(i, j) && (j < i || !covered(j, i))))

  const first = new Int32Array(kept.length + 1)
  kept.forEach((i, at) => { first[at + 1] = first[at] + along[i].size })
  return {
    things: Float32Array.from(kept.flatMap((i) => Array.from({ length: boxStride }, (_, k) => things[i * boxStride + k]))),
    cluster: Int32Array.from(kept, (i) => cluster[i]),
    first,
    links: Int32Array.from(kept.flatMap((i) => [...along[i]])),
  }
}

const cubeFloats = 24 * 3

// World boxes of the blocks a mesh is made of. A mesh is one block, or cubes laid
// end to end; anything else counts as a single block unless it is a whole landscape.
export function blockBounds(parts: AbstractMesh[]): number[] {
  const blocks: number[] = []
  const point = new Vector3()
  for (const part of parts) {
    const at = part.getVerticesData(VertexBuffer.PositionKind)
    if (!at) continue
    const world = part.computeWorldMatrix(true)
    const copies = part.hasThinInstances ? (part as Mesh).thinInstanceGetWorldMatrices() : undefined
    const cubes = at.length % cubeFloats === 0 && !copies
    const step = cubes ? cubeFloats : at.length
    for (let copy = 0; copy < (copies?.length ?? 1); copy++) {
      const place = copies ? copies[copy].multiply(world) : world
      for (let from = 0; from < at.length; from += step) {
        let x0 = Infinity, y0 = Infinity, z0 = Infinity, x1 = -Infinity, y1 = -Infinity, z1 = -Infinity
        for (let i = from; i < from + step; i += 3) {
          Vector3.TransformCoordinatesFromFloatsToRef(at[i], at[i + 1], at[i + 2], place, point)
          x0 = Math.min(x0, point.x)
          y0 = Math.min(y0, point.y)
          z0 = Math.min(z0, point.z)
          x1 = Math.max(x1, point.x)
          y1 = Math.max(y1, point.y)
          z1 = Math.max(z1, point.z)
        }
        if (cubes || Math.max(x1 - x0, z1 - z0) < 20) blocks.push(x0, y0, z0, x1, y1, z1)
      }
    }
  }
  return blocks
}
