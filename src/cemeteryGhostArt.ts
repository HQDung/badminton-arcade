// A front view of each ghost as SVG markup, drawn from the same blocks as the
// 3D model. Every string is written here from cemeteryGhostParts.
import { ghostModels } from './cemeteryGhostParts'
import type { GhostId } from './cemeteryGhosts'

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
