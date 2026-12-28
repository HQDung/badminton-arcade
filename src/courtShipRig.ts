// The moored court ship's masts, gaff sail, forward sail and bunting. Keeping
// the aft rig on the starboard side clears the opponent's centre and right-lane
// silhouettes. The soft GLB (scripts/soft/kit.mjs) and the procedural fallback
// (src/mooredShip.ts) both read these numbers, so their shapes and colours stay
// in step.
export type ShipRigPoint = readonly [x: number, y: number, z: number]
export type ShipRigColor = readonly [r: number, g: number, b: number]

const mix = (a: number, b: number, t: number) => a + (b - a) * t
const clamp01 = (value: number) => Math.max(0, Math.min(1, value))

export const shipMastLinear: ShipRigColor = [0.25, 0.105, 0.045]
export const shipSailLinear: ShipRigColor = [0.78, 0.54, 0.34]
export const shipSailShadeLinear: ShipRigColor = [0.46, 0.28, 0.16]

/** The fallback writes vertex colours as hex bytes; these are the same linear PBR colours. */
export const linearToHex = (linear: ShipRigColor) =>
  `#${linear.map((value) => Math.round(clamp01(value) * 255).toString(16).padStart(2, '0')).join('')}`
export const shipMastHex = linearToHex(shipMastLinear)
export const shipSailHex = linearToHex(shipSailLinear)
export const shipSailShadeHex = linearToHex(shipSailShadeLinear)

export const aftMast = { x: 4.4, z: -9.9 } as const

export const aftMastRings = [
  [aftMast.x, 0, aftMast.z, 0.34, 0.34],
  [aftMast.x, 0.35, aftMast.z, 0.28, 0.28],
  [aftMast.x, 1.1, aftMast.z, 0.19, 0.19],
  [aftMast.x, 7.3, aftMast.z, 0.14, 0.14],
  [aftMast.x, 9.7, aftMast.z, 0.12, 0.12],
  [aftMast.x, 10.15, aftMast.z, 0.16, 0.16],
  [aftMast.x, 10.45, aftMast.z, 0.075, 0.075],
] as const

/** The mast surface radius at height y (linear between its loft rings). */
export function aftMastRadius(y: number): number {
  if (y <= aftMastRings[0][1]) return aftMastRings[0][3]
  for (let i = 1; i < aftMastRings.length; i++) {
    const prev = aftMastRings[i - 1], next = aftMastRings[i]
    if (y <= next[1]) return mix(prev[3], next[3], (y - prev[1]) / (next[1] - prev[1]))
  }
  return aftMastRings[aftMastRings.length - 1][3]
}

export const foreMast = { x: 0, z: 10.7 } as const
export const foreMastProfile = [
  [0, -0.1], [0.28, -0.1], [0.27, 0.08], [0.19, 0.16], [0.18, 0.5], [0.12, 6.0], [0.15, 6.1], [0, 6.25],
] as const

/** The forward mast radius at height y, following its turned profile. */
export function foreMastRadius(y: number): number {
  if (y <= foreMastProfile[0][1]) return foreMastProfile[0][0]
  for (let i = 1; i < foreMastProfile.length; i++) {
    const prev = foreMastProfile[i - 1], next = foreMastProfile[i]
    if (y <= next[1]) return mix(prev[0], next[0], (y - prev[1]) / (next[1] - prev[1]))
  }
  return foreMastProfile[foreMastProfile.length - 1][0]
}

const sailClearance = 0.02

/** A gaff sail set inboard of the aft mast; its luff sits against the mast surface. */
export function aftSailPoint(u: number, v: number): ShipRigPoint {
  const foot = 3.65 + 0.16 * u
  const head = 8.75 - 0.55 * u
  const luffY = 3.65 + (8.75 - 3.65) * v
  const luffZ = aftMast.z - aftMastRadius(luffY) - sailClearance
  const billow = Math.sin(Math.PI * u) * Math.sin(Math.PI * (0.12 + v * 0.78))
  return [
    aftMast.x - u * (2.95 + 0.26 * Math.sin(Math.PI * v)),
    foot + (head - foot) * v + 0.08 * Math.sin(Math.PI * u) * (1 - v),
    luffZ - u * 2.35 + billow * 1.0 + 0.34 * Math.sin(u * Math.PI * 3) * Math.sin(Math.PI * v),
  ]
}

export const aftGaff = [aftSailPoint(0, 1), aftSailPoint(1, 1)] as const
export const aftBoom = [aftSailPoint(0, 0), aftSailPoint(1, 0)] as const

export const aftBuntingColors = ['#d9776a', '#e4b667', '#68b7ad', '#ecd9b6'] as const

/** The garland runs from a mast collar to the outer gaff tip; both ends sit on real spars. */
export function aftBuntingPoint(t: number): ShipRigPoint {
  const collar = aftMastRadius(9.9)
  const a = [aftMast.x, 9.9, aftMast.z + collar + 0.01] as const
  const end = aftSailPoint(1, 1)
  const b = [end[0] + 0.02, end[1] + 0.05, end[2] + 0.03] as const
  const k = clamp01(t)
  return [
    a[0] + (b[0] - a[0]) * k,
    a[1] + (b[1] - a[1]) * k - 0.35 * Math.sin(Math.PI * k),
    a[2] + (b[2] - a[2]) * k + 0.08 * Math.sin(Math.PI * k),
  ]
}

/** The smaller forward sail, with its luff sitting against the forward mast. */
export function foreSailPoint(u: number, v: number): ShipRigPoint {
  const luffY = 1.9 + (4.85 - 1.9) * v
  const luffZ = foreMast.z + foreMastRadius(luffY) + sailClearance
  const leech = mix(12.65, 11.4, v)
  return [
    foreMast.x + 0.25 * Math.sin(Math.PI * u) * Math.sin(Math.PI * (0.12 + v * 0.8)),
    luffY - 0.08 * Math.sin(Math.PI * u) * (1 - v),
    mix(luffZ, leech, u),
  ]
}
