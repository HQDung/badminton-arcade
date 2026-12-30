// The gate to the other side: a bridge of its own over the sea south of the park, where
// the way to the cemetery used to cross, and the deck at its end where the old gate stands. Its numbers serve
// the walk map, both maps and the 3D gate (farGate.ts). No DOM or Babylon.
import type { Point, Rect } from './walkmap'

const x = -140
/** Between its pillars, looking back along the bridge. */
export const farGate: Point = { x, z: -31.5 }
export const gateBridge: Rect = { x0: x - 1.65, x1: x + 1.65, z0: -27, z1: -9.2 }
export const gateDeck: Rect = { x0: x - 6.8, x1: x + 6.8, z0: -36.4, z1: -26 }
/** The part of it one can stand on, and the way through the arch: never behind the gate. */
export const gateFloor: Rect = { ...gateDeck, z0: farGate.z + 0.5 }
export const gateThrough: Rect = { x0: x - 1.45, x1: x + 1.45, z0: farGate.z - 0.5, z1: farGate.z + 1 }
// Everything a walk between two points of the bridge and the deck may cross.
export const gateArea: Rect = { x0: gateDeck.x0, x1: gateDeck.x1, z0: gateThrough.z0, z1: gateBridge.z1 }
export const gateMouth: Point = { x, z: -8.2 }
export const gateEntry: Point = { x, z: -27.5 }
/** Where a trip to the gate ends, and where one stands after coming back through it: on the
 *  stones right before the arch, so that the other world already shows in it, still a little faint. */
export const gateArrival: Point = { x, z: -29.8 }
const within = (r: Rect, at: Point) => at.x >= r.x0 && at.x <= r.x1 && at.z >= r.z0 && at.z <= r.z1
export const onGatePier = (at: Point) => within(gateBridge, at) || within(gateFloor, at) || within(gateThrough, at)
/** On the bridge or the deck, and off the city's own ground. */
export const outOnGatePier = (at: Point) => at.z < -10 && at.x >= gateArea.x0 && at.x <= gateArea.x1

/** The books of friends, against the broken wall beside the gate. */
export const gateShelf: Point = { x: x + 4.7, z: -30.75 }
/** Six pots, three down each side of the deck. */
export const gatePots: readonly Point[] = [-6.1, 6.1].flatMap((dx) => [-29.2, -28.1, -27].map((z) => ({ x: x + dx, z })))
/** What stands in the way at a gate of this size: its pillars, the stubs of wall beside them,
 *  and the leaves standing open. `front` is +1 when it faces +z. */
export const gateBlocks = (at: Point, front: 1 | -1): Rect[] => [-1, 1].flatMap((side) => {
  const span = (from: number, to: number, near: number, far: number): Rect => ({
    x0: at.x + Math.min(side * from, side * to), x1: at.x + Math.max(side * from, side * to), z0: at.z + Math.min(front * near, front * far), z1: at.z + Math.max(front * near, front * far),
  })
  return [span(1.8, 3.4, -0.78, 0.78), span(3.3, 6.9, -0.42, 0.42), span(2.09, 2.41, 0.7, 2.3)]
})
const around = (at: Point, hx: number, hz: number): Rect => ({ x0: at.x - hx, x1: at.x + hx, z0: at.z - hz, z1: at.z + hz })
/** Pillars, wall and leaves of the gate in the city: they close the part of the deck one walks on. */
export const gateWalls: readonly Rect[] = gateBlocks(farGate, 1)
export const gateSolids: readonly Rect[] = [
  ...gateWalls, around(gateShelf, 0.58, 0.2), ...gatePots.map((at) => around(at, 0.28, 0.28)),
]
export type GateSpot = 'gate' | 'shelf'
/** Anywhere on the bridge or some forty steps before it, walked to by hand: the other world loads there,
 *  early enough to stand by the time one is at the arch, which holds the walker until then. */
export const approachesGate = (at: Point) => Math.abs(at.x - farGate.x) < 40 && at.z < 28 && at.z > -46
/** Runs every frame. */
export function nearbyGate(at: Point): GateSpot | null {
  if (at.x > farGate.x - 1.8 && at.x < farGate.x + 1.8 && at.z > farGate.z - 1 && at.z < farGate.z + 3) return 'gate'
  if (Math.abs(at.x - gateShelf.x) < 0.9 && at.z > gateShelf.z && at.z < gateShelf.z + 1.8) return 'shelf'
  return null
}
