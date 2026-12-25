// Pure heuristic mapping the flat voxel palette onto Minecraft-style block texture patterns.
export const blockPatterns = ['plain', 'stone', 'planks', 'log', 'leaves', 'grass', 'sand', 'brick'] as const
export type BlockPattern = (typeof blockPatterns)[number]

export function patternIndex(p: BlockPattern): number {
  return blockPatterns.indexOf(p)
}

function hslOf(hex: string) {
  const n = parseInt(hex.replace('#', ''), 16)
  const r = ((n >> 16) & 255) / 255
  const g = ((n >> 8) & 255) / 255
  const b = (n & 255) / 255
  const max = Math.max(r, g, b)
  const min = Math.min(r, g, b)
  const l = (max + min) / 2
  const d = max - min
  const s = d === 0 ? 0 : d / (1 - Math.abs(2 * l - 1))
  let h = 0
  if (d !== 0) {
    if (max === r) h = 60 * (((g - b) / d) % 6)
    else if (max === g) h = 60 * ((b - r) / d + 2)
    else h = 60 * ((r - g) / d + 4)
  }
  if (h < 0) h += 360
  return { h, s, l }
}

export function blockPattern(hex: string): BlockPattern {
  const { h, s, l } = hslOf(hex)
  // Foliage greens first: teal-dark greens still read as leaves on trees and hedges.
  if (h >= 70 && h <= 170 && s > 0.2) return 'leaves'
  // Warm dark browns: timber, posts, counters, hull planks.
  if (h >= 10 && h < 45 && l < 0.5) return 'planks'
  // Pale warm sand/foam-adjacent tones.
  if (h >= 25 && h < 60 && l > 0.6 && s > 0.25) return 'sand'
  // Near-neutral grays and cool dark masonry (slate walls, stone rails, blue-gray trim).
  if (s < 0.18) return 'stone'
  if (l < 0.35 && s < 0.5) return 'stone'
  // Saturated paint: awnings, signs, rackets, chalkboards stay flat.
  return 'plain'
}

/** Whether a green block is a bush or a tree crown, rather than a painted wall, a board or a lawn. */
export function isLeafClump(hex: string, width: number, height: number, depth: number) {
  const { h, s, l } = hslOf(hex)
  const least = Math.min(width, height, depth), most = Math.max(width, height, depth)
  return h >= 70 && h <= 150 && s > 0.2 && l < 0.52 && least >= 0.16 && most <= least * 6 && most <= 4
}
