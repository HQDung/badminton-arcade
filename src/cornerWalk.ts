// What both worlds need to walk by rectangles: pushing out of a solid, what a straight
// line hits, and the shortest way round corners. No DOM or Babylon.
import type { Point, Rect } from './walkmap'

export const playerRadius = 0.3

export function pushOut(point: Point, rect: Rect) {
  const x0 = rect.x0 - playerRadius
  const x1 = rect.x1 + playerRadius
  const z0 = rect.z0 - playerRadius
  const z1 = rect.z1 + playerRadius
  if (point.x <= x0 || point.x >= x1 || point.z <= z0 || point.z >= z1) return
  const out = [[point.x - x0, 0], [x1 - point.x, 1], [point.z - z0, 2], [z1 - point.z, 3]].sort((a, b) => a[0] - b[0])[0][1]
  if (out === 0) point.x = x0
  else if (out === 1) point.x = x1
  else if (out === 2) point.z = z0
  else point.z = z1
}

export function segmentHits(from: Point, delta: Point, rect: Rect, margin: number) {
  let enter = 0
  let exit = 1
  for (let axis = 0; axis < 2; axis++) {
    const origin = axis ? from.z : from.x
    const step = axis ? delta.z : delta.x
    const lo = (axis ? rect.z0 : rect.x0) - margin
    const hi = (axis ? rect.z1 : rect.x1) + margin
    if (Math.abs(step) < 1e-9) {
      if (origin < lo || origin > hi) return undefined
    } else {
      const a = (lo - origin) / step
      const b = (hi - origin) / step
      enter = Math.max(enter, Math.min(a, b))
      exit = Math.min(exit, Math.max(a, b))
    }
  }
  return enter < exit ? enter : undefined
}

// Legs are tried from the most promising on, and only looked at once they are the best left:
// checking them all took long enough to halt the game at the start of a walk. `sees`
// remembers which corner sees which, as it is asked.
export function shortestWay(from: Point, to: Point, nodes: readonly Point[], sees: Int8Array, clearLeg: (a: Point, b: Point) => boolean): Point[] {
  if (clearLeg(from, to)) return [to]
  const count = nodes.length
  const start = count
  const goal = count + 1
  const at = (i: number) => i === start ? from : i === goal ? to : nodes[i]
  const clear = (a: number, b: number) => {
    if (a >= count || b >= count) return clearLeg(at(a), at(b))
    const known = sees[a * count + b]
    if (known) return known > 0
    const open = clearLeg(nodes[a], nodes[b])
    sees[a * count + b] = open ? 1 : -1
    return open
  }
  const previous = new Int32Array(count + 2)
  const settled = new Uint8Array(count + 2)
  // A binary heap of legs: least length so far plus the straight line left comes first.
  const heap: { rank: number; length: number; from: number; to: number }[] = []
  const push = (leg: typeof heap[number]) => {
    let i = heap.length
    while (i > 0) {
      const up = (i - 1) >> 1
      if (heap[up].rank <= leg.rank) break
      heap[i] = heap[up]
      i = up
    }
    heap[i] = leg
  }
  const pop = () => {
    const top = heap[0]
    const last = heap.pop()!
    if (heap.length) {
      let i = 0
      for (;;) {
        let child = i * 2 + 1
        if (child >= heap.length) break
        if (child + 1 < heap.length && heap[child + 1].rank < heap[child].rank) child++
        if (heap[child].rank >= last.rank) break
        heap[i] = heap[child]
        i = child
      }
      heap[i] = last
    }
    return top
  }
  let current = start
  let length = 0
  while (current !== goal) {
    settled[current] = 1
    const a = at(current)
    for (let i = 0; i < count + 2; i++) {
      if (settled[i]) continue
      const node = at(i)
      const far = length + Math.hypot(node.x - a.x, node.z - a.z)
      push({ rank: far + Math.hypot(to.x - node.x, to.z - node.z), length: far, from: current, to: i })
    }
    let leg = heap.length ? pop() : undefined
    while (leg && (settled[leg.to] || !clear(leg.from, leg.to))) leg = heap.length ? pop() : undefined
    if (!leg) return []
    previous[leg.to] = leg.from
    current = leg.to
    length = leg.length
  }
  const path = [to]
  for (let index = previous[goal]; index !== start; index = previous[index]) path.unshift(nodes[index])
  return path
}
