// Where the circus tent stands: on lot 6 (`circusLot` in cityPlan.ts), its door on the main avenue.
// Pure numbers, read by the walking rules, both maps and the tent itself. No Babylon.
type Rect = { x0: number; x1: number; z0: number; z1: number }

/** The tent as it is drawn in circusShapes.ts, in its own metres. */
export const tent = { radius: 6, wall: 3.2, top: 8, gores: 16 } as const
/** Turned round so that the door looks south, and a little smaller, so that its ropes end inside the lot. */
export const circusTent = { x: -81.35, z: 42.1, yaw: Math.PI, scale: 0.88 } as const
export const circusRadius = tent.radius * circusTent.scale
/** Where one stands to go in. */
export const circusDoor = { x: circusTent.x, z: circusTent.z - circusRadius - 1.9 } as const

const strips = 6, half = circusRadius + 0.1
/** The front edge of the awning. The walker stops before it: inside the tent's outline the whole tent would turn see-through. */
const awning = circusTent.z - (tent.radius + 1.3) * circusTent.scale
/** The round wall in level strips, and the awning before the door. */
export const circusSolids: Rect[] = [
  ...Array.from({ length: strips }, (_, i): Rect => {
    const z0 = -half + 2 * half * i / strips, z1 = z0 + 2 * half / strips, near = z0 * z1 < 0 ? 0 : Math.min(Math.abs(z0), Math.abs(z1)), wide = Math.sqrt(half * half - (near + half / strips * 0.6) ** 2)
    return { x0: circusTent.x - wide, x1: circusTent.x + wide, z0: circusTent.z + z0, z1: circusTent.z + z1 }
  }),
  { x0: circusTent.x - 1.8 * circusTent.scale, x1: circusTent.x + 1.8 * circusTent.scale, z0: awning, z1: circusTent.z },
]
