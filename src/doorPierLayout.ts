// The door's own pier: a side bridge off the south side of the city's footbridge, and
// a small deck at the end of it where the door to the other side stands. Its numbers
// serve the walk map, both maps and the 3D pier. No DOM or Babylon.
import type { Point, Rect } from './walkmap'

/** Where the side bridge leaves the footbridge, on that bridge's middle line. */
export const doorPierMouth: Point = { x: -32.9, z: 30.2 }
const { x } = doorPierMouth
export const doorBridge: Rect = { x0: x - 1.3, x1: x + 1.3, z0: 22.4, z1: 29.1 }
export const doorDeck: Rect = { x0: x - 2.9, x1: x + 2.9, z0: 14.4, z1: 22.5 }
export const doorPierArea: Rect = { x0: doorDeck.x0, x1: doorDeck.x1, z0: doorDeck.z0, z1: doorBridge.z1 }
export const doorPierEntry: Point = { x, z: 21.6 }
const within = (r: Rect, at: Point) => at.x >= r.x0 && at.x <= r.x1 && at.z >= r.z0 && at.z <= r.z1
export const onDoorPier = (at: Point) => within(doorBridge, at) || within(doorDeck, at)
/** On the pier and off the footbridge. */
export const outOnDoorPier = (at: Point) => at.z < 28.6 && onDoorPier(at)

/** Faces back along the bridge. */
export const cityDoor: Point = { x, z: 16.7 }
/** The books of friends, beside it. */
export const cityDoorShelf: Point = { x: x + 2.05, z: 16.6 }
/** Six pots, three down each side of the deck. */
export const cityDoorPots: readonly Point[] = [-2.45, 2.45].flatMap((dx) => [18.6, 19.9, 21.2].map((z) => ({ x: x + dx, z })))
const around = (at: Point, hx: number, hz: number): Rect => ({ x0: at.x - hx, x1: at.x + hx, z0: at.z - hz, z1: at.z + hz })
export const cityDoorSolids: readonly Rect[] = [
  around(cityDoor, 1.17, 0.25),
  // The leaf, swung open.
  { x0: x - 2.45, x1: x - 1.17, z0: cityDoor.z + 0.25, z1: cityDoor.z + 1.05 },
  around(cityDoorShelf, 0.55, 0.2),
  ...cityDoorPots.map((at) => around(at, 0.25, 0.25)),
]
export type DoorSpot = 'door' | 'shelf'
/** Runs every frame. */
export function nearbyDoor(at: Point): DoorSpot | null {
  if (at.x > cityDoor.x - 1.2 && at.x < cityDoor.x + 1.2 && at.z > cityDoor.z && at.z < cityDoor.z + 2) return 'door'
  if (Math.abs(at.x - cityDoorShelf.x) < 0.8 && at.z > cityDoorShelf.z && at.z < cityDoorShelf.z + 1.7) return 'shelf'
  return null
}
