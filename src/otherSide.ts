// The other side of the old gate: the house that guards it, its garden and the empty
// street, 400 metres from the city so that neither is ever seen from the other. Its
// numbers serve the walk, the camera, the radar, the zombies' ways and the 3D scene
// (games/zombie-door/rendering/otherStage.ts). No DOM or Babylon.
import { playerRadius, pushOut, segmentHits, shortestWay } from './cornerWalk'
import { farGate, gateBlocks } from './gateLayout'
import type { Point, Rect } from './walkmap'

export const otherX = 400
export const onOtherSide = (x: number) => x > 300
/** Layers of the scene: what only the city's eye sees (its sky), and what only the eye over there does. */
export const cityOnly = 0x08000000
export const otherOnly = 0x10000000
/** The gate over there looks toward the house. */
export const otherGate: Point = { x: otherX, z: 0 }

const X = otherX, thick = 0.14
const around = (dx: number, z: number, hx: number, hz: number): Rect => ({ x0: X + dx - hx, x1: X + dx + hx, z0: z - hz, z1: z + hz })
const both = <T>(make: (side: -1 | 1) => T): T[] => [make(-1), make(1)]

// --- The house: a hall from front to back, and a wing of two rooms on either side ---
const wide = 17, front = -34, back = -14, middleZ = -24, hall = 5.5
const outer: Rect = { x0: X - wide, x1: X + wide, z0: front, z1: back }
export type Opening = { at: number; wide: number; y0: number; y1: number }
/** A wall along x or z, counted from the middle of the gate, with its doors and windows. */
export type Wall = { along: 'x' | 'z'; from: number; to: number; fixed: number; high: number; doors: readonly Opening[]; windows: readonly Opening[] }
const wingHigh = 5.4, hallHigh = 8.6
const door = (at: number, broad = 3): Opening => ({ at, wide: broad, y0: 0, y1: 3.5 })
const tall = (at: number): Opening => ({ at, wide: 1.7, y0: 1.1, y1: 3.9 })
const upper = (at: number): Opening => ({ at, wide: 1.5, y0: 5.5, y1: 7.4 })
export const walls: readonly Wall[] = [
  ...[front, back].flatMap((fixed): Wall[] => [
    { along: 'x', from: -hall, to: hall, fixed, high: hallHigh, doors: [door(0, 3.6)], windows: [upper(-3.4), upper(0), upper(3.4)] },
    ...both((s): Wall => ({ along: 'x', from: s < 0 ? -wide : hall, to: s < 0 ? -hall : wide, fixed, high: wingHigh, doors: fixed === back ? [door(s * 11)] : [], windows: (fixed === back ? [7.6, 14.6] : [8, 11.2, 14.4]).map((at) => tall(s * at)) })),
  ]),
  ...both((s): Wall => ({ along: 'z', from: front, to: back, fixed: s * wide, high: wingHigh, doors: [door(-29)], windows: [tall(-25.7), tall(-21.4), tall(-17)] })),
  ...both((s): Wall => ({ along: 'z', from: front, to: back, fixed: s * hall, high: hallHigh, doors: [door(-29), door(-19)], windows: [] })),
  ...both((s): Wall => ({ along: 'x', from: s < 0 ? -wide : hall, to: s < 0 ? -hall : wide, fixed: middleZ, high: wingHigh, doors: [door(s * 11)], windows: [] })),
]
const span = ({ along, fixed }: Wall, a: number, b: number): Rect => along === 'x' ? { x0: X + a, x1: X + b, z0: fixed - thick, z1: fixed + thick } : { x0: X + fixed - thick, x1: X + fixed + thick, z0: a, z1: b }
const doorways = walls.flatMap((wall) => wall.doors.map(({ at, wide }) => span(wall, at - wide / 2, at + wide / 2)))
const room = (x0: number, x1: number, z0: number, z1: number): Rect => ({ x0: X + x0 + thick, x1: X + x1 - thick, z0: z0 + thick, z1: z1 - thick })
export const house = {
  outer, middleZ, hall, wide, wingHigh, hallHigh, doorways,
  rooms: [room(-hall, hall, front, back), room(-wide, -hall, front, middleZ), room(-wide, -hall, middleZ, back), room(hall, wide, front, middleZ), room(hall, wide, middleZ, back)] as readonly Rect[],
} as const
/** How high the ceiling is over a place in the house. */
export const houseCeiling = (x: number) => Math.abs(x - X) < hall ? 7.4 : 4.9
export const houseWalls: readonly Rect[] = walls.flatMap((wall) => {
  const cuts = [wall.from, ...wall.doors.flatMap(({ at, wide }) => [at - wide / 2, at + wide / 2]).sort((a, b) => a - b), wall.to]
  return Array.from({ length: cuts.length / 2 }, (_, i) => span(wall, cuts[i * 2], cuts[i * 2 + 1]))
})
/** The porch, on four columns, and the bell that starts a wave. */
export const porch: Rect = { x0: X - 7, x1: X + 7, z0: -38.4, z1: front }
export const porchColumns: readonly Point[] = [-6.2, -2.7, 2.7, 6.2].map((dx) => ({ x: X + dx, z: -37.7 }))
export const hallColumns: readonly Point[] = both((s) => [-30.6, -17.4].map((z) => ({ x: X + s * 4, z }))).flat()
export const bellAt: Point = { x: X + 4.4, z: -37.6 }
export const bedSide: Point = { x: X - 13, z: -16.2 }
export const levelTable: Point = { x: X - 8.2, z: -31 }
export const houseShelf: Point = { x: X - 14.6, z: -25.6 }
/** The furniture, by what it is. */
export const furniture = {
  bed: around(-15.2, -16.2, 1.1, 1.6), wardrobe: around(-16.3, -22.2, 0.42, 1.1), table: around(-8.2, -32.2, 1.25, 0.75), shelf: around(-14.6, -24.5, 1.1, 0.3),
  dining: around(9.6, -32, 2.4, 0.75), counter: around(16.2, -25.7, 0.5, 1.3), plants: around(15.8, -17, 0.7, 2.2), pots: around(7.9, -23.2, 1.4, 0.5),
} as const

// --- The garden round it ---
export const garden: Rect = { x0: X - 30, x1: X + 30, z0: -62, z1: 0 }
const sideGate = -46
/** The garden wall in its pieces, with three ways in: from the street and on either side. */
export const gardenWalls: readonly { x: number; z: number; long: number; turned: boolean }[] = [-1, 1].flatMap((s) => [
  { x: X + s * 16.6, z: garden.z0, long: 26.8, turned: false }, { x: X + s * 30, z: -55.3, long: 13.4, turned: true }, { x: X + s * 30, z: -21.7, long: 43.4, turned: true }, { x: X + s * 18.4, z: 0.1, long: 23.2, turned: false },
])
export const gardenFountain: Point = { x: X, z: -52 }
/** Low trimmed hedges and beds of flowers, that one walks round. */
export const hedges: readonly { x: number; z: number; long: number; turned: boolean }[] = [-1, 1].flatMap((s) => [
  { x: X + s * 11, z: -57.4, long: 8.4, turned: false }, { x: X + s * 11, z: -47, long: 8.4, turned: false }, { x: X + s * 16.6, z: -52.2, long: 6, turned: true }, { x: X + s * 26.6, z: -20, long: 9, turned: true },
])
export const flowerBeds: readonly { x: number; z: number; long: number; turned: boolean }[] = [-1, 1].flatMap((s) => [
  { x: X + s * 11, z: -52.2, long: 5, turned: false }, { x: X + s * 11.6, z: -36, long: 6, turned: false }, { x: X + s * 19.6, z: -19, long: 5, turned: true },
])
export const benches: readonly (Point & { yaw: number })[] = [-1, 1].flatMap((s) => [{ x: X + s * 5.4, z: -57.6, yaw: 0 }, { x: X + s * 27.8, z: -33, yaw: -s * Math.PI / 2 }, { x: X + s * 8.4, z: -2, yaw: Math.PI }])
export const gardenLamps: readonly (Point & { yaw: number })[] = [-1, 1].flatMap((s) => ([[3.6, -61, 0], [3.3, -47, 0], [4, -40.6, 0], [29.2, -42.6, 1.57], [29.2, -49.4, 1.57], [18.4, -37.4, 0.8], [18.6, -12.4, 0.8], [27.6, -7, 1.57], [4.6, -9, 0.6], [4.4, -3.4, 0.6]] as const)
  .map(([dx, z, yaw]) => ({ x: X + s * dx, z, yaw: -s * yaw })))
export const deadTrees: readonly Point[] = [-1, 1].flatMap((s) => ([[21.4, -57.4], [25.6, -52.6], [26.6, -38.4], [27, -28], [18.8, -33.2], [26.4, -11.4], [14.6, -4], [21, -4.4], [37.2, -61.4], [24, -74.2]] as const).map(([dx, z], i) => ({ x: X + s * (dx + (s > 0 ? i % 3 * 0.5 : 0)), z })))

// --- The places to hold ---
export type Area = { id: 'front' | 'west' | 'east' | 'hall' | 'left' | 'right'; lamp: Point; land: readonly Rect[] }
const land0 = (x0: number, x1: number, z0: number, z1: number): Rect => ({ x0: X + x0, x1: X + x1, z0, z1 })
export const areas: readonly Area[] = [
  { id: 'front', lamp: { x: X - 2.4, z: -44 }, land: [land0(-30, 30, -62, -36)] },
  { id: 'west', lamp: { x: X - 21.9, z: -26.6 }, land: [land0(-30, -17, -36, 0)] },
  { id: 'east', lamp: { x: X + 21.9, z: -26.6 }, land: [land0(17, 30, -36, 0)] },
  { id: 'hall', lamp: { x: X - 2.4, z: -24 }, land: [land0(-hall, hall, -36, back)] },
  { id: 'left', lamp: { x: X - 7.8, z: -26.4 }, land: [land0(-17, -hall, -36, back)] },
  { id: 'right', lamp: { x: X + 7.8, z: -26.4 }, land: [land0(hall, 17, -36, back)] },
]
/** Which of them a point lies in, or -1. Runs every frame. */
export function areaAt(x: number, z: number): number {
  for (let i = 0; i < areas.length; i++) {
    const r = areas[i].land[0]
    if (x >= r.x0 && x < r.x1 && z >= r.z0 && z < r.z1) return i
  }
  return -1
}

/** Where friends may stand guard. */
export const standGround: Rect = { x0: X - 29.5, x1: X + 29.5, z0: -61.5, z1: -1.6 }
export const street: Rect = { x0: X - 38, x1: X + 38, z0: -73.4, z1: -64.6 }
export const streetLamps: readonly (Point & { lean: number; yaw: number })[] = ([[-10, -64, 0.16, 0], [14, -64, -0.1, 0], [-20, -74.2, 0.3, 3]] as const).map(([dx, z, lean, yaw]) => ({ x: X + dx, z, lean, yaw }))
export const emptyHouses: readonly (Point & { yaw: number })[] = ([[-9, -80.5, Math.PI], [9, -80.5, Math.PI], [-23, -80.8, Math.PI], [23, -80.8, Math.PI],
  [-42, -56, Math.PI / 2], [42, -56, -Math.PI / 2], [-42, -30, Math.PI / 2], [42, -30, -Math.PI / 2]] as const).map(([dx, z, yaw]) => ({ x: X + dx, z, yaw }))
const emptyHouseBox = ({ x, z, yaw }: Point & { yaw: number }): Rect => {
  const [a, b] = Math.abs(Math.sin(yaw)) > 0.5 ? [3.7, 4] : [4, 3.7]
  return { x0: x - a, x1: x + a, z0: z - b, z1: z + b }
}
const strip = ({ x, z, long, turned }: { x: number; z: number; long: number; turned: boolean }, half: number): Rect => around(x - X, z, turned ? half : long / 2, turned ? long / 2 : half)
const spot = (half: number) => ({ x, z }: Point) => around(x - X, z, half, half)
export const otherSolids: readonly Rect[] = [
  ...gateBlocks(otherGate, -1), ...houseWalls, ...Object.values(furniture), ...porchColumns.map(spot(0.36)), ...hallColumns.map(spot(0.4)), ...areas.map(({ lamp }) => spot(0.3)(lamp)),
  ...gardenWalls.map((wall) => strip(wall, 0.24)), ...hedges.map((row) => strip(row, 0.4)), ...flowerBeds.map((bed) => strip(bed, 0.55)), spot(2.2)(gardenFountain),
  ...benches.map(({ x, z, yaw }) => Math.abs(Math.sin(yaw)) > 0.5 ? around(x - X, z, 0.35, 0.85) : around(x - X, z, 0.85, 0.35)),
  ...gardenLamps.map(spot(0.2)), ...streetLamps.map(spot(0.2)), ...deadTrees.map(spot(0.3)), ...emptyHouses.map(emptyHouseBox),
]
const land: Rect = { x0: X - 38, x1: X + 38, z0: -78, z1: -0.6 }
const through: Rect = { x0: X - 1.45, x1: X + 1.45, z0: -1, z1: 0.5 }

const way = (points: readonly (readonly [number, number])[]): readonly Point[] => points.map(([dx, z]) => ({ x: X + dx, z }))
const start = [[-35, -76], [-34.4, -69], [-34, sideGate], [-28.4, sideGate]] as const
const wing = (s: -1 | 1) => way(([...start, [-22.4, -38], [-20.6, -29], [-17, -29], [-13.6, -29], [-11, -26.4], [-11, -22], [-11, -11.6], [-3.4, -6], [0, -2.6], [0, -0.2]] as const).map(([dx, z]) => [-s * dx, z]))
const round = (s: -1 | 1) => way(([...start, [-24.2, -38], [-23.4, -24], [-23.2, -11], [-12, -7.6], [-3, -5], [0, -2.6], [0, -0.2]] as const).map(([dx, z]) => [-s * dx, z]))
/** From the street to the gate: through the hall, through either wing, and round the house on either side. */
export const ways: readonly (readonly Point[])[] = [
  way([[0, -77], [0, -69], [0, -58.6], [5.2, -52], [0, -45.4], [0, -40], [0, -34], [0, -24], [0, -14], [0, -10], [0, -6], [0, -0.2]]), wing(-1), wing(1), round(-1), round(1),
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
  // How far past the arch the step ends, and starts: on its line one is not through yet.
  const ahead = over ? 1 : -1, past = (to.z - gate.z) * ahead, before = (from.z - gate.z) * ahead
  if (past < 0 || past <= before || before > 0.5 || Math.abs(to.x - gate.x) > 1.6) return null
  return { side: over ? 'city' : 'other', x: out.x + to.x - gate.x, z: out.z + to.z - gate.z }
}
