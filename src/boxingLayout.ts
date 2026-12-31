// Where the Jawbreaker Ring ("Đấm vào mồm") stands: on column C, row N2
// (`boxingLot` / `spareLot` in cityPlan.ts), facing the north lane.
// Pure numbers read by the walking rules, maps, and 3D ring. No DOM or Babylon.
type Rect = { x0: number; x1: number; z0: number; z1: number }
type Point = { x: number; z: number }

/** Lot bounds of column C, row N2 (28 m x 16.2 m). */
export const boxingLotBounds: Rect = { x0: -136.4, x1: -108.4, z0: 55.2, z1: 71.4 }

/** Ring geometry in metres round its centre. Large enough for 2-6 fighters. */
export const ring = {
  /** Half-width of the playable canvas inside the ropes (10.8 m x 10.8 m). */
  canvasHalf: 5.4,
  /** Half-width of the raised outer apron (12.4 m x 12.4 m). */
  apronHalf: 6.2,
  /** Height of the ring canvas above the city paving. */
  deckY: 0.9,
  /** Corner post height above the ring canvas. */
  postHeight: 1.55,
  /** Rope heights above the ring canvas (3 strands). */
  ropesY: [0.45, 0.88, 1.3] as readonly number[],
  /** Overhead light truss height above ground. */
  trussY: 5.6,
} as const

/** World centre of the boxing ring, centred east-west on its lot with room for entry stairs south. */
export const boxingRing = { x: -122.4, z: 64.0 } as const

/** South edge of the raised apron. */
export const boxingFront = boxingRing.z - ring.apronHalf

/** Where a city walker stands to enter the ring, clear of the apron solid and on the lot's south edge. */
export const boxingDoor: Point = { x: boxingRing.x, z: boxingFront - 1.55 }

/** Walkable stop bounds in front of the ring stairs. */
export const boxingStopBounds: Rect = {
  x0: boxingDoor.x - 2.6,
  x1: boxingDoor.x + 2.6,
  z0: boxingDoor.z - 1.2,
  z1: boxingFront + 0.4,
}

/** Solid footprint of the raised ring apron + corner steps so city walkers walk round it. */
export const boxingSolids: Rect[] = [
  {
    x0: boxingRing.x - ring.apronHalf,
    x1: boxingRing.x + ring.apronHalf,
    z0: boxingRing.z - ring.apronHalf,
    z1: boxingRing.z + ring.apronHalf,
  },
]

/** Outer footprint from above, for the city map and corner radar. */
export function boxingOutline(): Point[] {
  const { x, z } = boxingRing
  const h = ring.apronHalf
  return [
    { x: x - h, z: z - h },
    { x: x + h, z: z - h },
    { x: x + h, z: z + h },
    { x: x - h, z: z + h },
  ]
}

/** Bounding box for seeThrough.ts so the ring and overhead truss turn see-through when occluding the walker. */
export function boxingThings(): number[] {
  const { x, z } = boxingRing
  const h = ring.apronHalf + 0.6
  return [x - h, -0.1, z - h, x + h, ring.trussY + 0.8, z + h]
}
