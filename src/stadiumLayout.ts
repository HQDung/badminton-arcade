// Shared arena perimeter in court coordinates. Runs clockwise with the inside on local +Z.
export const stadiumHalfWidth = 12.66
export const stadiumFront = 19.3
export const stadiumDoorHalf = 1.3
export const stadiumWallHalfDepth = 0.305
export const stadiumArchBase = 4.25
const rearHalfWidth = 8.995
export const stadiumBack = -18.35
export const stadiumSideStart = stadiumBack + stadiumHalfWidth - rearHalfWidth
export const stadiumShoulderZ = 12.25
const shoulderKneeX = 8
const shoulderKneeZ = 17.15
const entryBayX = 3.75

export const stadiumArchScale = (x: number) => 1.11 - Math.abs(x) * 0.026

function wall(x0: number, z0: number, x1: number, z1: number, bays: number, front = false) {
  return {
    x: (x0 + x1) / 2,
    z: (z0 + z1) / 2,
    length: Math.hypot(x1 - x0, z1 - z0),
    yaw: Math.atan2(z0 - z1, x1 - x0),
    bays,
    front,
  }
}

// A short portal face followed by two progressively steeper facets exposes both shoulders from the plaza.
export const stadiumFrontRim = [
  [stadiumHalfWidth, stadiumShoulderZ], [shoulderKneeX, shoulderKneeZ],
  [entryBayX, stadiumFront], [stadiumDoorHalf, stadiumFront],
] as const
const rightFront = stadiumFrontRim.slice(1).map(([x, z], i) => {
  const [outerX, outerZ] = stadiumFrontRim[i]
  return wall(outerX, outerZ, x, z, 3 - i, true)
})
const leftFront = rightFront.map((bay) => ({ ...bay, x: -bay.x, yaw: -bay.yaw })).reverse()

export const stadiumWalls = [
  wall(-rearHalfWidth, stadiumBack, rearHalfWidth, stadiumBack, 7),
  wall(rearHalfWidth, stadiumBack, stadiumHalfWidth, stadiumSideStart, 2),
  wall(stadiumHalfWidth, stadiumSideStart, stadiumHalfWidth, stadiumShoulderZ, 11),
  ...rightFront, ...leftFront,
  wall(-stadiumHalfWidth, stadiumShoulderZ, -stadiumHalfWidth, stadiumSideStart, 11),
  wall(-stadiumHalfWidth, stadiumSideStart, -rearHalfWidth, stadiumBack, 2),
]

// The foyer is inside the convex front rim. Include the visible sill and the walker's clearance.
export function stadiumFoyerLimit(x: number, clearance: number) {
  let limit = stadiumFront - clearance
  for (const { x: midX, z, yaw } of rightFront) {
    const inwardZ = -Math.cos(yaw)
    limit = Math.min(limit, z + ((Math.abs(x) - midX) * Math.sin(yaw) - clearance) / inwardZ)
  }
  return limit
}

export const floodlightAnchors: readonly [number, number, number, number][] = [
  [-5.14, 8.05, stadiumBack, 0], [0, 8.05, stadiumBack, 0], [5.14, 8.05, stadiumBack, 0],
  ...[-1, 1].flatMap((side): [number, number, number, number][] => [
    [side * (rearHalfWidth + stadiumHalfWidth) / 2, 8.05, (stadiumBack + stadiumSideStart) / 2, -side * Math.PI / 4],
    [side * stadiumHalfWidth, 8.05, -8.29, -side * Math.PI / 2],
    [side * stadiumHalfWidth, 8.05, -0.58, -side * Math.PI / 2],
    [side * stadiumHalfWidth, 8.05, 9.68, -side * Math.PI / 2],
    [side * rightFront[0].x, stadiumArchBase + 3.80 * stadiumArchScale(rightFront[0].x), rightFront[0].z, side * rightFront[0].yaw],
  ]),
]
