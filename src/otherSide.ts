// The other side of the old gate: the house that guards it, its garden and the empty
// street, 400 metres from the city so that neither is ever seen from the other. Its
// numbers serve the walk, the camera, the radar, the zombies' ways and the 3D scene
// (games/zombie-door/rendering/otherStage.ts). No DOM or Babylon.
import { playerRadius, pushOut, segmentHits, shortestWay } from './cornerWalk'
import { farGate, gateBlocks } from './gateLayout'
import type { Point, Rect } from './walkmap'

export const otherX = 400
export const onOtherSide = (x: number) => x > 300
/** The gate over there looks toward the house. */
export const otherGate: Point = { x: otherX, z: 0 }

const X = otherX, thick = 0.12, doorWide = 1.9
const outer: Rect = { x0: X - 6.4, x1: X + 6.4, z0: -19, z1: -9 }, middleZ = -13.6, innerDoorX = X + 2.6
/** The way in from the street, the way out to the gate, and the one between the rooms. */
const doorway = (x: number, z: number): Rect => ({ x0: x - doorWide / 2, x1: x + doorWide / 2, z0: z - thick, z1: z + thick })
export const house = {
  outer, middleZ, innerDoorX, doorWide,
  rooms: [{ ...outer, x0: outer.x0 + thick, x1: outer.x1 - thick, z0: outer.z0 + thick, z1: middleZ - thick }, { ...outer, x0: outer.x0 + thick, x1: outer.x1 - thick, z0: middleZ + thick, z1: outer.z1 - thick }] as readonly Rect[],
  doorways: [doorway(X, outer.z0), doorway(X, outer.z1), doorway(innerDoorX, middleZ)] as readonly Rect[],
  ceiling: 3.2,
} as const
/** Where the porch of the house begins and ends, and the bell that starts a wave. */
export const porch: Rect = { x0: X - 4, x1: X + 4, z0: -21.7, z1: -19 }
export const bellAt: Point = { x: X + 1.75, z: -21.5 }
export const bedSide: Point = { x: X - 3.4, z: -11 }
export const levelTable: Point = { x: X - 3.6, z: -15.4 }
export const houseShelf: Point = { x: X + 5, z: -16.4 }
/** Where friends may stand guard. */
export const standGround: Rect = { x0: X - 21, x1: X + 21, z0: -36, z1: -1.6 }
export const street: Rect = { x0: X - 27, x1: X + 27, z0: -38, z1: -31.4 }

const around = (dx: number, z: number, hx: number, hz: number): Rect => ({ x0: X + dx - hx, x1: X + dx + hx, z0: z - hz, z1: z + hz })
/** The furniture, by what it is. */
export const furniture = { bed: around(-4.9, -11, 0.85, 1.2), table: around(-3.6, -16.4, 0.95, 0.6), shelf: around(5.9, -16.4, 0.25, 0.8) } as const
/** The garden wall in its pieces, with three ways in: from the street and on either side. */
export const gardenWalls: readonly { x: number; z: number; long: number; turned: boolean }[] = [-1, 1].flatMap((s) => [
  { x: X + s * 8, z: -28, long: 11.6, turned: false }, { x: X + s * 13.8, z: -21.7, long: 12.6, turned: true }, { x: X + s * 13.8, z: -6.1, long: 13, turned: true }, { x: X + s * 9.4, z: 0.1, long: 9, turned: false },
])
export const gardenLamps: readonly (Point & { yaw: number })[] = ([[-2.9, -27.4, 0], [2.9, -27.4, 0], [-13.2, -16.2, 1.57], [13.2, -16.2, -1.57], [-4.2, -5.2, 0.6], [4.2, -5.2, -0.6]] as const).map(([dx, z, yaw]) => ({ x: X + dx, z, yaw }))
export const streetLamps: readonly (Point & { lean: number; yaw: number })[] = ([[-8, -31, 0.16, 0], [12, -31, -0.1, 0], [-15, -38.8, 0.3, 3]] as const).map(([dx, z, lean, yaw]) => ({ x: X + dx, z, lean, yaw }))
export const deadTrees: readonly Point[] = ([[-11, -24.5], [11.4, -24], [-10.6, -4], [10.8, -4.6], [-20, -38.8], [20, -28.6], [-4.4, -39.4]] as const).map(([dx, z]) => ({ x: X + dx, z }))
export const emptyHouses: readonly (Point & { yaw: number })[] = ([[-8, -44.5, Math.PI], [8, -44.5, Math.PI], [-18.5, -44.8, Math.PI], [18.6, -44.8, Math.PI],
  [-24.5, -23.5, Math.PI / 2], [24.5, -23.5, -Math.PI / 2], [-24.5, -4.5, Math.PI / 2], [24.5, -4.5, -Math.PI / 2]] as const).map(([dx, z, yaw]) => ({ x: X + dx, z, yaw }))
const emptyHouseBox = ({ x, z, yaw }: Point & { yaw: number }): Rect => {
  const [a, b] = Math.abs(Math.sin(yaw)) > 0.5 ? [3.7, 4] : [4, 3.7]
  return { x0: x - a, x1: x + a, z0: z - b, z1: z + b }
}

/** A wall along x, open where its doors are. */
const wall = (z: number, doors: readonly number[]): Rect[] => {
  const out: Rect[] = []
  let from: number = outer.x0
  for (const at of doors) { out.push({ x0: from, x1: at - doorWide / 2, z0: z - thick, z1: z + thick }); from = at + doorWide / 2 }
  return [...out, { x0: from, x1: outer.x1, z0: z - thick, z1: z + thick }]
}
export const houseWalls: readonly Rect[] = [
  ...wall(outer.z0, [X]), ...wall(outer.z1, [X]), ...wall(middleZ, [innerDoorX]), ...[outer.x0, outer.x1].map((x) => ({ x0: x - thick, x1: x + thick, z0: outer.z0, z1: outer.z1 })),
]
export const otherSolids: readonly Rect[] = [
  ...gateBlocks(otherGate, -1), ...houseWalls, ...Object.values(furniture), around(-3.8, -21.62, 0.12, 0.13), around(3.8, -21.62, 0.12, 0.13),
  ...gardenWalls.map(({ x, z, long, turned }) => turned ? { x0: x - 0.22, x1: x + 0.22, z0: z - long / 2, z1: z + long / 2 } : { x0: x - long / 2, x1: x + long / 2, z0: z - 0.22, z1: z + 0.22 }),
  ...gardenLamps.map(({ x, z }) => around(x - X, z, 0.2, 0.2)), ...streetLamps.map(({ x, z }) => around(x - X, z, 0.2, 0.2)), ...deadTrees.map(({ x, z }) => around(x - X, z, 0.3, 0.3)), ...emptyHouses.map(emptyHouseBox),
]
const land: Rect = { x0: X - 27, x1: X + 27, z0: -47, z1: -0.6 }
const through: Rect = { x0: X - 1.45, x1: X + 1.45, z0: -1, z1: 0.5 }

const way = (points: readonly (readonly [number, number])[]): readonly Point[] => points.map(([dx, z]) => ({ x: X + dx, z }))
/** From the street to the gate: through the house, and round it on either side. */
export const ways: readonly (readonly Point[])[] = [
  way([[0, -41], [0, -36], [0, -28.4], [0, -23], [0, -20], [0, -17.6], [2.6, -14.8], [2.6, -12.4], [0, -10.2], [0, -7.4], [0, -0.2]]),
  way([[-23.5, -33.6], [-19.5, -33], [-19, -14.2], [-13.6, -14.1], [-9.6, -12.4], [-8.6, -7.4], [-2.4, -5.2], [0, -2.6], [0, -0.2]]),
  way([[23.5, -33.6], [19.5, -33], [19, -14.2], [13.6, -14.1], [9.6, -12.4], [8.6, -7.4], [2.4, -5.2], [0, -2.6], [0, -0.2]]),
]

const clamp = (v: number, low: number, high: number) => Math.max(low, Math.min(v, high))
const inside = (x: number, z: number, r: Rect) => x >= r.x0 && x <= r.x1 && z >= r.z0 && z <= r.z1
const inArch = (x: number) => x >= through.x0 && x <= through.x1
/** Under the roof of the house, doorways included. */
export const insideHouse = (x: number, z: number) => inside(x, z, outer)
/** The floors lie a little above the ground. */
export const otherGround = (x: number, z: number) => inside(x, z, outer) ? 0.055 : inside(x, z, porch) ? 0.125 : 0.035

/** Puts a point on the ground of this side, out of everything that stands there. */
export function settleOver(point: Point) {
  for (let pass = 0; pass < 3; pass++) {
    point.x = clamp(point.x, land.x0, land.x1)
    point.z = clamp(point.z, land.z0, inArch(point.x) ? through.z1 : land.z1)
    for (let i = 0; i < otherSolids.length; i++) pushOut(point, otherSolids[i])
  }
  return point
}
export const otherStep = (x: number, z: number): Point => settleOver({ x: Math.max(x, land.x0), z })

const padding = playerRadius + 0.035
const standable = (at: Point) => { const p = settleOver({ x: at.x, z: at.z }); return Math.abs(p.x - at.x) < 1e-6 && Math.abs(p.z - at.z) < 1e-6 }
const corners: readonly Point[] = otherSolids.flatMap((r) => [r.x0 - padding, r.x1 + padding].flatMap((x) => [r.z0 - padding, r.z1 + padding].map((z) => ({ x, z })))).filter(standable)
const sees = new Int8Array(corners.length ** 2)
function clearLeg(a: Point, b: Point) {
  const delta = { x: b.x - a.x, z: b.z - a.z }
  return otherSolids.every((r) => { const hit = segmentHits(a, delta, r, playerRadius - 0.001); return hit === undefined || hit === 0 })
}
export function otherRoute(from: Point, to: Point): Point[] {
  return shortestWay(from, settleOver({ x: to.x, z: to.z }), corners, sees, clearLeg).map(({ x, z }) => ({ x, z }))
}
/** Home: to the gate and through it. */
export const toTheGate = (from: Point): Point[] => [...otherRoute(from, { x: otherGate.x, z: -1.2 }), { x: otherGate.x, z: 0.3 }]

/** Where one comes out after stepping through the arch, or null when the step stays on its side. */
export function crossing(from: Point, to: Point): { side: 'other' | 'city'; x: number; z: number } | null {
  const over = onOtherSide(from.x), gate = over ? otherGate : farGate, out = over ? farGate : otherGate
  const passed = over ? from.z < gate.z && to.z >= gate.z : from.z > gate.z && to.z <= gate.z
  if (!passed || Math.abs(to.x - gate.x) > 1.6) return null
  return { side: over ? 'city' : 'other', x: out.x + to.x - gate.x, z: out.z + (over ? 0.75 : -0.75) }
}
