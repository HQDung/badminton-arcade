import { PBRMaterial } from '@babylonjs/core/Materials/PBR/pbrMaterial'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import type { Scene } from '@babylonjs/core/scene'
import url from '../../../../assets/court/soft/amber-shuttle.glb?url&no-inline'
import type { makeGiantShuttle } from './giantShuttle'
import { loadGlb } from '../../../../loadGlb'

export async function loadAmberShuttle(scene: Scene, visual: ReturnType<typeof makeGiantShuttle>, changed: () => void) {
  const lifetime = new AbortController()
  scene.onDisposeObservable.addOnce(() => lifetime.abort())
  const asset = await loadGlb(scene, url, lifetime.signal)
  if (scene.isDisposed) {
    asset.dispose()
    return
  }

  const model = new TransformNode('Forma amber shuttle', scene)
  model.parent = visual.spin
  model.setEnabled(false)
  try {
    const meshes = asset.meshes.filter(mesh => mesh.getTotalVertices() > 0)
    if (meshes.length === 0) throw new Error('Amber shuttle geometry missing')
    asset.addAllToScene()
    for (const node of asset.rootNodes) node.parent = model
    for (const mesh of meshes) {
      mesh.isPickable = false
      if (mesh.material instanceof PBRMaterial) mesh.material.albedoColor.scaleToRef(0.16, mesh.material.emissiveColor)
    }
    await Promise.all(meshes.map(mesh => mesh.material?.forceCompilationAsync(mesh)))
    if (scene.isDisposed) return
    visual.model = model
    changed()
  } catch (error) {
    model.dispose(true)
    asset.dispose()
    throw error
  }
}
