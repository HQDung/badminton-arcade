// Blocks for the sets: everything that moves as one is merged by colour, so a
// whole prop costs a draw call or two.
import type { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial'
import { Mesh } from '@babylonjs/core/Meshes/mesh'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import type { Scene } from '@babylonjs/core/scene'
import { makeGeometry } from '../../../geometry'

// Place, size, and a lean around z where a block is not level.
export type Block = readonly [hex: string, x: number, y: number, z: number, w: number, h: number, d: number, lean?: number]

export function makeBlocks(scene: Scene) {
  const geometry = makeGeometry(scene)
  const paints = new Map<string, StandardMaterial>()
  function paint(hex: string) {
    let material = paints.get(hex)
    if (!material) paints.set(hex, material = geometry.paint(`set ${hex}`, hex, 0.12))
    return material
  }
  function prop(name: string, parent: TransformNode | null, blocks: readonly Block[]): TransformNode {
    const node = new TransformNode(name, scene)
    const byColour = new Map<string, Mesh[]>()
    for (const [hex, x, y, z, w, h, d, lean = 0] of blocks) {
      const mesh = geometry.box(name, x, y, z, w, h, d, paint(hex))
      mesh.rotation.z = lean
      byColour.set(hex, [...byColour.get(hex) ?? [], mesh])
    }
    for (const meshes of byColour.values()) {
      const mesh = meshes.length === 1 ? meshes[0] : Mesh.MergeMeshes(meshes, true)!
      mesh.parent = node
      mesh.isPickable = false
    }
    node.parent = parent
    return node
  }
  return { geometry, paint, prop }
}
export type Blocks = ReturnType<typeof makeBlocks>
