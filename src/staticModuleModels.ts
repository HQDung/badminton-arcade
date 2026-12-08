import { LoadAssetContainerAsync } from '@babylonjs/core/Loading/sceneLoader'
import type { Material } from '@babylonjs/core/Materials/material'
import { Matrix, Quaternion, Vector3 } from '@babylonjs/core/Maths/math.vector'
import { Mesh } from '@babylonjs/core/Meshes/mesh'
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData'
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

export function bakeStaticPlacements(sources: Mesh[], placements: StaticPlacement[]): Map<string, { material: Material; data: VertexData }> {
  const extracted = sources.filter((source) => source.material && source.getTotalVertices() > 0).map((source) => ({
    source,
    world: source.computeWorldMatrix(true),
    data: VertexData.ExtractFromMesh(source, true, true),
  }))
  const byMaterial = new Map<string, { material: Material; parts: VertexData[] }>()
  for (const { position, scale, rotation = 0, roll = 0 } of placements) {
    const placementMatrix = Matrix.Compose(
      scale ? new Vector3(...scale) : Vector3.One(),
      Quaternion.RotationYawPitchRoll(rotation, 0, roll),
      new Vector3(...position),
    )
    for (const { source, world, data } of extracted) {
      const material = source.material!
      const transformed = data.clone()
      transformed.transform(world.multiply(placementMatrix))
      const batch = byMaterial.get(material.name) ?? { material, parts: [] }
      batch.parts.push(transformed)
      byMaterial.set(material.name, batch)
    }
  }
  const result = new Map<string, { material: Material; data: VertexData }>()
  for (const [name, { material, parts }] of byMaterial) {
    const [first, ...rest] = parts
    first.merge(rest, true)
    result.set(name, { material, data: first })
  }
  return result
}

export async function loadStaticModules(scene: Scene, modules: StaticModule[], onLoaded: () => void,
  parent?: TransformNode, lights?: Light[]) {
  const results = await Promise.allSettled(modules.map(async (module) => {
    const asset = await LoadAssetContainerAsync(module.url, scene, { pluginExtension: '.glb' })
    if (scene.isDisposed) {
      asset.dispose()
      return
    }

    try {
      const sources: Mesh[] = []
      for (const node of asset.rootNodes) {
        for (const mesh of node.getChildMeshes()) {
          if (mesh instanceof Mesh && mesh.material && mesh.getTotalVertices()) sources.push(mesh)
        }
      }
      if (sources.length === 0) throw new Error('No renderable geometry')
      const baked = bakeStaticPlacements(sources, module.placements)
      if (baked.size === 0) throw new Error('No renderable geometry')
      scene.onDisposeObservable.addOnce(() => asset.dispose())
      return { module, baked }
    } catch (error) {
      asset.dispose()
      throw error
    }
  }))

  if (scene.isDisposed) return

  const loaded = []
  const byMaterial = new Map<string, { material: Material; parts: VertexData[] }>()
  for (const [index, result] of results.entries()) {
    if (result.status === 'rejected') {
      console.warn(`Forma module ${modules[index].name} unavailable.`, result.reason)
      continue
    }
    if (!result.value) continue
    loaded.push(result.value.module)
    for (const [name, { material, data }] of result.value.baked) {
      // Forma uses matching PBR settings for each shared material name across these files.
      const batch = byMaterial.get(name) ?? { material, parts: [] }
      batch.parts.push(data)
      byMaterial.set(name, batch)
    }
  }

  const batches: Mesh[] = []
  try {
    for (const [name, { material, parts }] of byMaterial) {
      const batch = new Mesh(`Forma static: ${name}`, scene)
      const [first, ...rest] = parts
      first.merge(rest, true)
      first.applyToMesh(batch)
      batch.material = material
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
  }
}
