// Pure walking rules for the lobby: where the player may stand, what blocks them, and how far the camera may back off.
export type Rect = { x0: number; x1: number; z0: number; z1: number }
export type Point = { x: number; z: number }

const around = (x: number, z: number, hx: number, hz: number): Rect => ({ x0: x - hx, x1: x + hx, z0: z - hz, z1: z + hz })

export const playerRadius = 0.3
export const cameraMargin = 0.25
export const gateZ = 6.7
export const recordsZ = 8.7
export const wallZ = 19.3
export const doorHalf = 1.3
export const startInside: Point = { x: 0, z: 10.3 }
export const startOutside: Point = { x: 0, z: 29.5 }
export const roofHeight = 3.4

// Player centres must stay inside the union of these rectangles: the foyer, the door passage and the forecourt.
const foyer: Rect = { x0: -8.2, x1: 8.2, z0: gateZ + 0.45, z1: 18.7 }
const passage: Rect = { x0: -1, x1: 1, z0: 18.6, z1: 19.95 }
const forecourt: Rect = { x0: -11, x1: 11, z0: 19.85, z1: 31.5 }
export const regions = { closed: [foyer], open: [foyer, passage, forecourt] }

export const scenery = {
  columns: [around(-3.2, 13.6, 0.26, 0.26), around(3.2, 13.6, 0.26, 0.26)],
  benches: [around(-5.8, 12.4, 1.1, 0.3), around(5.8, 12.4, 1.1, 0.3), around(-6.6, 27.4, 0.9, 0.26), around(6.6, 27.4, 0.9, 0.26)],
  chairs: [-1, 1].flatMap((side) => [15.6, 16.8].map((z) => around(side * 7.4, z, 0.25, 0.25))),
  leaves: [around(-1.28, 18.5, 0.06, 0.65), around(1.28, 18.5, 0.06, 0.65)],
  posts: [around(-4.9, 23.5, 0.2, 0.2), around(4.9, 23.5, 0.2, 0.2)],
  lamps: [around(-2.7, 26, 0.12, 0.12), around(2.7, 26, 0.12, 0.12)],
  kiosk: around(0, recordsZ - 0.56, 1, 0.2),
  trees: [
    { kind: 'round', x: -8.6, z: 22.4, size: 1.1 }, { kind: 'round', x: 8.9, z: 24.2, size: 1 },
    { kind: 'round', x: -7.1, z: 30.2, size: 0.9 }, { kind: 'round', x: 7.4, z: 29.4, size: 1.15 },
    { kind: 'conifer', x: -10.1, z: 26.4, size: 1 }, { kind: 'conifer', x: 10.2, z: 27.9, size: 1.1 },
    { kind: 'conifer', x: -9.6, z: 20.9, size: 0.85 },
    { kind: 'slender', x: -3.9, z: 30.9, size: 1 }, { kind: 'slender', x: 3.8, z: 30.6, size: 1.1 },
    { kind: 'slender', x: 10.3, z: 21.6, size: 0.9 },
    { kind: 'conifer', x: -9.5, z: 39.4, size: 2.6 }, { kind: 'conifer', x: -3, z: 40.6, size: 3 },
    { kind: 'conifer', x: 4.2, z: 39.8, size: 2.8 }, { kind: 'conifer', x: 10.4, z: 40.9, size: 2.5 },
    { kind: 'round', x: -13.5, z: 34, size: 2.6 }, { kind: 'round', x: 13.8, z: 33, size: 2.4 },
  ] as { kind: 'round' | 'conifer' | 'slender'; x: number; z: number; size: number }[],
}
// Tree trunks in the forecourt (the background ring behind the wall is decoration only).
const trunks = scenery.trees.slice(0, 10).map(({ x, z }) => around(x, z, 0.22, 0.22))

export const solids = {
  closed: [scenery.kiosk],
  open: [scenery.kiosk, ...scenery.columns, ...scenery.benches, ...scenery.chairs, ...scenery.leaves,
    ...scenery.posts, ...scenery.lamps, ...trunks],
}

// Camera blockers, 2D footprints. The hall's side walls are always there; the facade gets a door once the walkway exists.
const hallSides: Rect[] = [{ x0: -9.53, x1: -9.27, z0: -11, z1: 19.5 }, { x0: 9.27, x1: 9.53, z0: -11, z1: 19.5 }]
export const blockers = {
  closed: [...hallSides, { x0: -9.53, x1: 9.53, z0: wallZ - 0.15, z1: wallZ + 0.15 }],
  open: [...hallSides,
    { x0: -9.53, x1: -doorHalf, z0: wallZ - 0.15, z1: wallZ + 0.15 }, { x0: doorHalf, x1: 9.53, z0: wallZ - 0.15, z1: wallZ + 0.15 },
    { x0: -13.4, x1: -13, z0: 19.5, z1: 37.4 }, { x0: 13, x1: 13.4, z0: 19.5, z1: 37.4 },
    { x0: -13.4, x1: 13.4, z0: 37, z1: 37.4 }],
}
// An invisible pane in the doorway: with the player inside, the camera must not drift out through the door and stare at the lintel.
export const doorPane: Rect = { x0: -doorHalf, x1: doorHalf, z0: wallZ - 0.15, z1: wallZ + 0.15 }
export const roof: Rect = { x0: -5.2, x1: 5.2, z0: 19.5, z1: 23.8 }

const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(value, max))

function toRegion(point: Point, list: Rect[]) {
  let best = list[0]
  let distance = Infinity
  for (const rect of list) {
    const d = (clamp(point.x, rect.x0, rect.x1) - point.x) ** 2 + (clamp(point.z, rect.z0, rect.z1) - point.z) ** 2
    if (d < distance) {
      distance = d
      best = rect
    }
  }
  point.x = clamp(point.x, best.x0, best.x1)
  point.z = clamp(point.z, best.z0, best.z1)
}

function pushOut(point: Point, rect: Rect) {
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

// Keeps a position inside the walkable area and out of every obstacle; sliding along edges falls out of the projection.
export function constrain(point: Point, open: boolean) {
  const key = open ? 'open' : 'closed'
  for (let pass = 0; pass < 3; pass++) {
    toRegion(point, regions[key])
    for (const rect of solids[key]) pushOut(point, rect)
  }
  toRegion(point, regions[key])
  return point
}

// Waypoints from one position to another; crossing the facade always goes through the door.
export function route(from: Point, to: Point, open: boolean): Point[] {
  if (!open || from.z > wallZ === to.z > wallZ) return [to]
  return to.z > wallZ
    ? [{ x: 0, z: 18.3 }, { x: 0, z: 20.3 }, to]
    : [{ x: 0, z: 20.3 }, { x: 0, z: 18.3 }, to]
}

// Largest fraction (0..1) of the segment that keeps the camera clear of walls; a start inside a blocker is ignored.
export function clipCamera(from: Point, delta: Point, open: boolean, sealed = false) {
  let best = 1
  const list = blockers[open ? 'open' : 'closed']
  for (const rect of sealed ? [...list, doorPane] : list) {
    let enter = 0
    let exit = 1
    let missed = false
    for (const [origin, step, low, high] of [[from.x, delta.x, rect.x0, rect.x1], [from.z, delta.z, rect.z0, rect.z1]]) {
      const lo = low - cameraMargin
      const hi = high + cameraMargin
      if (Math.abs(step) < 1e-9) {
        if (origin < lo || origin > hi) missed = true
      } else {
        const a = (lo - origin) / step
        const b = (hi - origin) / step
        enter = Math.max(enter, Math.min(a, b))
        exit = Math.min(exit, Math.max(a, b))
      }
    }
    if (!missed && enter < exit && enter > 0) best = Math.min(best, enter)
  }
  return best < 1 ? Math.max(0, best - 0.002) : 1
}

// Player is still in the foyer, not yet in the doorway.
export const insideFoyer = (z: number) => z < wallZ - 0.4

// Highest camera height at a spot: under the canopy the camera must not climb over its roof.
export function cameraCeiling(x: number, z: number, open: boolean) {
  const inside = open && x > roof.x0 - 0.4 && x < roof.x1 + 0.4 && z > roof.z0 - 0.4 && z < roof.z1 + 0.4
  return inside ? roofHeight - 0.35 : Infinity
}
