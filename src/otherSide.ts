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

// --- The house: three bays side by side, one for each lane, joined by doors in the walls between ---
const wide = 15, front = -30, back = -14, hall = 5
/** Where the three lanes run, counted from the middle of the gate: the middle one first. */
export const lanes = [0, -10, 10] as const
const outer: Rect = { x0: X - wide, x1: X + wide, z0: front, z1: back }
export type Opening = { at: number; wide: number; y0: number; y1: number }
/** A wall along x or z, counted from the middle of the gate, with its doors and windows. */
export type Wall = { along: 'x' | 'z'; from: number; to: number; fixed: number; high: number; doors: readonly Opening[]; windows: readonly Opening[] }
const wingHigh = 7, hallHigh = 8.6
const door = (at: number, broad = 3.6): Opening => ({ at, wide: broad, y0: 0, y1: 4.2 })
const tall = (at: number): Opening => ({ at, wide: 1.7, y0: 1.1, y1: 3.9 })
const upper = (at: number): Opening => ({ at, wide: 1.5, y0: 5.5, y1: 7.4 })
export const walls: readonly Wall[] = [
  ...[front, back].flatMap((fixed): Wall[] => [
    { along: 'x', from: -hall, to: hall, fixed, high: hallHigh, doors: [door(0)], windows: [upper(-3.4), upper(0), upper(3.4)] },
    ...both((s): Wall => ({ along: 'x', from: s < 0 ? -wide : hall, to: s < 0 ? -hall : wide, fixed, high: wingHigh, doors: [door(s * 10)], windows: [6.5, 13.5].map((at) => tall(s * at)) })),
  ]),
  ...both((s): Wall => ({ along: 'z', from: front, to: back, fixed: s * wide, high: wingHigh, doors: [], windows: [tall(-26.5), tall(-22), tall(-17.5)] })),
  ...both((s): Wall => ({ along: 'z', from: front, to: back, fixed: s * hall, high: hallHigh, doors: [door(-26, 3), door(-18, 3)], windows: [] })),
]
const span = ({ along, fixed }: Wall, a: number, b: number): Rect => along === 'x' ? { x0: X + a, x1: X + b, z0: fixed - thick, z1: fixed + thick } : { x0: X + fixed - thick, x1: X + fixed + thick, z0: a, z1: b }
const doorways = walls.flatMap((wall) => wall.doors.map(({ at, wide }) => span(wall, at - wide / 2, at + wide / 2)))
const room = (x0: number, x1: number, z0: number, z1: number): Rect => ({ x0: X + x0 + thick, x1: X + x1 - thick, z0: z0 + thick, z1: z1 - thick })
export const house = {
  outer, hall, wide, wingHigh, hallHigh, doorways,
  rooms: [room(-hall, hall, front, back), room(-wide, -hall, front, back), room(hall, wide, front, back)] as readonly Rect[],
} as const
/** How high the ceiling is over a place in the house. */
export const houseCeiling = (x: number) => Math.abs(x - X) < hall ? 7.4 : 6.4
export const houseWalls: readonly Rect[] = walls.flatMap((wall) => {
  const cuts = [wall.from, ...wall.doors.flatMap(({ at, wide }) => [at - wide / 2, at + wide / 2]).sort((a, b) => a - b), wall.to]
  return Array.from({ length: cuts.length / 2 }, (_, i) => span(wall, cuts[i * 2], cuts[i * 2 + 1]))
})
/** The porch, on four columns, and the bell that starts a wave. */
export const porch: Rect = { x0: X - 7, x1: X + 7, z0: front - 4.4, z1: front }
export const porchColumns: readonly Point[] = [-6.2, -2.7, 2.7, 6.2].map((dx) => ({ x: X + dx, z: front - 3.7 }))
export const hallColumns: readonly Point[] = both((s) => [-22.6, -15.4].map((z) => ({ x: X + s * 3.6, z }))).flat()
export const bellAt: Point = { x: X + 4.4, z: front - 3.6 }
export const bedSide: Point = { x: X - 11.6, z: -16.4 }
export const levelTable: Point = { x: X - 7.6, z: -27.2 }
export const houseShelf: Point = { x: X - 13.4, z: -28.3 }
/** The furniture, by what it is. */
export const furniture = {
  bed: around(-13.4, -16.4, 1, 1.5), wardrobe: around(-14.4, -22, 0.42, 1.1), table: around(-7.6, -28.4, 1.1, 0.7), shelf: around(-13.4, -29.4, 1.1, 0.3),
  dining: around(7.2, -22, 0.75, 2), counter: around(14.2, -23, 0.5, 1.3), plants: around(14, -17, 0.7, 2.2), pots: around(13, -29.4, 1.4, 0.5),
} as const

// --- The garden round it ---
export const garden: Rect = { x0: X - 30, x1: X + 30, z0: -62, z1: 0 }
/** The garden wall in its pieces, with a way in from the street for each lane. */
export const gardenWalls: readonly { x: number; z: number; long: number; turned: boolean }[] = [-1, 1].flatMap((s) => [
  { x: X + s * 5, z: garden.z0, long: 3.6, turned: false }, { x: X + s * 21.6, z: garden.z0, long: 16.8, turned: false }, { x: X + s * 30, z: -31, long: 62, turned: true }, { x: X + s * 18.4, z: 0.1, long: 23.2, turned: false },
])
export const gardenFountain: Point = { x: X + 23, z: -47 }
/** Low trimmed hedges between the lanes and beside them, with a gap to cross by, and beds of flowers. */
export const hedges: readonly { x: number; z: number; long: number; turned: boolean }[] = [-1, 1].flatMap((s) => [5, 15].flatMap((dx) => [
  { x: X + s * dx, z: -52, long: 12, turned: true }, { x: X + s * dx, z: -38.5, long: 7, turned: true },
]))
export const flowerBeds: readonly { x: number; z: number; long: number; turned: boolean }[] = [-1, 1].flatMap((s) => [-55, -36, -21].map((z) => ({ x: X + s * 20, z, long: 6, turned: true })))
export const benches: readonly (Point & { yaw: number })[] = [-1, 1].flatMap((s) => [{ x: X + s * 22, z: -59, yaw: 0 }, { x: X + s * 27.8, z: -33, yaw: -s * Math.PI / 2 }, { x: X + s * 22, z: -2, yaw: Math.PI }])
export const gardenLamps: readonly (Point & { yaw: number })[] = [-1, 1].flatMap((s) => ([[3.6, -61, 0], [3.3, -47, 0], [3.6, -40.6, 0], [29.2, -42.6, 1.57], [29.2, -49.4, 1.57], [18.4, -37.4, 0.8], [18.6, -12.4, 0.8], [27.6, -7, 1.57], [4.6, -10, 0.6], [4.4, -3.4, 0.6]] as const)
  .map(([dx, z, yaw]) => ({ x: X + s * dx, z, yaw: -s * yaw })))
export const deadTrees: readonly Point[] = [-1, 1].flatMap((s) => ([[21.4, -57.4], [25.6, -52.6], [26.6, -38.4], [27, -28], [21.8, -29.2], [26.4, -11.4], [16.6, -4], [23, -4.4], [37.2, -61.4], [24, -74.2]] as const).map(([dx, z], i) => ({ x: X + s * (dx + (s > 0 ? i % 3 * 0.5 : 0)), z })))

// --- The places to hold: the three lanes, each with its lamp at the gate's end ---
export type Area = { id: 'hall' | 'left' | 'right'; lamp: Point; land: readonly Rect[] }
const land0 = (x0: number, x1: number, z0: number, z1: number): Rect => ({ x0: X + x0, x1: X + x1, z0, z1 })
export const areas: readonly Area[] = ([['hall', 0, -5, 5], ['left', 1, -30, -5], ['right', 2, 5, 30]] as const)
  .map(([id, lane, x0, x1]): Area => ({ id, lamp: { x: X + lanes[lane] - 2.4, z: -10.6 }, land: [land0(x0, x1, -62, -6)] }))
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
export const streetLamps: readonly (Point & { lean: number; yaw: number })[] = ([[-5, -64, 0.16, 0], [14, -64, -0.1, 0], [-20, -74.2, 0.3, 3]] as const).map(([dx, z, lean, yaw]) => ({ x: X + dx, z, lean, yaw }))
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
/** From the street to the gate: straight up a lane, through its own bay of the house, and in to the arch. */
export const ways: readonly (readonly Point[])[] = lanes.map((x) => way([
  ...[x ? -75 : -77, -69, -58, -45, -30, -22, -14, -7].map((z) => [x, z] as const),
  ...(x ? [[Math.sign(x) * 2, -7] as const] : []), [0, -2.6], [0, -0.2],
]))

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
