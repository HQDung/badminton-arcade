import { VertexBuffer } from '@babylonjs/core/Buffers/buffer'
import type { Mesh } from '@babylonjs/core/Meshes/mesh'
import { color } from './geometry'

const whiteCloudPalette = [color('#dce5e9'), color('#fff3eb'), color('#fffaf5')]

export function shadeCloud(mesh: Mesh, bottom: number, middle: number, top: number) {
  const positions = mesh.getVerticesData(VertexBuffer.PositionKind)!
  const colors = new Float32Array(mesh.getTotalVertices() * 4)
  // Sample every lobe at the same world height so overlaps share a color.
  for (let i = 0, j = 0; i < positions.length; i += 3, j += 4) {
    const y = mesh.position.y + positions[i + 1]
    const lower = y < middle
    const t = Math.max(0, Math.min(1, lower ? (y - bottom) / (middle - bottom) : (y - middle) / (top - middle)))
    const blend = t * t * (3 - 2 * t)
    const from = whiteCloudPalette[lower ? 0 : 1]
    const to = whiteCloudPalette[lower ? 1 : 2]
    colors[j] = from.r + (to.r - from.r) * blend
    colors[j + 1] = from.g + (to.g - from.g) * blend
    colors[j + 2] = from.b + (to.b - from.b) * blend
    colors[j + 3] = 1
  }
  mesh.setVerticesData(VertexBuffer.ColorKind, colors)
  return mesh
}
