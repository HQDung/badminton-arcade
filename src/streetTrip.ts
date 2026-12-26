// The walk of a trip chosen on the map: along the middle of the streets, as the map
// draws it, and off them only for the last steps. No DOM or Babylon.
import { cityRoundabout } from './cityPlan'
import { streetCorners } from './cityPlaces'
import { isWalkSegmentClear, route, type Point } from './walkmap'

const ring = cityRoundabout.r - 1.4

// The round square is walked round, not through: each way over its middle gets a
// point where it meets the ring and one where it leaves it.
function roundTheSquare(way: Point[]): Point[] {
  const { x, z } = cityRoundabout
  const out: Point[] = []
  way.forEach((at, i) => {
    const last = way[i - 1]
    if (last) {
      const long = Math.hypot(at.x - last.x, at.z - last.z)
      if (long > 0.01) {
        const [ux, uz] = [(at.x - last.x) / long, (at.z - last.z) / long]
        const mid = (x - last.x) * ux + (z - last.z) * uz
        const off = Math.abs((x - last.x) * uz - (z - last.z) * ux)
        if (off < 1.5) for (const t of [mid - ring, mid + ring]) if (t > 0 && t < long) out.push({ x: last.x + ux * t, z: last.z + uz * t })
      }
    }
    if (Math.hypot(at.x - x, at.z - z) >= ring) out.push(at)
  })
  return out
}

export function tripRoute(from: Point, to: Point, open: boolean): Point[] {
  const corners = open ? roundTheSquare(streetCorners(from, to)) : []
  if (!corners.length) return route(from, to, open)
  const path: Point[] = []
  let at = { x: from.x, z: from.z }
  for (const next of [...corners, to]) {
    if (Math.hypot(next.x - at.x, next.z - at.z) < 0.05) continue
    const leg = next !== to && isWalkSegmentClear(at, next) ? [{ x: next.x, z: next.z }] : route(at, next, true)
    if (!leg.length) return route(from, to, open)
    path.push(...leg)
    at = path[path.length - 1]
  }
  return path
}
