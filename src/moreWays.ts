// What a map beyond the gate has more of when more people hold it than it has ways: one way and one place to hold for
// each further person, in their order. Alone, and with up to three people, none of it is there.
// Only numbers, counted like otherSide.ts's: metres from the middle of the gate. No DOM or Babylon.
import type { Area, MapId } from './otherSide'
import type { Point } from './walkmap'

const X = 400
type Spot = readonly [dx: number, z: number]
/** `ruin` is where the place stands when the map lies in ruins, and `nest` where they rise from in the dry safari. */
export type More = { way: readonly Point[]; area: Area; ruin?: Area; nest?: Point }
const at = ([dx, z]: Spot): Point => ({ x: X + dx, z })
/** The land of a place reaches `out` metres to each side of it, and further towards where they come from. */
const place = ([dx, z]: Spot, out = 5, up = 14, down = 10): Area => ({ id: 'far', lamp: at([dx, z]), land: [{ x0: X + dx - out, x1: X + dx + out, z0: z - up, z1: Math.min(-1, z + down) }] })
const more = (way: readonly Spot[], spot: Spot, rest: Partial<More> = {}): readonly More[] => [{ way: [...way, [0, -2.6], [0, -0.2]].map((p) => at(p as Spot)), area: place(spot), ...rest }]

export const moreWays: Readonly<Record<MapId, readonly More[]>> = {
  0: [],
  // In by the right gap of the garden wall, and round the house on that side.
  1: more([[10, -75], [10, -58], [10, -46], [16.8, -43.4], [16.8, -33], [17.3, -30], [17.3, -10], [13, -6.3], [2, -6]], [17.3, -25], { area: { ...place([17.3, -25]), land: [{ x0: X + 15, x1: X + 30, z0: -62, z1: -8 }] }, ruin: place([-20, -14], 6, 14, 8) }),
  // An alley from the other side, between two rows of shops.
  2: more([[36, -22.5], [26, -22.5], [17, -22.5], [8, -22.5], [0, -14], [0, -7]], [18.5, -22.5], { area: place([18.5, -22.5], 7, 4, 4) }),
  // Between the lake and the dry way. The place stands where the water of the burst dam never comes.
  3: more([[21, -75], [23, -62], [23, -46], [21, -38], [21, -30], [16, -22], [8, -15], [0, -9]], [13.1, -19.5], { area: place([13.1, -19.5], 6, 6, 6) }),
  4: more([[-9, -75], [-9, -62], [-9, -38], [-8, -30], [-5, -22], [-5, -15], [0, -9]], [-9, -41], { area: place([-9, -41], 3, 16, 9) }),
  5: more([[16, -75], [16, -62], [13, -54], [11, -46], [8, -38], [8, -15], [0, -9]], [8, -32], { nest: at([15, -58]) }),
  6: more([[-16, -75], [-16, -54], [-12, -46], [-12, -38], [-8, -30], [-5, -15], [0, -9]], [-10, -34]),
  7: more([[7, -75], [7, -46], [7, -22], [5, -15], [0, -9]], [7, -34]),
  8: more([[-34, -75], [-34, -54], [-30, -46], [-32, -38], [-30, -30], [-31, -22], [-28, -15], [-12, -6], [0, -6]], [-30.4, -27]),
  9: more([[-22, -75], [-22, -62], [-18, -46], [-18, -30], [-12, -22], [-7, -15], [0, -9]], [-18, -43], { area: place([-18, -43], 4) }),
  10: more([[-10, -75], [-10, -62], [-13, -54], [-13, -46], [-9, -38], [-9, -22], [-6, -15], [0, -9]], [-9, -32]),
  11: more([[7, -75], [7, -62], [11, -54], [11, -46], [8, -38], [8, -22], [5, -15], [0, -9]], [8, -33]),
}
