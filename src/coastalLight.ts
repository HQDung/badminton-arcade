import type { BlockPattern } from './blockStyle'
import { boulder, move } from './itemShapes'
import type { Piece } from './peopleShapes'
import { lighthouseLamp, lighthouseTower, roundTree, tuft } from './sceneryShapes'
import { cityLighthouse } from './walkmap'

// The east face looks back toward the city. Heights are relative to sea level.
export function buildCoastalLight(
  block: (hex: string, x: number, y: number, z: number, w: number, h: number, d: number, pattern: BlockPattern) => void,
  put: (pieces: readonly Piece[], x: number, y: number, z: number) => void,
  seaY: number,
) {
  const { x, z } = cityLighthouse
  const stone = '#695e66'
  // Staggered ledges and detached rocks break up the silhouette at the waterline.
  for (const [dx, dz, width, depth, top] of [
    [0, 0, 7, 9, 2.2], [1, -4, 5.8, 4.2, 1.3], [-1, 5, 6.5, 4.6, 1.65],
    [3.6, 1, 3, 4, 1.1], [3.9, -2.1, 2, 2.6, 0.65], [0, -7.6, 3.2, 2, 0.75],
    [2.4, 6, 3.5, 4, 0.8], [1.2, 9.6, 2.2, 1.7, 0.58],
  ]) {
    put(boulder(width * 1.06, top * 2 + 0.4, depth * 1.06, stone, dx + dz + 9), x + dx, seaY - top - 0.2, z + dz)
    block(top > 1.2 ? '#779052' : '#a68172', x + dx, seaY + top + 0.09, z + dz,
      width - 0.32, 0.2, depth - 0.32, top > 1.2 ? 'grass' : 'stone')
  }

  // Wind-pruned foliage on the sheltered shoulder.
  put(roundTree(), x - 1, seaY + 2.1, z + 5.5)
  put(move(tuft(), 0, 0, 0, 0, 5), x + 1.65, seaY + 2.3, z - 3)

  const foot = seaY + 2.38
  put(lighthouseTower(), x, foot, z)
  const { y, radius, height } = lighthouseLamp
  return { x, y: foot + y, z, width: radius * 2, height }
}
