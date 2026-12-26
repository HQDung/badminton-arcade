import { PBRMaterial } from '@babylonjs/core/Materials/PBR/pbrMaterial'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import type { Scene } from '@babylonjs/core/scene'
import url from './assets/club/soft/zinnia-sling.glb?url&no-inline'
import { color } from './geometry'
import { loadGlb } from './loadGlb'

const storedMaterials = new Set(['sling graphite shaft', 'sling plum grip', 'sling sun trim'])

export async function loadSlingModel(scene: Scene, socket: TransformNode, storedRacket: boolean) {
  const lifetime = new AbortController()
  const disposal = scene.onDisposeObservable.addOnce(() => lifetime.abort())
  try {
    const asset = await loadGlb(scene, url, lifetime.signal)
    if (lifetime.signal.aborted || scene.isDisposed) {
      asset.dispose()
      return
    }
    const model = new TransformNode('Zinnia sling Forma', scene)
    model.parent = socket
    model.setEnabled(false)
    try {
      const grip = asset.materials.find(material => material.name === 'sling plum grip')
      const meshes = asset.meshes.filter(mesh => mesh.getTotalVertices() > 0)
      if (!(grip instanceof PBRMaterial) || !meshes.length) throw new Error('Missing sling geometry or grip')
      const originalColor = grip.albedoColor.clone()
      asset.addAllToScene()
      for (const root of asset.rootNodes) root.parent = model
      for (const material of asset.materials) {
        if (material instanceof PBRMaterial) material.albedoColor.scaleToRef(0.15, material.emissiveColor)
      }
      for (const mesh of meshes) {
        mesh.isPickable = false
        if (!storedRacket && storedMaterials.has(mesh.material?.name ?? '')) mesh.setEnabled(false)
      }
      await Promise.all(meshes.map(mesh => mesh.material?.forceCompilationAsync(mesh)))
      if (lifetime.signal.aborted || scene.isDisposed) {
        model.dispose(true)
        asset.dispose()
        return
      }
      return { model, setGripColor(hex?: string) {
        grip.albedoColor.copyFrom(hex ? color(hex) : originalColor)
        grip.albedoColor.scaleToRef(0.1, grip.emissiveColor)
      } }
    } catch (error) {
      model.dispose(true)
      asset.dispose()
      throw error
    }
  } finally {
    disposal.remove()
  }
}
