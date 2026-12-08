import { LoadAssetContainerAsync } from '@babylonjs/core/Loading/sceneLoader'
import type { Material } from '@babylonjs/core/Materials/material'
import { Matrix, Quaternion, Vector3 } from '@babylonjs/core/Maths/math.vector'
import { Mesh } from '@babylonjs/core/Meshes/mesh'
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import type { Light } from '@babylonjs/core/Lights/light'
import type { Scene } from '@babylonjs/core/scene'
import '@babylonjs/loaders/glTF/2.0/glTFLoader'
import '@babylonjs/core/Materials/PBR/pbrMaterial.pure.js'
import '@babylonjs/loaders/glTF/2.0/pbrMaterialLoadingAdapter.js'
import type { StaticPlacement } from './staticPlacement'

type StaticModule = {
  name: string
  url: string
  placements: StaticPlacement[]
  fallback: Mesh[]
}

const batchKey = (material: string, sideOrientation: number) => `${material}\0${sideOrientation}`

type Baked = { material: Material; data: VertexData; sideOrientation: number }

export function bakeStaticPlacements(sources: Mesh[], placements: StaticPlacement[]): Map<string, Baked> {
  const extracted = sources.filter((source) => source.material && source.getTotalVertices() > 0).map((source) => ({
    source,
    world: source.computeWorldMatrix(true),
    data: VertexData.ExtractFromMesh(source, true, true),
  }))
  const byMaterial = new Map<string, { material: Material; sideOrientation: number; parts: VertexData[] }>()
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
      const key = batchKey(material.name, source.sideOrientation)
      const batch = byMaterial.get(key) ?? { material, sideOrientation: source.sideOrientation, parts: [] }
      batch.parts.push(transformed)
      byMaterial.set(key, batch)
    }
  }
  const result = new Map<string, Baked>()
  for (const { material, sideOrientation, parts } of byMaterial.values()) {
    const [first, ...rest] = parts
    first.merge(rest, true)
    const name = result.has(material.name) ? batchKey(material.name, sideOrientation) : material.name
    result.set(name, { material, data: first, sideOrientation })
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
  const byMaterial = new Map<string, { material: Material; sideOrientation: number; parts: VertexData[] }>()
  for (const [index, result] of results.entries()) {
    if (result.status === 'rejected') {
      console.warn(`Forma module ${modules[index].name} unavailable.`, result.reason)
      continue
    }
    if (!result.value) continue
    loaded.push(result.value.module)
    for (const { material, data, sideOrientation } of result.value.baked.values()) {
      // Forma uses matching PBR settings for each shared material name across these files.
      const key = batchKey(material.name, sideOrientation)
      const batch = byMaterial.get(key) ?? { material, sideOrientation, parts: [] }
      batch.parts.push(data)
      byMaterial.set(key, batch)
    }
  }

  const batches: Mesh[] = []
  const names = new Set<string>()
  try {
    for (const { material, sideOrientation, parts } of byMaterial.values()) {
      const name = names.has(material.name) ? batchKey(material.name, sideOrientation) : material.name
      names.add(name)
      const batch = new Mesh(`Forma static: ${name}`, scene)
      const [first, ...rest] = parts
      first.merge(rest, true)
      first.applyToMesh(batch)
      batch.material = material
      batch.sideOrientation = sideOrientation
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
