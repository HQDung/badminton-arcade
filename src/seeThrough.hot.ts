import { boxStride, type Clusters } from './sceneObjects'

// Whatever stands between the camera and the walker turns see-through as a
// whole, as if it were glass. Each slot holds one such thing.
// The busiest spot, by the club's entrance, needs 47. A multiple of 8.
export const slots = 48
export const ghostAlpha = 0.16
const none = -1
export const seeThrough = {
  things: new Float32Array(0),
  // Which things fade together (clusterThings).
  cluster: new Int32Array(0),
  first: new Int32Array(0),
  links: new Int32Array(0),
  hit: new Uint8Array(0),
  feet: 0,
  // Slots in use, always packed from the start of the arrays.
  count: 0,
  thing: new Int32Array(slots).fill(none),
  // 0 is whole, 1 is as see-through as it gets.
  fade: new Float32Array(slots),
  // For the shader: x0, z0, x1, z1 and y0, y1, opacity, unused.
  sides: new Float32Array(slots * 4),
  spans: new Float32Array(slots * 4),
  // A box round all of them.
  low: new Float32Array(3),
  high: new Float32Array(3),
}
const wanted = new Uint8Array(slots)
const heights = new Float32Array([0.35, 0.95, 1.65])
// Room round a thing, and the gap kept in front of the walker, so that what is
// beside or behind them stays whole.
const margin = 0.2
const clearance = 0.5
// Whatever comes this close to the lens fills the view, wherever the walker is.
const lens = 1

function crosses(i: number, ex: number, ey: number, ez: number, dx: number, dy: number, dz: number, reach: number) {
  const box = seeThrough.things
  let enter = 0
  let exit = reach
  for (let axis = 0; axis < 3; axis++) {
    const from = axis === 0 ? ex : axis === 1 ? ey : ez
    const step = axis === 0 ? dx : axis === 1 ? dy : dz
    const room = axis === 1 ? 0 : margin
    const low = box[i + axis] - room
    const high = box[i + axis + 3] + room
    if (Math.abs(step) < 1e-6) {
      if (from < low || from > high) return false
    } else {
      const a = (low - from) / step
      const b = (high - from) / step
      enter = Math.max(enter, Math.min(a, b))
      exit = Math.min(exit, Math.max(a, b))
      if (enter >= exit) return false
    }
  }
  return true
}

// The roof over the walker's head: it stays as long as the camera is under it.
function overhead(i: number, ey: number, x: number, feet: number, z: number) {
  const { things } = seeThrough
  return things[i + 1] > ey && things[i + 1] < feet + 6
    && things[i + 3] - things[i] > 3 && things[i + 5] - things[i + 2] > 3
    && x > things[i] && x < things[i + 3] && z > things[i + 2] && z < things[i + 5]
}

function hides(i: number, ex: number, ey: number, ez: number, x: number, feet: number, z: number) {
  for (let k = 0; k < heights.length; k++) {
    const dx = x - ex
    const dy = feet + heights[k] - ey
    const dz = z - ez
    const reach = 1 - clearance / Math.max(clearance, Math.hypot(dx, dy, dz))
    if (crosses(i, ex, ey, ez, dx, dy, dz, reach)) return true
  }
  return false
}

// Eye, then the walker's feet. Returns whether anything changed on screen.
export function stepSeeThrough(ex: number, ey: number, ez: number, x: number, feet: number, z: number, on: boolean, dt: number) {
  const { things, thing, fade, sides, spans, cluster, first, links, hit } = seeThrough
  wanted.fill(0)
  hit.fill(0)
  seeThrough.feet = feet
  if (on) {
    const x0 = Math.min(ex, x) - lens
    const x1 = Math.max(ex, x) + lens
    const z0 = Math.min(ez, z) - lens
    const z1 = Math.max(ez, z) + lens
    for (let i = 0; i < things.length; i += boxStride) {
      // Most things are nowhere near the line of sight.
      if (things[i] > x1 || things[i + 3] < x0 || things[i + 2] > z1 || things[i + 5] < z0) continue
      if (overhead(i, ey, x, feet, z)) continue
      const near = Math.hypot(Math.max(things[i] - ex, 0, ex - things[i + 3]),
        Math.max(things[i + 1] - ey, 0, ey - things[i + 4]), Math.max(things[i + 2] - ez, 0, ez - things[i + 5])) < lens
      if (near || hides(i, ex, ey, ez, x, feet, z)) hit[cluster[i / boxStride]] = 1
    }
    for (let i = 0; i < things.length; i += boxStride) {
      if (overhead(i, ey, x, feet, z)) continue
      let link = first[i / boxStride]
      const end = first[i / boxStride + 1]
      while (link < end && !hit[links[link]]) link++
      if (link === end) continue
      let slot = 0
      while (slot < seeThrough.count && thing[slot] !== i) slot++
      if (slot === slots) continue
      if (slot === seeThrough.count) {
        thing[slot] = i
        fade[slot] = 0
        seeThrough.count++
      }
      wanted[slot] = 1
    }
  }
  let changed = false
  let kept = 0
  const { low, high } = seeThrough
  low.fill(Infinity)
  high.fill(-Infinity)
  const ease = 1 - Math.exp(-Math.max(0, dt) * 10)
  for (let slot = 0; slot < seeThrough.count; slot++) {
    const goal = wanted[slot]
    let next = fade[slot] + (goal - fade[slot]) * ease
    if (Math.abs(goal - next) < 0.01) next = goal
    if (next !== fade[slot]) changed = true
    // Whole again: give the slot back.
    if (next === 0 && goal === 0) {
      changed = true
      continue
    }
    const i = thing[slot]
    thing[kept] = i
    fade[kept] = next
    const at = kept * 4
    sides[at] = things[i]
    sides[at + 1] = things[i + 2]
    sides[at + 2] = things[i + 3]
    sides[at + 3] = things[i + 5]
    spans[at] = things[i + 1]
    spans[at + 1] = things[i + 4]
    spans[at + 2] = 1 - next * (1 - ghostAlpha)
    for (let k = 0; k < 3; k++) {
      low[k] = Math.min(low[k], things[i + k] - 0.1)
      high[k] = Math.max(high[k], things[i + 3 + k] + 0.1)
    }
    kept++
  }
  seeThrough.count = kept
  return changed
}

// Takes along only the copies standing where something fades; returns how many.
export function pickFading(from: Float32Array, count: number, to: Float32Array) {
  const { low, high } = seeThrough
  let n = 0
  for (let at = 0; at < count * 16; at += 16) {
    const x = from[at + 12], z = from[at + 14]
    if (x < low[0] || x > high[0] || z < low[2] || z > high[2]) continue
    for (let k = 0; k < 16; k++) to[n + k] = from[at + k]
    n += 16
  }
  return n / 16
}

// Swaps in a new list of things. Those already fading keep their slot.
export function placeThings(next: Clusters, hit: Uint8Array<ArrayBuffer>) {
  const { things } = next
  const { thing, fade, sides, spans } = seeThrough
  let kept = 0
  for (let slot = 0; slot < seeThrough.count; slot++) {
    const at = slot * 4
    let i = 0
    while (i < things.length && !(things[i] === sides[at] && things[i + 2] === sides[at + 1] && things[i + 3] === sides[at + 2]
      && things[i + 5] === sides[at + 3] && things[i + 1] === spans[at] && things[i + 4] === spans[at + 1])) i += boxStride
    if (i >= things.length) continue
    thing[kept] = i
    fade[kept] = fade[slot]
    for (let k = 0; k < 4; k++) {
      sides[kept * 4 + k] = sides[at + k]
      spans[kept * 4 + k] = spans[at + k]
    }
    kept++
  }
  seeThrough.count = kept
  seeThrough.things = things
  seeThrough.cluster = next.cluster
  seeThrough.first = next.first
  seeThrough.links = next.links
  seeThrough.hit = hit
}

// Whether a slot in use reaches into the given box.
export function touchesHidden(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number) {
  const { sides, spans } = seeThrough
  for (let slot = 0; slot < seeThrough.count; slot++) {
    const at = slot * 4
    if (x1 > sides[at] && x0 < sides[at + 2] && z1 > sides[at + 1] && z0 < sides[at + 3]
      && y1 > spans[at] && y0 < spans[at + 1]) return true
  }
  return false
}

// The same for a list of boxes.
export function hidesAny(boxes: Float32Array) {
  for (let i = 0; i < boxes.length; i += boxStride) {
    if (touchesHidden(boxes[i], boxes[i + 1], boxes[i + 2], boxes[i + 3], boxes[i + 4], boxes[i + 5])) return true
  }
  return false
}
