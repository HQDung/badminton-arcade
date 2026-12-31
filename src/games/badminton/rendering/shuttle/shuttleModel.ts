import { Color3 } from '@babylonjs/core/Maths/math.color'
import { PBRMaterial } from '@babylonjs/core/Materials/PBR/pbrMaterial'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import type { AbstractMesh } from '@babylonjs/core/Meshes/abstractMesh'
import type { Scene } from '@babylonjs/core/scene'
import { loadGlb } from '../../../../loadGlb'
import url from '../../../../assets/court/soft/shuttle.glb?url&no-inline'
import { materials } from '../../../../assets/court/shuttle.json'
import { shuttleCorkColor, shuttleFeatherColor } from './shuttleColors'

export async function loadShuttleModel(scene: Scene, spin: TransformNode, fallback: AbstractMesh[], onLoaded: () => void) {
  const asset = await loadGlb(scene, url)
  if (scene.isDisposed) {
    asset.dispose()
    return
  }

  const model = new TransformNode('Forma shuttle model', scene)
  model.parent = spin
  model.setEnabled(false)
  try {
    const meshes = asset.meshes.filter(mesh => mesh.getTotalVertices() > 0)
    if (meshes.length === 0) throw new Error('Missing Forma shuttle geometry')
    for (const mesh of meshes) {
      mesh.isPickable = false
      const material = mesh.material
      const settings = materials.find(({ name }) => name === material?.name)
      if (!(material instanceof PBRMaterial) || !settings) throw new Error('Missing Forma shuttle material')
      if (material.name === 'ivory feathers') {
        material.albedoColor = Color3.FromHexString(shuttleFeatherColor)
        material.emissiveColor = Color3.FromHexString('#d9f520')
        material.roughness = 0.68
        material.emissiveIntensity = 0.54
      } else if (material.name === 'lime cork') {
        material.albedoColor = Color3.FromHexString(shuttleCorkColor)
        material.emissiveColor = Color3.FromHexString('#0b1d25')
        material.emissiveIntensity = 0.55
      } else {
        material.albedoColor.scaleToRef(settings.gameGlow, material.emissiveColor)
      }
    }

    asset.addAllToScene()
    for (const root of asset.rootNodes) root.parent = model
    await Promise.all(meshes.map(mesh => mesh.material!.forceCompilationAsync(mesh)))
    if (scene.isDisposed) {
      asset.dispose()
      return
    }

    for (const mesh of fallback) mesh.setEnabled(false)
    model.setEnabled(true)
    scene.onDisposeObservable.addOnce(() => asset.dispose())
    onLoaded()
  } catch (error) {
    model.dispose()
    asset.dispose()
    throw error
  }
}
