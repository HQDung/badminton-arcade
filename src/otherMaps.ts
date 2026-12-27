// The later maps beyond the gate: the flooded park, the cemetery island and the dry safari.
// Only numbers, counted like otherSide.ts's: metres from the middle of the gate. No DOM or Babylon.
import { gateBlocks } from './gateLayout'
import type { Point, Rect } from './walkmap'

const X = 400
const span = (x0: number, x1: number, z0: number, z1: number): Rect => ({ x0: X + x0, x1: X + x1, z0, z1 })
const around = (dx: number, z: number, hx: number, hz = hx): Rect => span(dx - hx, dx + hx, z - hz, z + hz)
const at = ([dx, z]: readonly [number, number]): Point => ({ x: X + dx, z })
/** Every way ends the same: before the arch and into it. */
const home = [[0, -7], [0, -2.6], [0, -0.2]] as const
const way = (points: readonly (readonly [number, number])[]) => [...points, ...home].map(at)
const gate = () => gateBlocks({ x: X, z: 0 }, -1)

export type Land = 'tree' | 'rock' | 'grave' | 'post'
/** Something that stands in the way. */
export type Thing = Point & { kind: Land; half: number }
const stand = (kind: Land, half: number, spots: readonly (readonly [number, number])[]): Thing[] => spots.map(([dx, z]) => ({ kind, half, x: X + dx, z }))
export type LaterLayout = {
  solids: readonly Rect[]; ways: readonly (readonly Point[])[]; areas: readonly { id: 'left' | 'right' | 'hall'; lamp: Point; land: readonly Rect[] }[]
  stand: Rect; bed: Point; things: readonly Thing[]
  /** Water one wades through, stone lanterns that may be lit, and where zombie nests lie. */
  water: readonly Rect[]; stones: readonly Point[]; nests: readonly Point[]
}
/** Where a way comes from: straight on backwards from its far end to the edge of the ground, so that it never stops at nothing. */
export function lead([a, b]: readonly Point[]): Point {
  const dx = a.x - b.x, dz = a.z - b.z, to = (from: number, by: number, low: number, high: number) => by > 0 ? (high - from) / by : by < 0 ? (low - from) / by : Infinity
  const far = Math.min(to(a.x, dx, X - 38, X + 38), to(a.z, dz, -78, 1.8))
  return { x: a.x + dx * far, z: a.z + dz * far }
}

function layout(parts: { ways: (readonly (readonly [number, number])[])[]; lamps: (readonly ['left' | 'right' | 'hall', readonly [number, number], readonly [number, number, number, number]])[]; things: Thing[]; water?: Rect[]; stones?: (readonly [number, number])[]; nests?: (readonly [number, number])[] }): LaterLayout {
  const stones = (parts.stones ?? []).map(at)
  return {
    ways: parts.ways.map(way),
    areas: parts.lamps.map(([id, lamp, [x0, x1, z0, z1]]) => ({ id, lamp: at(lamp), land: [span(x0, x1, z0, z1)] })),
    solids: [...gate(), ...stones.map(({ x, z }) => around(x - X, z, 0.35)), ...parts.things.map(({ x, z, half }) => around(x - X, z, half))],
    stand: span(-34, 34, -61.5, -1.6), bed: at([9, -5]), things: parts.things, water: parts.water ?? [], stones, nests: (parts.nests ?? []).map(at),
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

export const laterMaps = { 3: park, 4: grave, 5: savanna } as const
