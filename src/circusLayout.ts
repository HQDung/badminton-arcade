// Where the circus tent stands: on the wide lot beside the race track, behind the lake (`circusLot` in cityPlan.ts), its door on the lane before it.
// Pure numbers, read by the walking rules, both maps and the tent itself. No Babylon.
type Rect = { x0: number; x1: number; z0: number; z1: number }
type Point = { x: number; z: number }

/**
 * A big top on two poles, in metres round its own middle, with the door at +z: two half circles of `radius`
 * and a straight stretch between them, `half` to either side. `front` and `cap` are the strips of cloth in each.
 */
export const tent = { radius: 6.1, half: 6.75, wall: 4.3, top: 12, dip: 1.4, front: 5, cap: 7, porch: 1.3 } as const
/** Turned round so that the door looks south. */
export const circusTent = { x: -88.6, z: 64.3, yaw: Math.PI } as const
/** The front wall, where the velvet hangs. */
export const circusFront = circusTent.z - tent.radius
/** Where one stands to go in, and where one comes out again. */
export const circusDoor = { x: circusTent.x, z: circusFront - 2.45 } as const

/** Half the width of the way in, and how far it leads: into the dark behind the velvet, no further. */
const wayIn = 1.35, deep = 1
/** They are between the curtains: the game begins. */
export const insideCircus = ({ x, z }: Point): boolean => Math.abs(x - circusTent.x) < wayIn && z > circusFront - 0.15 && z < circusTent.z

/** The posts of the porch, from the middle of the door and from the wall. */
export const porchPost = { x: 1.62 * tent.porch, z: 1.35 * tent.porch } as const
const strips = 6, around = tent.radius + 0.1
/** How far the wall reaches to either side between two depths, a little inside the widest. */
const reach = (z0: number, z1: number) => {
  const near = z0 * z1 < 0 ? 0 : Math.min(Math.abs(z0), Math.abs(z1))
  return tent.half + Math.sqrt(Math.max(0, around ** 2 - (near + (z1 - z0) * 0.4) ** 2))
}
const behind = -around + 0.1 + deep
/** The front wall on either side of the way in, the rest of the tent in level strips, and the posts of the porch. */
export const circusSolids: Rect[] = [
  ...[-1, 1].map((side): Rect => {
    const wide = reach(-around, behind)
    return { x0: circusTent.x + (side < 0 ? -wide : wayIn), x1: circusTent.x + (side < 0 ? -wayIn : wide), z0: circusTent.z - around, z1: circusTent.z + behind }
  }),
  ...Array.from({ length: strips }, (_, i): Rect => {
    const z0 = behind + (around - behind) * i / strips, z1 = behind + (around - behind) * (i + 1) / strips, wide = reach(z0, z1)
    return { x0: circusTent.x - wide, x1: circusTent.x + wide, z0: circusTent.z + z0, z1: circusTent.z + z1 }
  }),
  ...[-1, 1].map((side): Rect => {
    const x = circusTent.x + side * porchPost.x, z = circusFront - porchPost.z
    return { x0: x - 0.16, x1: x + 0.16, z0: z - 0.16, z1: z + 0.16 }
  }),
]

/** Its wall from above, for the maps. */
export function tentOutline(): Point[] {
  return Array.from({ length: 38 }, (_, i) => {
    const right = i < 19, a = (right ? i : i - 1) * Math.PI / 18
    return { x: circusTent.x + (right ? tent.half : -tent.half) + Math.sin(a) * tent.radius, z: circusTent.z + Math.cos(a) * tent.radius }
  })
}

/**
 * What turns see-through together (seeThrough.ts), as x0, y0, z0, x1, y1, z1: the tent, then its porch. They are
 * apart, so that the tent stays whole in front of whoever walks up the carpet.
 */
export function tentThings(): number[] {
  const { x, z } = circusTent, wide = tent.half + tent.radius + 1.1, eaves = circusFront - 0.45
  return [
    x - wide, -0.12, eaves, x + wide, tent.top + 2.4, z + tent.radius + 1,
    x - 2.6, -0.12, circusFront - 2.2, x + 2.6, tent.wall + 0.3, eaves + 0.05,
  ]
}
