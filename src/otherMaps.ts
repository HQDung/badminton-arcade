// The later maps beyond the gate: the flooded park, the cemetery island and the dry safari.
// Only numbers, counted like otherSide.ts's: metres from the middle of the gate. No DOM or Babylon.
import { gateBlocks } from './gateLayout.ts'
import type { Point, Rect } from './walkmap'

const X = 400
const span = (x0: number, x1: number, z0: number, z1: number): Rect => ({ x0: X + x0, x1: X + x1, z0, z1 })
const around = (dx: number, z: number, hx: number, hz = hx): Rect => span(dx - hx, dx + hx, z - hz, z + hz)
const at = ([dx, z]: readonly [number, number]): Point => ({ x: X + dx, z })
/** Every way ends the same: before the arch and into it. */
const home = [[0, -7], [0, -2.6], [0, -0.2]] as const
const way = (points: readonly (readonly [number, number])[]) => [...points, ...home].map(at)
const gate = () => gateBlocks({ x: X, z: 0 }, -1)

export type Land = 'tree' | 'rock' | 'grave' | 'post' | 'mill' | 'hut' | 'boat' | 'cactus' | 'palm' | 'bamboo' | 'culm' | 'giant'
/** Something that stands in the way. */
export type Thing = Point & { kind: Land; half: number }
const stand = (kind: Land, half: number, spots: readonly (readonly [number, number])[]): Thing[] => spots.map(([dx, z]) => ({ kind, half, x: X + dx, z }))
export type LaterLayout = {
  solids: readonly Rect[]; ways: readonly (readonly Point[])[]; areas: readonly { id: 'left' | 'right' | 'hall'; lamp: Point; land: readonly Rect[] }[]
  stand: Rect; bed: Point; things: readonly Thing[]
  /** Water one wades through, stone lanterns that may be lit, and where zombie nests lie. */
  water: readonly Rect[]; stones: readonly Point[]; nests: readonly Point[]
  /** Tall bamboo that can be brought down, each with the way it stands at and the direction it falls in, right across that way. */
  culms: readonly Culm[]
  /** The turn of each way that a great tree reaches over, for zombies to climb down there; none where there are no such trees. */
  perches: readonly number[]
}
export type Culm = Point & { way: number; dx: number; dz: number }
/** Metres from a tall bamboo to the middle of its way, and how far it reaches as it lies. */
const culmOff = 3.1
export const culmLong = 6.8
/** Beside the leg that leads to turn `leg` of a way, `t` along it; `side` 1 or -1. */
function culmAt(way: readonly Point[], w: number, leg: number, t: number, side: number): Culm {
  const a = way[leg - 1], b = way[leg], long = Math.hypot(b.x - a.x, b.z - a.z), dx = (b.z - a.z) / long * side, dz = -(b.x - a.x) / long * side
  return { way: w, x: a.x + (b.x - a.x) * t - dx * culmOff, z: a.z + (b.z - a.z) * t - dz * culmOff, dx, dz }
}
/** Where a way comes from: straight on backwards from its far end to the edge of the ground, so that it never stops at nothing. */
export function lead([a, b]: readonly Point[]): Point {
  const dx = a.x - b.x, dz = a.z - b.z, to = (from: number, by: number, low: number, high: number) => by > 0 ? (high - from) / by : by < 0 ? (low - from) / by : Infinity
  const far = Math.min(to(a.x, dx, X - 38, X + 38), to(a.z, dz, -78, 1.8))
  return { x: a.x + dx * far, z: a.z + dz * far }
}

function layout(parts: { ways: (readonly (readonly [number, number])[])[]; lamps: (readonly ['left' | 'right' | 'hall', readonly [number, number], readonly [number, number, number, number]])[]; things: Thing[]; water?: Rect[]; stones?: (readonly [number, number])[]; nests?: (readonly [number, number])[]; culms?: (readonly [way: number, leg: number, t: number, side: number])[]; perches?: readonly number[] }): LaterLayout {
  const stones = (parts.stones ?? []).map(at), ways = parts.ways.map(way), culms = (parts.culms ?? []).map(([w, leg, t, side]) => culmAt(ways[w], w, leg, t, side)), perches = parts.perches ?? []
  // Each great tree stands beside its way, on the outer side, with a branch over it.
  const things = [...parts.things, ...culms.map(({ x, z }): Thing => ({ kind: 'culm', half: 0.45, x, z })), ...perches.map((leg, w): Thing => ({ kind: 'giant', half: 0.9, x: ways[w][leg].x + (ways[w][leg].x < X - 6 ? -3 : 3), z: ways[w][leg].z }))]
  return {
    ways,
    areas: parts.lamps.map(([id, lamp, [x0, x1, z0, z1]]) => ({ id, lamp: at(lamp), land: [span(x0, x1, z0, z1)] })),
    solids: [...gate(), ...stones.map(({ x, z }) => around(x - X, z, 0.35)), ...things.map(({ x, z, half }) => around(x - X, z, half))],
    stand: span(-34, 34, -61.5, -1.6), bed: at([9, -5]), things, water: parts.water ?? [], stones, nests: (parts.nests ?? []).map(at), culms, perches,
  }
}
const both = (spots: readonly (readonly [number, number])[]) => spots.flatMap(([dx, z]) => [[-dx, z], [dx, z]] as const)

/** The flooded park: a lake in the middle, one way straight through it and two dry ones round. */
const park = layout({
  ways: [
    [[-26, -75], [-26, -60], [-27, -40], [-24, -21], [-11, -11], [0, -9]],
    [[6, -75], [6, -60], [5, -50], [4, -38], [3, -24], [0, -12]],
    [[28, -75], [30, -58], [31, -40], [26, -21], [12, -11], [0, -9]],
  ],
  lamps: [['left', [-25.4, -29.6], [-38, -18, -78, -24]], ['right', [28.3, -29.7], [18, 38, -78, -24]], ['hall', [-14.2, -13], [-38, 38, -24, -6]]],
  things: [
    ...stand('tree', 0.45, both([[34, -68], [34, -56], [34, -44], [34, -32], [34, -20], [34, -8], [20, -62], [20, -14], [13, -66], [22, -4]])),
    ...stand('rock', 0.7, both([[20, -52], [20, -24], [16, -18]])),
  ],
  water: [span(-18, 18, -52, -24)],
})

/** The cemetery island: graves all round, a red arch, and zombies from three sides in the dark. */
const grave = layout({
  ways: [
    [[-33, -30], [-26, -30], [-18, -28], [-10, -20], [0, -12]],
    [[0, -75], [0, -60], [0, -46], [0, -32], [0, -18]],
    [[33, -30], [26, -30], [18, -28], [10, -20], [0, -12]],
  ],
  lamps: [['left', [-13.5, -23.5], [-38, -6, -50, -6]], ['right', [13.5, -23.5], [6, 38, -50, -6]], ['hall', [0, -31], [-6, 6, -78, -6]]],
  things: [
    ...stand('grave', 0.6, both([[6, -56], [12, -56], [18, -56], [24, -56], [6, -50], [12, -50], [18, -50], [30, -50], [12, -40], [18, -40], [24, -40], [30, -40], [20, -14], [26, -14], [20, -8], [26, -8]])),
    ...stand('post', 0.3, both([[3.4, -36]])),
    ...stand('tree', 0.45, both([[34, -62], [34, -18], [31, -4], [16, -66], [28, -46]])),
  ],
  stones: [[-22, -34], [22, -34], [-5, -44], [6, -57], [-8, -16], [9, -14]],
})

/** The dry safari: open ground, a few thorn trees and rocks, and a nest at the head of each way. */
const savanna = layout({
  ways: [
    [[-30, -68], [-21, -52], [-26, -32], [-14, -16], [0, -9]],
    [[30, -68], [19, -50], [26, -30], [12, -16], [0, -9]],
    [[0, -72], [6, -54], [-6, -36], [2, -20], [0, -12]],
  ],
  lamps: [['left', [-19.3, -23], [-38, -8, -78, -6]], ['right', [19, -23], [8, 38, -78, -6]], ['hall', [-4.6, -38.1], [-8, 8, -78, -6]]],
  things: [
    ...stand('tree', 0.4, [[-33, -44], [-12, -58], [34, -40], [13, -64], [-31, -14], [30, -10], [11, -30], [-14, -40]]),
    ...stand('rock', 0.8, [[-9, -24], [15, -42], [-20, -8], [22, -58], [-34, -62], [35, -22]]),
  ],
  nests: [[-30, -62], [30, -62], [0, -64]],
})

/** The meadow of windmills: open flower fields, and a wind that turns. */
const meadow = layout({
  ways: [
    [[-28, -75], [-28, -58], [-20, -42], [-22, -24], [-12, -12], [0, -9]],
    [[2, -75], [2, -58], [-4, -44], [4, -30], [0, -18]],
    [[30, -75], [28, -56], [20, -42], [24, -24], [12, -12], [0, -9]],
  ],
  lamps: [['left', [-21.2, -33], [-38, -10, -78, -6]], ['right', [22.2, -33], [10, 38, -78, -6]], ['hall', [0, -37], [-10, 10, -78, -6]]],
  things: [
    ...stand('mill', 1.2, both([[12, -58], [34, -34], [11, -26]])),
    ...stand('tree', 0.45, both([[34, -66], [34, -10], [20, -66], [9, -48]])),
  ],
})

/** The old school yard: class rooms along the sides and the flag in the middle. */
const school = layout({
  ways: [
    [[-24, -75], [-24, -56], [-24, -34], [-18, -18], [-8, -11], [0, -9]],
    [[0, -75], [0, -60], [-6, -46], [-6, -30], [0, -18]],
    [[24, -75], [24, -56], [24, -34], [18, -18], [8, -11], [0, -9]],
  ],
  lamps: [['left', [-24, -38], [-38, -12, -78, -6]], ['right', [24, -38], [12, 38, -78, -6]], ['hall', [-6, -36], [-12, 12, -78, -6]]],
  things: [
    ...stand('hut', 2.6, both([[12, -56], [33, -44], [33, -24]])),
    ...stand('post', 0.3, [[4, -40]]),
    ...stand('tree', 0.45, both([[30, -66], [14, -40], [12, -26], [30, -8]])),
  ],
})

/** The floating market: boats on the water between three plank ways. */
const market = layout({
  ways: [
    [[-27, -75], [-27, -56], [-23, -38], [-24, -22], [-12, -11], [0, -9]],
    [[0, -75], [0, -58], [0, -40], [0, -24], [0, -18]],
    [[27, -75], [27, -56], [23, -38], [24, -22], [12, -11], [0, -9]],
  ],
  lamps: [['left', [-23.3, -34], [-38, -12, -78, -6]], ['right', [23.3, -34], [12, 38, -78, -6]], ['hall', [0, -32], [-12, 12, -78, -6]]],
  things: [
    ...stand('boat', 1.4, both([[12, -64], [14, -48], [10, -32], [34, -46], [34, -28], [14, -20]])),
  ],
  water: [span(-20, -4, -68, -16), span(4, 20, -68, -16)],
})

/** The desert: an oasis in the middle, palms round it, cacti and rocks in the open sand. */
const desert = layout({
  ways: [
    [[-29, -75], [-29, -58], [-24, -42], [-25, -24], [-12, -12], [0, -9]],
    [[-2, -75], [-2, -60], [-12, -48], [-10, -30], [0, -18]],
    [[29, -75], [28, -56], [22, -40], [24, -24], [12, -12], [0, -9]],
  ],
  lamps: [['left', [-24.6, -33], [-38, -15, -78, -6]], ['right', [23, -32], [8, 38, -78, -6]], ['hall', [-10.6, -37], [-15, 8, -78, -6]]],
  things: [
    ...stand('palm', 0.4, [[2, -54], [15, -53], [16, -39], [3, -37], [34, -66], [-34, -14]]),
    ...stand('cactus', 0.6, both([[34, -50], [34, -30], [18, -20], [19, -64], [32, -8]])),
    ...stand('rock', 0.9, [[-18, -56], [-35, -40], [33, -40], [-16, -22], [14, -64]]),
  ],
  water: [span(4, 14, -51, -41)],
})

/** The bamboo forest: three trails through the groves, and tall bamboo beside each that comes down across it. */
const bamboo = layout({
  ways: [
    [[-30, -75], [-29, -58], [-20, -46], [-27, -30], [-16, -16], [-7, -10], [0, -9]],
    [[3, -75], [3, -60], [-5, -46], [5, -31], [0, -18]],
    [[30, -75], [28, -60], [19, -47], [26, -31], [15, -16], [7, -10], [0, -9]],
  ],
  lamps: [['left', [-24, -36.9], [-38, -12, -78, -6]], ['right', [23, -37.9], [11.5, 38, -78, -6]], ['hall', [1.1, -36.9], [-12, 11.5, -78, -6]]],
  culms: [[0, 1, 0.7, 1], [0, 2, 0.65, -1], [0, 4, 0.45, 1], [1, 1, 0.5, 1], [1, 2, 0.55, -1], [1, 4, 0.4, 1], [2, 1, 0.65, -1], [2, 2, 0.65, 1], [2, 4, 0.45, -1]],
  things: [
    ...stand('bamboo', 0.6, [[-35, -66], [-35, -46], [-35, -24], [-22, -66], [-13, -62], [-12, -36], [-12, -28], [-34, -10], [-22, -7], [-10, -54], [12, -58], [12, -38], [12, -28], [20, -66], [35, -68], [35, -48], [35, -22], [33, -9], [22, -7], [10, -68], [-7, -70], [-18, -63], [14, -33], [29, -34], [-16, -49], [10, -63], [-6, -57], [-6, -38], [-2, -63], [33, -15], [20, -58], [-8, -49], [31, -27], [34, -56], [-30, -23], [37, -29], [4, -50], [36, -62]]),
    ...stand('rock', 0.8, [[-17, -32], [31, -40], [-32, -36], [12, -49]]),
  ],
})

/** The old jungle: trails from both sides and through the middle, each under a great tree that zombies climb down. */
const jungle = layout({
  ways: [
    [[-34, -62], [-28, -55], [-22, -44], [-28, -28], [-15, -15], [0, -9]],
    [[-4, -75], [-4, -62], [4, -49], [-3, -33], [0, -18]],
    [[34, -60], [27, -54], [21, -43], [27, -27], [14, -15], [0, -9]],
  ],
  lamps: [['left', [-26.5, -32], [-38, -12, -78, -6]], ['right', [25.5, -31], [12, 38, -78, -6]], ['hall', [-2.1, -35], [-12, 12, -78, -6]]],
  perches: [2, 2, 2],
  things: [
    ...stand('giant', 0.9, [[-14, -68], [15, -68], [-14, -24], [13, -23], [-35, -44], [35, -42], [-34, -10], [33, -10]]),
    ...stand('tree', 0.45, [[-12, -56], [13, -57], [-13, -40], [12, -37], [-20, -6], [21, -6], [-24, -70], [26, -70]]),
    ...stand('rock', 0.8, [[-17, -34], [16, -33], [-34, -26], [34, -27], [10, -64]]),
  ],
})
/** Three lanterns one can carry about, where they stand as a level in the dark begins. */
export const lanternSpots: readonly Point[] = ([[-5.5, -12.5], [5.5, -12.5], [0, -21]] as const).map(at)

/** Where the lesson is played: open grass with nothing on it but one straight way, one place to hold and the gate. */
const practice = layout({
  ways: [[[0, -75], [0, -60], [0, -46], [0, -32], [0, -26], [0, -20]]],
  lamps: [['hall', [0, -10.5], [-38, 38, -78, -6]]],
  things: [],
})

export const laterMaps = { 0: practice, 3: park, 4: grave, 5: savanna, 6: meadow, 7: school, 8: market, 9: desert, 10: bamboo, 11: jungle } as const
