import { LoadAssetContainerAsync } from '@babylonjs/core/Loading/sceneLoader'
import { Mesh } from '@babylonjs/core/Meshes/mesh'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import type { Light } from '@babylonjs/core/Lights/light'
import type { Scene } from '@babylonjs/core/scene'
import '@babylonjs/loaders/glTF/2.0/glTFLoader'
import type { StaticPlacement } from './staticPlacement'

type StaticModule = {
  name: string
  url: string
  placements: StaticPlacement[]
  fallback: Mesh[]
}

export async function loadStaticModules(scene: Scene, modules: StaticModule[], onLoaded: () => void,
  parent?: TransformNode, lights?: Light[]) {
  const staging = new TransformNode('Forma module placement', scene)
  staging.setEnabled(false)
  const results = await Promise.allSettled(modules.map(async (module) => {
    const asset = await LoadAssetContainerAsync(module.url, scene, { pluginExtension: '.glb' })
    if (scene.isDisposed) {
      asset.dispose()
      return
    }

    const group = new TransformNode(module.name, scene)
    group.parent = staging
    try {
      const meshes: Mesh[] = []
      for (const { position, scale, rotation = 0, roll = 0 } of module.placements) {
        const anchor = new TransformNode(`${module.name} placement`, scene)
        anchor.parent = group
        anchor.position.set(...position)
        if (scale) anchor.scaling.set(...scale)
        anchor.rotation.set(0, rotation, roll)
        const { rootNodes } = asset.instantiateModelsToScene(undefined, false, { doNotInstantiate: true })
        for (const node of rootNodes) {
          node.parent = anchor
          for (const mesh of node.getChildMeshes()) {
            if (mesh instanceof Mesh && mesh.material && mesh.getTotalVertices()) meshes.push(mesh)
          }
        }
      }
      if (meshes.length === 0) throw new Error('No renderable geometry')
      scene.onDisposeObservable.addOnce(() => asset.dispose())
      return { module, meshes }
    } catch (error) {
      group.dispose()
      asset.dispose()
      throw error
    }
  }))

  if (scene.isDisposed) return

  const loaded = []
  const byMaterial = new Map<string, Mesh[]>()
  for (const [index, result] of results.entries()) {
    if (result.status === 'rejected') {
      console.warn(`Forma module ${modules[index].name} unavailable.`, result.reason)
      continue
    }
    if (!result.value) continue
    loaded.push(result.value.module)
    for (const mesh of result.value.meshes) {
      // Forma uses matching PBR settings for each shared material name across these files.
      const name = mesh.material!.name
      const meshes = byMaterial.get(name) ?? []
      meshes.push(mesh)
      byMaterial.set(name, meshes)
    }
  }

  const batches: Mesh[] = []
  try {
    for (const [name, meshes] of byMaterial) {
      const batch = Mesh.MergeMeshes(meshes, false, true)
      if (!batch) throw new Error(`Cannot batch ${name}`)
      batch.name = `Forma static: ${name}`
      batch.parent = parent ?? null
      batch.isPickable = false
      batch.setEnabled(false)
      batch.freezeWorldMatrix()
      batches.push(batch)
    }
    // Configure exterior lights before compilation so the first visible frame uses the same lighting.
    if (lights) for (const light of lights) light.includedOnlyMeshes.push(...batches)
    await Promise.all(batches.map((batch) => batch.material!.forceCompilationAsync(batch)))
    if (scene.isDisposed) return
    for (const { fallback } of loaded) {
      for (const mesh of fallback) mesh.setEnabled(false)
    }
    for (const batch of batches) batch.setEnabled(true)
    onLoaded()
  } catch (error) {
    if (lights) {
      for (const light of lights) light.includedOnlyMeshes = light.includedOnlyMeshes.filter((mesh) => !batches.includes(mesh as Mesh))
    }
    for (const batch of batches) batch.dispose()
    throw error
  } finally {
    staging.dispose()
  }
}
