import type { BlockPattern } from './blockStyle'
import { cityLighthouse } from './walkmap'

// The east face looks back toward the fishing pier. Heights are relative to sea level.
export function buildCoastalLight(
  block: (hex: string, x: number, y: number, z: number, w: number, h: number, d: number, pattern: BlockPattern) => void,
  seaY: number,
) {
  const { x, z } = cityLighthouse
  const stone = '#695e66'
  const cap = '#314151'
  const red = '#df5946'
  const ivory = '#ffebc5'
  // Staggered ledges and detached rocks break up the silhouette at the waterline.
  for (const [dx, dz, width, depth, top] of [
    [0, 0, 7, 9, 2.2], [1, -4, 5.8, 4.2, 1.3], [-1, 5, 6.5, 4.6, 1.65],
    [3.6, 1, 3, 4, 1.1], [3.9, -2.1, 2, 2.6, 0.65], [0, -7.6, 3.2, 2, 0.75],
    [2.4, 6, 3.5, 4, 0.8], [1.2, 9.6, 2.2, 1.7, 0.58],
  ]) {
    block(stone, x + dx, seaY + top / 2 - 0.2, z + dz, width, top + 0.4, depth, 'stone')
    block(top > 1.2 ? '#779052' : '#a68172', x + dx, seaY + top + 0.09, z + dz,
      width - 0.32, 0.2, depth - 0.32, top > 1.2 ? 'grass' : 'stone')
  }

  // Wind-pruned foliage on the sheltered shoulder.
  block('#523f3e', x - 1, seaY + 2.68, z + 5.5, 0.42, 1.72, 0.42, 'log')
  block('#385b4c', x - 1, seaY + 3.34, z + 5.35, 1.65, 0.8, 2.85, 'leaves')
  block('#608349', x - 1, seaY + 3.98, z + 5.8, 1.14, 0.58, 1.78, 'leaves')
  block('#8eaa50', x + 1.65, seaY + 2.57, z - 3, 1.05, 0.45, 1.6, 'leaves')

  let y = seaY + 2.38
  function tier(hex: string, width: number, height: number) {
    block(hex, x, y + height / 2, z, width, height, width, 'plain')
    y += height
  }
  tier(cap, 4.1, 0.48)
  for (let i = 0; i < 5; i++) {
    const width = 3.55 - i * 0.28
    tier(i % 2 ? red : ivory, width, 1.65)
    block(cap, x + width / 2, y - 0.93, z, 0.09, i ? 0.7 : 1.44, i ? 0.42 : 0.83, 'plain')
  }
  tier(cap, 3.45, 0.36)
  tier(red, 3.16, 0.27)
  for (const dx of [-1, 1]) for (const dz of [-1, 1]) {
    block(cap, x + dx, y + 0.79, z + dz, 0.18, 1.58, 0.18, 'plain')
  }
  for (const side of [-1, 1]) {
    block(cap, x + side * 1.46, y + 0.51, z, 0.09, 0.1, 3, 'plain')
    block(cap, x, y + 0.51, z + side * 1.46, 3, 0.1, 0.09, 'plain')
    for (const end of [-1, 1]) {
      block(cap, x + side * 1.46, y + 0.25, z + end * 1.46, 0.1, 0.52, 0.1, 'plain')
    }
  }
  const beacon = { x, y: y + 0.79, z, width: 1.94, height: 1.58 }
  y += 1.58
  tier(cap, 3.1, 0.25)
  tier(red, 2.55, 0.48)
  tier(red, 1.6, 0.44)
  tier(cap, 0.32, 1.05)
  return beacon
}
