// Where the ring of the ring flight stands: on lot 3 (`flightLot` in cityPlan.ts), behind the pho shop, across the lane
// from its back wall. Pure numbers, read by the walking rules, both maps and the ring itself.
type Rect = { x0: number; x1: number; z0: number; z1: number }
type Point = { x: number; z: number }

/** The ring faces the lane, on a post in a small round pool, with the bird sitting in it. */
export const flightRing = { x: -42.18, z: 0.4, radius: 1.9, tube: 0.15, post: 1.15, pool: 3.1 } as const
/** Where one stands to play. */
export const flightDoor = { x: flightRing.x, z: 5.4 } as const
export const flightStop = { ...flightDoor, bounds: { x0: flightDoor.x - 2.4, x1: flightDoor.x + 2.4, z0: flightDoor.z - 1.2, z1: 8 } } as const
/** The paved way from the lane behind the shops. */
export const flightWay: Rect = { x0: flightRing.x - 1.5, x1: flightRing.x + 1.5, z0: 3.8, z1: 8.3 }

const strips = 5
/** The pool in level strips. */
export const flightSolids: Rect[] = Array.from({ length: strips }, (_, i) => {
  const { x, z, pool } = flightRing, z0 = -pool + 2 * pool * i / strips, z1 = -pool + 2 * pool * (i + 1) / strips
  const near = z0 * z1 < 0 ? 0 : Math.min(Math.abs(z0), Math.abs(z1)), wide = Math.sqrt(pool ** 2 - near ** 2)
  return { x0: x - wide, x1: x + wide, z0: z + z0, z1: z + z1 }
})
export const flightPool = (): Point[] => Array.from({ length: 32 }, (_, i) => {
  const a = i / 16 * Math.PI
  return { x: flightRing.x + Math.sin(a) * flightRing.pool, z: flightRing.z + Math.cos(a) * flightRing.pool }
})
