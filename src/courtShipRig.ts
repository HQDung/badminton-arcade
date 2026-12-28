// The far mast and gaff sail of the moored court ship. Keeping the rig on the
// starboard side clears the opponent's centre and right-lane silhouettes.
export type ShipRigPoint = readonly [x: number, y: number, z: number]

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

/** A gaff sail set inboard of the mast, with a belly that reads as folded cloth. */
export function aftSailPoint(u: number, v: number): ShipRigPoint {
  const foot = 3.65 + 0.16 * u
  const head = 8.75 - 0.55 * u
  const billow = Math.sin(Math.PI * u) * Math.sin(Math.PI * (0.12 + v * 0.78))
  return [
    aftMast.x + 0.12 - u * (2.95 + 0.26 * Math.sin(Math.PI * v)),
    foot + (head - foot) * v + 0.08 * Math.sin(Math.PI * u) * (1 - v),
    -10.35 - u * 2.35 + billow * 1.0 + 0.34 * Math.sin(u * Math.PI * 3) * Math.sin(Math.PI * v),
  ]
}

export const aftGaff = [
  [aftMast.x + 0.12, 8.75, -10.26],
  aftSailPoint(1, 1),
] as const

export const aftBoom = [
  [aftMast.x + 0.12, 3.65, -10.26],
  aftSailPoint(1, 0),
] as const

export const aftBuntingColors = ['#d9776a', '#e4b667', '#68b7ad', '#ecd9b6'] as const

/** The garland runs from a mast collar to the outer gaff tip; both ends sit on real spars. */
export function aftBuntingPoint(t: number): ShipRigPoint {
  const a = [aftMast.x - 0.04, 9.9, aftMast.z + 0.12] as const
  const end = aftSailPoint(1, 1)
  const b = [end[0] + 0.02, end[1] + 0.18, end[2] + 0.14] as const
  const k = Math.max(0, Math.min(1, t))
  return [
    a[0] + (b[0] - a[0]) * k,
    a[1] + (b[1] - a[1]) * k - 0.35 * Math.sin(Math.PI * k),
    a[2] + (b[2] - a[2]) * k + 0.08 * Math.sin(Math.PI * k),
  ]
}
