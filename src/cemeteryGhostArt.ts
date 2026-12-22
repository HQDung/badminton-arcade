// A front view of each ghost as SVG markup, drawn from the same blocks as the
// 3D model. Every string is written here from cemeteryGhostParts.
import { ghostModels } from './cemeteryGhostParts'
import type { GhostId } from './cemeteryGhosts'
import { spiritModels } from './cemeterySpiritParts'
import type { SpiritId } from './cemeterySpirits'

// Parts that only show once a trick is under way.
const hidden = new Set(['disguise', 'tongue', 'mouth', 'mouthtop'])

// The lantern stands taller than the rest.
export const ghostViewBox = (id: GhostId) => id === 'den' ? '-1 -2.85 2 2.9' : '-0.9 -1.85 1.8 1.9'

export function ghostArt(id: GhostId): string {
  const { colors, parts } = ghostModels[id]
  return parts
    .filter(([group]) => !hidden.has(group))
    .sort((a, b) => a[4] + a[7] / 2 - (b[4] + b[7] / 2))
    .map(([, color, x, y, , w, h, , soft]) => (
      `<rect x="${(x - w / 2).toFixed(3)}" y="${(-y - h / 2).toFixed(3)}" width="${w}" height="${h}" rx="${soft}" fill="${colors[color]}"/>`
    ))
    .join('')
}

// Seen from the front, but for the lantern walk: only from the side is it a file.
const spiritParts = (id: SpiritId) => spiritModels[id].parts.map((p) => {
  const [, color, x, y, z, w, h, d, soft] = p
  return id === 'ruoc' ? { color, x: z, y, near: -x + w / 2, w: d, h, soft } : { color, x, y, near: z + d / 2, w, h, soft }
})

// Framed to each spirit's own size, so the short and the tall both fill a cell.
export const spiritViewBox = (id: SpiritId) => {
  const parts = spiritParts(id)
  const half = Math.max(...parts.map((p) => Math.abs(p.x) + p.w / 2))
  const high = Math.max(...parts.map((p) => p.y + p.h / 2))
  return `${(-half - 0.05).toFixed(2)} ${(-high - 0.05).toFixed(2)} ${(half * 2 + 0.1).toFixed(2)} ${(high + 0.1).toFixed(2)}`
}

export function spiritArt(id: SpiritId): string {
  const { colors } = spiritModels[id]
  return spiritParts(id)
    .sort((a, b) => a.near - b.near)
    .map(({ color, x, y, w, h, soft }) => (
      `<rect x="${(x - w / 2).toFixed(3)}" y="${(-y - h / 2).toFixed(3)}" width="${w}" height="${h}" rx="${soft}" fill="${colors[color]}"/>`
    ))
    .join('')
}
