// The pho street full of holes (level 6): there are no ways, zombies climb out of the ground in packs.
// The hole the next pack comes out of lights up and counts down, so that there is time to move a friend there.
import { areas, layouts, mapNow, otherRoute, otherX } from '../../../otherSide.ts'
import type { Point } from '../../../walkmap'

/** Zombies out of one hole before another opens. */
export const pack = 5
/** Seconds a hole is lit before the first of its pack climbs out. */
export const warn = 6
/** Seconds one takes to climb out. */
export const climb = 1

/** Where the holes are, in the street and the alleys: clear of whatever stands there, and never close to a place to hold, or there would be no time to meet them. */
export const holes: readonly Point[] = ([[-8, -52], [8, -52], [8, -58], [-12, -28], [12, -28], [0, -28], [0, -22], [-24, -16], [24, -16], [12, -16]] as const)
  .map(([x, z]) => ({ x: otherX + x, z }))

/** The hole of each pack: never the same twice running, and every place gets its turn. */
export function pickHoles(total: number, random: () => number): number[] {
  const out: number[] = []
  let left: number[] = []
  while (out.length < Math.ceil(total / pack)) {
    if (!left.length) left = holes.map((_, i) => i)
    let at = Math.floor(random() * left.length)
    if (left[at] === out.at(-1)) at = (at + 1) % left.length
    out.push(left.splice(at, 1)[0])
  }
  return out
}

/** The route of each zombie: out of its hole, past one of the two places nearest to it, and on to the gate. */
export function holeRoutes(total: number, picked: readonly number[], random: () => number): Point[][] {
  const home = layouts[mapNow()].ways[0].slice(-2)
  return Array.from({ length: total }, (_, n) => {
    const from = holes[picked[Math.floor(n / pack)]], far = (i: number) => Math.hypot(areas[i].lamp.x - from.x, areas[i].lamp.z - from.z)
    const near = areas.map((_, i) => i).sort((a, b) => far(a) - far(b)), { lamp } = areas[near[random() < 0.7 ? 0 : 1]]
    const route: Point[] = [{ x: from.x, z: from.z }]
    for (const stop of [{ x: lamp.x + (random() - 0.5) * 3, z: lamp.z - 2 }, home[0]]) route.push(...otherRoute(route[route.length - 1], stop))
    return [...route, ...home.slice(1)]
  })
}
