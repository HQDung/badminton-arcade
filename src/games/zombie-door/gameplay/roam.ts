// The last level of every map has no ways: each zombie comes from anywhere along the edge and
// wanders to the gate by a route of its own, another one each time the level is played.
import { areas, brokenNow, extraNow, layouts, nestSpots, mapNow, otherRoute, otherX, settleOver } from '../../../otherSide.ts'
import type { Point } from '../../../walkmap'

/** Every route ends the same: before the arch and into it. */
const home = 2
/** Metres a route may be long: the big ones are slow, and nobody should wait for the last of them. */
export const farthest = 110
const long = (route: readonly Point[]) => route.reduce((sum, p, i) => i ? sum + Math.hypot(p.x - route[i - 1].x, p.z - route[i - 1].z) : 0, 0)
/** One route for each of `count` zombies, clear of everything that stands on the map that is laid out. */
export function roam(count: number, random: () => number): Point[][] {
  const between = (low: number, high: number) => low + (high - low) * random()
  const last = layouts[mapNow()].ways[0].slice(-home), nests = nestSpots.slice(0, 3 + extraNow())
  return Array.from({ length: count }, (_, i) => {
    // From the far edge or one of the sides; in the dry safari they rise from the nests in turn.
    const edge = random(), z = between(-62, brokenNow() ? -18 : -34)
    const from = mapNow() === 5 ? nests[i % nests.length] : settleOver(edge < 0.4 ? { x: otherX + between(-30, 30), z: -72 } : { x: otherX + (edge < 0.7 ? -35 : 35), z })
    // Past a place to hold or a spot anywhere, now and then both, always closer to the gate.
    const lamp = areas[Math.floor(random() * areas.length)].lamp
    // In ruins there is no place to pass, only the open garden.
    const stops = brokenNow() ? [{ x: otherX + between(-26, 26), z: between(-50, -12) }].filter((stop) => stop.z > from.z + 4) : [{ x: lamp.x + between(-2, 2), z: lamp.z + between(-2.5, -1.5) }, { x: otherX + between(-24, 24), z: between(-52, -14) }]
      .slice(...[[0, 1], [0, 1], [1, 2], [0, 2]][Math.floor(random() * 4)]).filter((stop) => stop.z > from.z + 4).sort((a, b) => a.z - b.z)
    for (;;) {
      const route: Point[] = [{ x: from.x, z: from.z }]
      for (const stop of [...stops, last[0]]) route.push(...otherRoute(route[route.length - 1], stop))
      if (stops.length && long(route) > farthest) stops.shift()
      else return [...route, ...last.slice(1)]
    }
  })
}
