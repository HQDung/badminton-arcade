// The other side of the old gate: the house that guards it, its garden and the empty
// street, 400 metres from the city so that neither is ever seen from the other. Its
// numbers serve the walk, the camera, the radar, the zombies' ways and the 3D scene
// (games/zombie-door/rendering/otherStage.ts). No DOM or Babylon.
import { playerRadius, pushOut, segmentHits, shortestWay } from './cornerWalk.ts'
import { ruins } from './brokenGarden.ts'
import { drowned, moundHigh, onMound } from './flood.ts'
import { farGate, gateBlocks } from './gateLayout.ts'
import { laterMaps } from './otherMaps.ts'
import { moreWays } from './moreWays.ts'
import { blockBox, houseBlocks, openBlocks, phoBlocks, type Block } from './shutWays.ts'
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
const wallRects = (some: readonly Wall[]): readonly Rect[] => some.flatMap((wall) => {
  const cuts = [wall.from, ...wall.doors.flatMap(({ at, wide }) => [at - wide / 2, at + wide / 2]).sort((a, b) => a - b), wall.to]
  return Array.from({ length: cuts.length / 2 }, (_, i) => span(wall, cuts[i * 2], cuts[i * 2 + 1]))
})
export const houseWalls = wallRects(walls)
/** Whether a wall is one of the hall in the middle, which stands even when the wings have fallen. */
export const ofHall = ({ along, from, fixed }: Wall) => along === 'x' ? from === -hall : Math.abs(fixed) === hall
export const hallWalls = wallRects(walls.filter(ofHall))
/** The porch, on four columns. */
export const porch: Rect = { x0: X - 7, x1: X + 7, z0: front - 4.4, z1: front }
export const porchColumns: readonly Point[] = [-6.2, -2.7, 2.7, 6.2].map((dx) => ({ x: X + dx, z: front - 3.7 }))
export const hallColumns: readonly Point[] = both((s) => [-22.6, -15.4].map((z) => ({ x: X + s * 3.6, z }))).flat()
export let bedSide: Point = { x: X - 11.6, z: -16.4 }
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
export type Area = { id: 'hall' | 'left' | 'right' | 'far'; lamp: Point; land: readonly Rect[] }
const land0 = (x0: number, x1: number, z0: number, z1: number): Rect => ({ x0: X + x0, x1: X + x1, z0, z1 })
export let areas: readonly Area[] = ([['hall', 0, -5, 5], ['left', 1, -30, -5], ['right', 2, 5, 30]] as const)
  .map(([id, lane, x0, x1]): Area => ({ id, lamp: { x: X + lanes[lane], z: lane ? -10.6 : -13 }, land: [land0(x0, x1, -62, -6)] }))
/** Which of them a point lies in, or -1. Runs every frame. */
export function areaAt(x: number, z: number, among = areas): number {
  // What more people hold lies within the land of the others, and goes first.
  for (let i = among.length - 1; i >= 0; i--) {
    const r = among[i].land[0]
    if (x >= r.x0 && x < r.x1 && z >= r.z0 && z < r.z1) return i
  }
  return -1
}

/** Where friends may stand guard. */
export let standGround: Rect = { x0: X - 29.5, x1: X + 29.5, z0: -61.5, z1: -1.6 }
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
export let otherSolids: readonly Rect[] = [
  ...gateBlocks(otherGate, -1), ...houseWalls, ...Object.values(furniture), ...porchColumns.map(spot(0.36)), ...hallColumns.map(spot(0.4)),
  ...gardenWalls.map((wall) => strip(wall, 0.24)), ...hedges.map((row) => strip(row, 0.4)), ...flowerBeds.map((bed) => strip(bed, 0.55)), spot(2.2)(gardenFountain),
  ...benches.map(({ x, z, yaw }) => Math.abs(Math.sin(yaw)) > 0.5 ? around(x - X, z, 0.35, 0.85) : around(x - X, z, 0.85, 0.35)),
  ...gardenLamps.map(spot(0.2)), ...streetLamps.map(spot(0.2)), ...deadTrees.map(spot(0.3)), ...emptyHouses.map(emptyHouseBox),
]
const land: Rect = { x0: X - 38, x1: X + 38, z0: -78, z1: -0.6 }
const through: Rect = { x0: X - 1.45, x1: X + 1.45, z0: -1, z1: 0.5 }

const way = (points: readonly (readonly [number, number])[]): readonly Point[] => points.map(([dx, z]) => ({ x: X + dx, z }))
/** From the street to the gate: straight up a lane, through its own bay of the house, and in to the arch. */
export let ways: readonly (readonly Point[])[] = lanes.map((x) => way([
  ...[x ? -75 : -77, -69, -58, -45, -30, -22, -14, -7].map((z) => [x, z] as const),
  ...(x ? [[Math.sign(x) * 2, -7] as const] : []), [0, -2.6], [0, -0.2],
]))

// --- Map 2, the pho street: two alleys that meet before the gate, and a side alley that comes in below them ---
/** 0 is the empty one of the lesson, which no level uses. */
export type MapId = 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11
/** The open lands: everything but the house and the pho street. */
export type OpenMap = Exclude<MapId, 1 | 2>
/** Shop houses `deep` metres deep, standing free with lanes between them: which way each row faces, along what line, and from where to where.
 *  As round the house, a street runs right across the bottom and nothing shuts the sides. */
export const shopRows: readonly { faces: 'east' | 'west' | 'north' | 'south'; at: number; from: number; to: number; deep: number }[] = [
  // The two alleys with the block between them.
  { faces: 'east', at: -14, from: -61, to: -49, deep: 6 }, { faces: 'east', at: -14, from: -40, to: -29, deep: 6 },
  { faces: 'west', at: 14, from: -61, to: -49, deep: 6 }, { faces: 'west', at: 14, from: -40, to: -27, deep: 6 }, { faces: 'west', at: 14, from: -18, to: -6, deep: 6 },
  { faces: 'west', at: -6, from: -57, to: -45, deep: 6 }, { faces: 'east', at: 6, from: -57, to: -45, deep: 6 }, { faces: 'north', at: -40, from: -6, to: 6, deep: 5 }, { faces: 'south', at: -62, from: -6, to: 6, deep: 5 },
  // The side alley, open at its far end, and the square with the gate.
  { faces: 'north', at: -24, from: -28, to: -14, deep: 6 }, { faces: 'south', at: -10, from: -28, to: -5, deep: 5 },
  { faces: 'east', at: -5, from: -5, to: 0, deep: 6 }, { faces: 'south', at: 1.8, from: -11, to: 20, deep: 6 },
]
const rowBox = ({ faces, at, from, to, deep }: (typeof shopRows)[number]): Rect => faces === 'east' ? land0(at - deep, at, from, to) : faces === 'west' ? land0(at, at + deep, from, to) : faces === 'north' ? land0(from, to, at - deep, at) : land0(from, to, at, at + deep)
export const shops: readonly Rect[] = shopRows.map(rowBox)
/** The broth cart: one eats there to get well, and pours the pot out once in a fight. */
export const cart: Rect = land0(4.5, 6.9, -8.3, -6.9)
const cartAt: Point = { x: X + 5.7, z: -7.6 }
export const brothFlood = { x: X, z: -11, wide: 8.5 } as const
export const byTheCart = (x: number, z: number) => map === 2 && (x - cartAt.x) * (x - cartAt.x) + (z - cartAt.z) * (z - cartAt.z) < 2.6 * 2.6
export type PhoThing = Point & { kind: 'table' | 'parasol' | 'scooter' | 'bicycle' | 'pot' | 'planter' | 'crates'; yaw: number; half: number }
/** What stands along the walls, out of everybody's way. */
export const phoThings: readonly PhoThing[] = ([
  ['table', 10.6, -9.4, 0.4, 0.55], ['table', 11.4, -14.6, 1.2, 0.55], ['table', 10.4, -19.8, 2, 0.55], ['parasol', 12.7, -12, 0, 0.12], ['parasol', 12.5, -17.4, 1, 0.12], ['table', -11.4, -29.6, 0.7, 0.55], ['parasol', -12.7, -27.6, 0, 0.12],
  ['scooter', -13.1, -47.4, 0, 0.45], ['scooter', 13.1, -52.6, Math.PI, 0.45], ['scooter', -20.6, -23.2, Math.PI / 2, 0.45], ['bicycle', 13.2, -34.4, 0, 0.4], ['bicycle', -6.7, -63.4, 0, 0.4],
  ['pot', -13.3, -36.6, 0, 0.35], ['pot', 13.3, -40.4, 0, 0.35], ['pot', -6.7, -54, 0, 0.35], ['pot', 6.7, -67.6, 0, 0.35], ['pot', -4.2, -8.8, 0, 0.35], ['pot', 13.3, -24.6, 0, 0.35],
  ['planter', 3, -39.3, 0, 0.6], ['planter', -3, -39.3, 0, 0.6], ['crates', 6.9, -48.6, 0.2, 0.45], ['crates', -13.2, -69, 0.1, 0.45], ['crates', -16.6, -10.7, 0.3, 0.45],
] as const).map(([kind, dx, z, yaw, half]) => ({ kind, x: X + dx, z, yaw, half }))
/** Strings of silk lanterns from wall to wall. */
export const lanternStrings: readonly { from: Point; to: Point }[] = [
  ...[-60, -51].flatMap((z) => [[-14, -6], [6, 14]].map(([a, b]) => ({ from: { x: X + a, z }, to: { x: X + b, z } }))),
  { from: { x: X - 14, z: -38 }, to: { x: X - 1, z: -40 } }, { from: { x: X + 1, z: -40 }, to: { x: X + 14, z: -38 } },
  { from: { x: X - 14, z: -30 }, to: { x: X + 14, z: -30 } }, { from: { x: X - 5, z: -9 }, to: { x: X + 14, z: -16 } }, { from: { x: X - 20, z: -24 }, to: { x: X - 20, z: -10 } },
]
const junction = [[0, -24], [0, -14], [0, -7], [0, -2.6], [0, -0.2]] as const
const lampSpots = [[-9.1, -39], [9.1, -39], [-9.6, -14]] as const
const mapTwo = {
  solids: [...gateBlocks(otherGate, -1), ...shops, cart, ...phoThings.map(({ x, z, half }) => around(x - X, z, half, half))] as readonly Rect[],
  ways: [
    way([[-10, -75], [-10, -60], [-10, -44], [-8, -34], ...junction]),
    way([[10, -75], [10, -60], [10, -44], [8, -34], ...junction]),
    way([[-28, -17], [-20, -17], [-12, -16], [-4, -13], [0, -9], [0, -7], [0, -2.6], [0, -0.2]]),
  ],
  areas: ([['left', 0, [-38, 0, -78, -24]], ['right', 1, [0, 38, -78, -24]], ['hall', 2, [-38, 38, -24, -6]]] as const)
    .map(([id, n, [x0, x1, z0, z1]]): Area => ({ id, lamp: { x: X + lampSpots[n][0], z: lampSpots[n][1] }, land: [land0(x0, x1, z0, z1)] })),
  stand: { x0: X - 34, x1: X + 34, z0: -61.5, z1: -1.6 } as Rect,
  bed: { x: X + 9, z: -5 } as Point,
}
/** The dead trees that stand in the broken garden too; the others have fallen. */
export const stillStanding = deadTrees.filter((_, i) => i % 3 !== 1)
export const hallLamps = gardenLamps.filter(({ x }) => Math.abs(x - X) < hall)
const { bed: bedBox, wardrobe: wardrobeBox, table: tableBox, shelf: shelfBox } = furniture
export const ruinBox = ({ dx, z, long, half, turned }: (typeof ruins)[number]): Rect => turned ? around(dx, z, half, long / 2) : around(dx, z, long / 2, half)
const brokenSolids: readonly Rect[] = [
  ...gateBlocks(otherGate, -1), ...hallWalls, bedBox, wardrobeBox, tableBox, shelfBox, ...porchColumns.map(spot(0.36)), ...hallColumns.map(spot(0.4)), spot(2.2)(gardenFountain),
  ...hallLamps.map(spot(0.2)), ...streetLamps.map(spot(0.2)), ...stillStanding.map(spot(0.3)), ...emptyHouses.map(emptyHouseBox), ...ruins.map(ruinBox),
]
/** In ruins the places to hold stand round the gate: whoever comes, comes from anywhere. */
export const brokenAreas: readonly Area[] = ([['hall', 0, -9.6, -5, 5], ['left', -10.4, -5.6, -30, -5], ['right', 10.4, -5.6, 5, 30]] as const)
  .map(([id, dx, z, x0, x1]): Area => ({ id, lamp: { x: X + dx, z }, land: [land0(x0, x1, -62, -1)] }))
const mapOne = { solids: otherSolids, ways, areas, stand: standGround, bed: bedSide }
/** What each map is, whichever of them is laid out now. */
export const layouts = { 1: mapOne, 2: mapTwo, ...laterMaps } as const
let map: MapId = 1
/** What shuts each way of a map in a level that does not come by it. The ways of the floating market turn, so none is ever shut there. */
const blocks = Object.fromEntries(Object.entries(layouts).map(([id, laid]) => [id, id === '1' ? houseBlocks : id === '2' ? phoBlocks : openBlocks(Number(id), laid as (typeof layouts)[3])])) as unknown as Readonly<Record<MapId, readonly Block[]>>
export const blocksOf = (of: MapId) => blocks[of]
let shut: readonly number[] = [], broken = false, extra = 0
/** How many ways and places there are now beyond the map's own (moreWays.ts). */
export const extraNow = () => extra
/** All ways of a map in their order, the further ones last. */
export const allWays = (of: MapId): readonly (readonly Point[])[] => [...layouts[of].ways, ...moreWays[of].map(({ way }) => way)]
/** Where zombies rise from in the dry safari, one nest for each way. */
export const nestSpots: readonly Point[] = [...laterMaps[5].nests, ...moreWays[5].flatMap(({ nest }) => nest ? [nest] : [])]
/** Whether the map lies in ruins, as in its last level. */
export const brokenNow = () => broken
/** How often the water of the burst dam has risen, or -1 where no dam has burst. */
let flood = -1
export const floodNow = () => flood
export const setFlood = (risen: number) => { flood = risen }
/** The ways that are shut now. */
export const shutNow = () => shut
/** Shuts those ways of the map that is laid out, for whoever walks as well, and opens all others. `more` further places are held on it. */
export function shutWays(which: readonly number[], fallen = false, more = 0) {
  if (which.join() === shut.join() && fallen === broken && more === extra) return
  extra = more
  shut = which
  broken = fallen
  areas = fallen ? brokenAreas : layouts[map].areas
  if (more) areas = [...areas, ...moreWays[map].slice(0, more).map(({ area, ruin }) => fallen && ruin || area)]
  otherSolids = [...fallen ? brokenSolids : layouts[map].solids, ...blocks[map].filter(({ way }) => shut.includes(way)).map(blockBox)]
  remap()
}
export const mapNow = () => map
/** Whether somebody else at `x` is seen: beyond the gate everybody has a world of their own, so only on the same map (`land`). */
export const seenOver = (x: number, land: number | undefined) => !onOtherSide(x) || land === map
/** Puts another map beyond the gate: everything that walks, fights or is drawn reads it from here. */
export function useMap(next: MapId) {
  if (next === map) return
  map = next
  shut = []
  broken = false
  extra = 0
  flood = -1
  const to = layouts[next]
  otherSolids = to.solids
  ways = to.ways
  areas = to.areas
  standGround = to.stand
  bedSide = to.bed
  // Map 1 is set up before these exist; later changes find them.
  remap()
}

/** Everything that says what the ground beyond the gate is like now. */
export type Ground = { map: MapId; shut: readonly number[]; broken: boolean; extra: number; flood: number; areas: readonly Area[]; ways: readonly (readonly Point[])[]; solids: readonly Rect[]; stand: Rect; bed: Point; corners: readonly Point[]; sees: Int8Array }
/** The ground as it lies, to be put back with `useGround`: a server holds one for each room. */
export const holdGround = (): Ground => ({ map, shut, broken, extra, flood, areas, ways, solids: otherSolids, stand: standGround, bed: bedSide, corners, sees })
/** Only references move, so nothing is measured again. */
export function useGround(to: Ground) {
  map = to.map
  shut = to.shut
  broken = to.broken
  extra = to.extra
  flood = to.flood
  areas = to.areas
  ways = to.ways
  otherSolids = to.solids
  standGround = to.stand
  bedSide = to.bed
  corners = to.corners
  sees = to.sees
}

/** The ways that are walked now: those of the map, or the routes a level without ways has made up. */
export const walkWays = (to: readonly (readonly Point[])[]) => { ways = to }

const clamp = (v: number, low: number, high: number) => Math.max(low, Math.min(v, high))
const inside = (x: number, z: number, r: Rect) => x >= r.x0 && x <= r.x1 && z >= r.z0 && z <= r.z1
const inArch = (x: number) => x >= through.x0 && x <= through.x1
/** Under the roof of the house, doorways included. */
export const insideHouse = (x: number, z: number) => map === 1 && inside(x, z, outer) && !(broken && Math.abs(x - X) > hall)
/** Ankle-deep and more: slow going, and nothing stands there without a lily pad. */
export function inWater(x: number, z: number) {
  if (map !== 3) return false
  if (flood > 0 && drowned(x, z, flood)) return true
  const water = laterMaps[3].water
  for (let i = 0; i < water.length; i++) if (inside(x, z, water[i])) return true
  return false
}
/** Where one gets well again: under the roof, or by the broth. */
export const restful = (x: number, z: number) => map === 1 && inside(x, z, outer) || byTheCart(x, z)
/** The floors lie a little above the ground. */
export const otherGround = (x: number, z: number) => map !== 1 ? flood >= 0 && onMound(x, z) ? moundHigh + 0.02 : 0.035 : inside(x, z, outer) ? 0.055 : inside(x, z, porch) ? 0.125 : 0.035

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
const cornersNow = (): readonly Point[] => otherSolids.flatMap((r) => [r.x0 - padding, r.x1 + padding].flatMap((x) => [r.z0 - padding, r.z1 + padding].map((z) => ({ x, z })))).filter(standable)
let corners = cornersNow(), sees: Int8Array = new Int8Array(corners.length ** 2)
function remap() {
  corners = cornersNow()
  sees = new Int8Array(corners.length ** 2)
}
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
