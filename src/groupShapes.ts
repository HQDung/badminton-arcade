// Reads a Forma model made of several groups, whose materials are named
// "<group> <colour>" and which stand apart along x.
import type { AssetContainer } from '@babylonjs/core/assetContainer'
import type { PBRMaterial } from '@babylonjs/core/Materials/PBR/pbrMaterial'
import { Vector3 } from '@babylonjs/core/Maths/math.vector'
import type { Shape } from './safariParts'

// The model's surfaces by group, each moved back to its own origin. Colours go into
// the corners, so a whole herd is drawn with one material.
export function groupShapes(asset: AssetContainer, groups: readonly string[], recolor: (hex: string) => string = (hex) => hex, spread = 12): Shape[] {
  const shapes = groups.map((): Shape => ({ positions: [], normals: [], colors: [], indices: [] }))
  const point = new Vector3()
  for (const mesh of asset.meshes) {
    const positions = mesh.getVerticesData('position')
    const normals = mesh.getVerticesData('normal')
    const indices = mesh.getIndices()
    if (!positions || !normals || !indices || !mesh.material) continue
    const [group, hex] = mesh.material.name.split(' ')
    const place = groups.indexOf(group)
    if (place < 0) throw new Error(`Unknown part ${mesh.material.name}`)
    const shape = shapes[place]
    const world = mesh.computeWorldMatrix(true)
    const { r, g, b } = (mesh.material as PBRMaterial).albedoColor
    const other = recolor(hex)
    const tint = other === hex ? [r, g, b] : [1, 3, 5].map((i) => parseInt(other.slice(i, i + 2), 16) / 255)
    // Every surface lists all corners of the model; only its own are taken along.
    const kept = new Map<number, number>()
    const corner = (from: number) => {
      const known = kept.get(from)
      if (known !== undefined) return known
      const made = shape.positions.length / 3
      kept.set(from, made)
      const i = from * 3
      Vector3.TransformCoordinatesFromFloatsToRef(positions[i], positions[i + 1], positions[i + 2], world, point)
      shape.positions.push(point.x - place * spread, point.y, point.z)
      Vector3.TransformNormalFromFloatsToRef(normals[i], normals[i + 1], normals[i + 2], world, point)
      shape.normals.push(point.x, point.y, point.z)
      shape.colors.push(tint[0], tint[1], tint[2], 1)
      return made
    }
    // glTF winds its faces the other way round from the blocks.
    for (let i = 0; i < indices.length; i += 3) shape.indices.push(corner(indices[i]), corner(indices[i + 2]), corner(indices[i + 1]))
  }
  return shapes
}
