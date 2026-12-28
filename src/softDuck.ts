// The sculpted duck. It takes the place of the block duck once its model has arrived.
import type { AssetContainer } from '@babylonjs/core/assetContainer'
import type { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial'
import { VertexBuffer } from '@babylonjs/core/Buffers/buffer'
import { Mesh } from '@babylonjs/core/Meshes/mesh'
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import type { Scene } from '@babylonjs/core/scene'
import duckUrl from './assets/club/soft/duck.glb?url&no-inline'
import { flatTone } from './flatTone'
import { color } from './geometry'
import { loadGlb } from './loadGlb'

export type DuckLook = { colors: Readonly<Record<string, string>>; hat?: 'hat-beanie' | 'hat-cap' | 'hat-straw' }
export type DuckJoints = { shell: TransformNode; neck: TransformNode; eyes: TransformNode; feet: readonly TransformNode[] }
type Kit = { asset: AssetContainer; material: StandardMaterial }

const kits = new WeakMap<Scene, Promise<Kit>>()
// One download and one material for every duck in the scene.
function kitOf(scene: Scene) {
  let kit = kits.get(scene)
  if (!kit) {
    kit = loadGlb(scene, duckUrl).then((asset) => {
      scene.onDisposeObservable.addOnce(() => asset.dispose())
      return { asset, material: flatTone(scene, 'soft duck', { figure: true }) }
    })
    kits.set(scene, kit)
  }
  return kit
}

export async function mountSoftDuck(scene: Scene, joints: DuckJoints, look: DuckLook) {
  const { asset, material } = await kitOf(scene)
  if (scene.isDisposed || joints.shell.isDisposed()) return
  const groups = new Map<string, Mesh[]>()
  for (const mesh of asset.meshes) {
    if (!(mesh instanceof Mesh) || !mesh.getTotalVertices()) continue
    // A node with several surfaces is loaded as a parent of one mesh for each.
    const name = asset.transformNodes.concat(asset.meshes).some((node) => node === mesh.parent && node.name !== '__root__')
      ? mesh.parent!.name : mesh.name
    groups.set(name, [...groups.get(name) ?? [], mesh])
  }
  function put(names: readonly string[], joint: TransformNode, y = 0, z = 0) {
    const parts = names.flatMap((name) => groups.get(name) ?? []).map((source) => {
      const part = source.clone(joint.name, null)!
      part.makeGeometryUnique()
      const tint = color(look.colors[source.material!.name] ?? '#ffffff')
      const tints = new Float32Array(part.getTotalVertices() * 4)
      for (let i = 0; i < tints.length; i += 4) {
        tint.toArray(tints, i)
        tints[i + 3] = 1
      }
      part.setVerticesData(VertexBuffer.ColorKind, tints)
      part.parent = null
      part.material = material
      return part
    })
    if (!parts.length) throw new Error(`Missing duck part ${names[0]}`)
    const blocks = joint.getChildMeshes(true)
    const mesh = Mesh.MergeMeshes(parts, true, true)!
    mesh.name = `${joint.name} soft`
    mesh.parent = joint
    mesh.position.set(0, y, z)
    mesh.isPickable = false
    mesh.hasVertexAlpha = false
    for (const block of blocks) block.dispose()
  }
  put(look.hat ? ['body', 'scarf'] : ['body'], joints.shell)
  put(['neck', look.hat ?? 'tuft'], joints.neck)
  // The model's eyes open and close about their own height.
  put(['eyes'], joints.eyes)
  for (const foot of joints.feet) put(['foot'], foot)
}
