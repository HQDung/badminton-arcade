// The last level of the first map: the garden wall is down on every side, both wings of the house have
// fallen in and the lanes are gone, so that nothing is left that looks like a way. Only the hall still
// stands, and what the left wing was furnished with. Numbers only, in metres from the middle of the gate.

/** `chunk` is a piece of house wall left standing, `stub` one of the garden wall, `heap` stones and beams, `trunk` a fallen
 *  tree, `roof` the roof of the right wing, down on its own floor. Long along x, or along z when `turned`. */
export type Ruin = { kind: 'chunk' | 'stub' | 'heap' | 'trunk' | 'roof'; dx: number; z: number; long: number; half: number; turned?: boolean }
const line = (kind: 'chunk' | 'stub' | 'trunk', half: number, spots: readonly (readonly [dx: number, z: number, long: number, turned?: boolean])[]): Ruin[] => spots.map(([dx, z, long, turned]) => ({ kind, half, dx, z, long, turned }))
export const ruins: readonly Ruin[] = [
  { kind: 'roof', dx: 10.7, z: -21.6, long: 8.6, half: 5.6 },
  ...line('chunk', 0.2, [[-14.9, -28, 3.4, true], [-15, -19.2, 2.6, true], [-11.4, -30, 2.4], [-7.1, -14, 2.6], [-13.4, -14, 1.8], [6.6, -11.9, 2.6], [13.2, -30.1, 2.8], [7, -30, 1.6]]),
  ...line('stub', 0.24, [
    [-10.6, 0.1, 3.4], [-19.5, 0.1, 5], [-28.4, 0.1, 2.4], [11.8, 0.1, 4.4], [22.6, 0.1, 3], [29, 0.1, 1.9],
    [-30, -9.5, 5, true], [-30, -26, 3, true], [-30, -37.5, 6.2, true], [-30, -55, 3.7, true], [30, -5.5, 3.1, true], [30, -19, 5.6, true], [30, -33.4, 2.5, true], [30, -49, 5, true], [30, -60, 2.4, true],
    [-25.4, -62, 5, false], [-14.4, -62, 2.5], [-1.4, -62, 3.1], [6.6, -62, 1.9], [17.6, -62, 4.4], [27, -62, 2.5],
  ]),
  ...line('trunk', 0.45, [[-21, -34.5, 5, true], [18.6, -45, 5], [6.4, -44.2, 5, true], [-9.6, -51.6, 5], [24.6, -17.4, 5, true], [-19.4, -9, 5]]),
  // The first two lie before the house, so that whoever stands at the gate sees at once what became of it.
  ...([[-6.6, -10.6], [8.6, -9.4], [-18.2, -21.6], [-9.2, -34.6], [17.4, -13.2], [12.6, -36.4], [-3.4, -47.6], [-25.6, -45.4], [24.4, -56], [-13.6, -58], [13.8, -53.8], [25.4, -36.6], [-26.2, -18.4], [18.4, -5.8]] as const).map(([dx, z]): Ruin => ({ kind: 'heap', dx, z, long: 1.9, half: 0.85 })),
]
/** What still burns, beside the heaps. */
export const fires: readonly (readonly [dx: number, z: number])[] = [[-4.8, -11.4], [6.9, -10.4], [-16.4, -21], [15.7, -14.4], [-24.4, -46.6], [23.2, -54.6], [11.2, -37.8], [-5.2, -48.6]]
/** Round the gate, how far out friends stand well: whoever comes, from wherever, has to cross these. */
export const arcs = [6.5, 12.5] as const
