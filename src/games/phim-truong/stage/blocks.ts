// Props for the sets. The colours sit in the corners, so a prop is one mesh and
// everything shares one material; a Forma model takes the blocks' place later.
import { VertexBuffer } from '@babylonjs/core/Buffers/buffer'
import { Color3 } from '@babylonjs/core/Maths/math.color'
import { Mesh } from '@babylonjs/core/Meshes/mesh'
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import type { Scene } from '@babylonjs/core/scene'
import { makeGeometry } from '../../../geometry'
import type { Shape } from '../../../safariParts'
import type { Block, ModelGroup } from './parts'

export function makeBlocks(scene: Scene) {
  const geometry = makeGeometry(scene)
  const material = geometry.paint('set', '#ffffff', 0.12)
  const props = new Map<string, { node: TransformNode; mesh: Mesh }[]>()

  function prop(name: string, parent: TransformNode | null, blocks: readonly Block[], model?: ModelGroup): TransformNode {
    const node = new TransformNode(name, scene)
    const meshes = blocks.map(([hex, x, y, z, w, h, d, lean = 0]) => {
      const mesh = geometry.box(name, x, y, z, w, h, d, material)
      mesh.rotation.z = lean
      const { r, g, b } = Color3.FromHexString(hex)
      mesh.setVerticesData(VertexBuffer.ColorKind, Array.from({ length: mesh.getTotalVertices() }, () => [r, g, b, 1]).flat())
      return mesh
    })
    const mesh = meshes.length === 1 ? meshes[0] : Mesh.MergeMeshes(meshes, true)!
    mesh.name = name
    mesh.parent = node
    mesh.isPickable = false
    node.parent = parent
    if (model) props.set(model, [...props.get(model) ?? [], { node, mesh }])
    return node
  }

  function dress(model: string, { positions, normals, colors, indices }: Shape) {
    const data = new VertexData()
    Object.assign(data, { positions, normals, colors, indices })
    for (const prop of props.get(model) ?? []) {
      const { node } = prop
      if (node.isDisposed()) continue
      const mesh = new Mesh(node.name, scene)
      data.applyToMesh(mesh)
      mesh.material = material
      mesh.isPickable = false
      // Only the blocks make way: a prop may carry other things.
      prop.mesh.dispose()
      prop.mesh = mesh
      mesh.parent = node
    }
  }
  return { scene, geometry, prop, dress }
}
export type Blocks = ReturnType<typeof makeBlocks>
