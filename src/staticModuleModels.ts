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

type StaticBatch = {
  sources: Mesh[]
  placements: StaticPlacement[]
}

type ExtractedSource = {
  world: Matrix
  data: VertexData
  vertices: number
  indices: number
}

type MaterialBatch = {
  material: Material
  sideOrientation: number
  totalVertices: number
  totalIndices: number
  attributes?: {
    positions: boolean
    normals: boolean
    uvs: boolean
    colors: boolean
  }
  positions?: Float32Array
  normals?: Float32Array
  uvs?: Float32Array
  colors?: Float32Array
  indices?: Uint32Array
  positionOffset: number
  normalOffset: number
  uvOffset: number
  colorOffset: number
  vertexOffset: number
  indexOffset: number
}

const bakeVector = Vector3.Zero()
const attributeError = 'Cannot merge vertex data that do not have the same set of attributes'

function copyAttribute(target: Float32Array, source: ArrayLike<number>, offset: number) {
  for (let index = 0; index < source.length; index++) target[offset + index] = source[index]
}

function bakeStaticBatches(batches: StaticBatch[]): Map<string, { material: Material; data: VertexData; sideOrientation: number }> {
  const extracted = new Map<Mesh, ExtractedSource>()
  const extract = (source: Mesh) => {
    let item = extracted.get(source)
    if (!item) {
      const data = VertexData.ExtractFromMesh(source, false, false)
      item = {
        world: source.computeWorldMatrix(true),
        data,
        vertices: data.positions ? data.positions.length / 3 : 0,
        indices: data.indices?.length ?? 0,
      }
      extracted.set(source, item)
    }
    return item
  }
  const placementMatrices = batches.map((batch) => batch.placements.map(({ position, scale, rotation = 0, roll = 0 }) => Matrix.Compose(
    scale ? new Vector3(...scale) : Vector3.One(),
    Quaternion.RotationYawPitchRoll(rotation, 0, roll),
    new Vector3(...position),
  )))
  const byMaterial = new Map<string, MaterialBatch>()

  for (const [batchIndex, batch] of batches.entries()) {
    for (const source of batch.sources) {
      if (!source.material || source.getTotalVertices() === 0) continue
      const item = extract(source)
      const material = source.material
      const attributes = {
        positions: !!item.data.positions,
        normals: !!item.data.normals,
        uvs: !!item.data.uvs,
        colors: !!item.data.colors,
      }
      const groupKey = `${material.name}\0${source.sideOrientation}`
      let group = byMaterial.get(groupKey)
      if (!group) {
        group = {
          material,
          sideOrientation: source.sideOrientation,
          totalVertices: 0,
          totalIndices: 0,
          attributes,
          positionOffset: 0,
          normalOffset: 0,
          uvOffset: 0,
          colorOffset: 0,
          vertexOffset: 0,
          indexOffset: 0,
        }
        byMaterial.set(groupKey, group)
      } else if (!group.attributes
        || group.attributes.positions !== attributes.positions
        || group.attributes.normals !== attributes.normals
        || group.attributes.uvs !== attributes.uvs
        || group.attributes.colors !== attributes.colors) {
        throw new Error(attributeError)
      }
      const copies = placementMatrices[batchIndex].length
      group.totalVertices += item.vertices * copies
      group.totalIndices += item.indices * copies
    }
  }

  for (const group of byMaterial.values()) {
    if (!group.attributes?.positions) throw new Error(attributeError)
    group.positions = new Float32Array(group.totalVertices * 3)
    if (group.attributes.normals) group.normals = new Float32Array(group.totalVertices * 3)
    if (group.attributes.uvs) group.uvs = new Float32Array(group.totalVertices * 2)
    if (group.attributes.colors) group.colors = new Float32Array(group.totalVertices * 4)
    group.indices = new Uint32Array(group.totalIndices)
  }

  for (const [batchIndex, batch] of batches.entries()) {
    for (const placementMatrix of placementMatrices[batchIndex]) {
      for (const source of batch.sources) {
        if (!source.material || source.getTotalVertices() === 0) continue
        const item = extract(source)
        const group = byMaterial.get(`${source.material.name}\0${source.sideOrientation}`)!
        const matrix = item.world.multiply(placementMatrix)
        const sourcePositions = item.data.positions!
        for (let index = 0; index < sourcePositions.length; index += 3) {
          Vector3.TransformCoordinatesFromFloatsToRef(sourcePositions[index], sourcePositions[index + 1], sourcePositions[index + 2], matrix, bakeVector)
          group.positions![group.positionOffset + index] = bakeVector.x
          group.positions![group.positionOffset + index + 1] = bakeVector.y
          group.positions![group.positionOffset + index + 2] = bakeVector.z
        }
        group.positionOffset += sourcePositions.length
        if (group.normals && item.data.normals) {
          const sourceNormals = item.data.normals
          for (let index = 0; index < sourceNormals.length; index += 3) {
            Vector3.TransformNormalFromFloatsToRef(sourceNormals[index], sourceNormals[index + 1], sourceNormals[index + 2], matrix, bakeVector)
            group.normals[group.normalOffset + index] = bakeVector.x
            group.normals[group.normalOffset + index + 1] = bakeVector.y
            group.normals[group.normalOffset + index + 2] = bakeVector.z
          }
          group.normalOffset += sourceNormals.length
        }
        if (group.uvs && item.data.uvs) {
          copyAttribute(group.uvs, item.data.uvs, group.uvOffset)
          group.uvOffset += item.data.uvs.length
        }
        if (group.colors && item.data.colors) {
          copyAttribute(group.colors, item.data.colors, group.colorOffset)
          group.colorOffset += item.data.colors.length
        }
        if (item.data.indices) {
          const flip = matrix.determinant() < 0
          for (let index = 0; index < item.data.indices.length; index += 3) {
            const first = item.data.indices[index] + group.vertexOffset
            const second = item.data.indices[index + 1] + group.vertexOffset
            const third = item.data.indices[index + 2] + group.vertexOffset
            group.indices![group.indexOffset + index] = first
            group.indices![group.indexOffset + index + 1] = flip ? third : second
            group.indices![group.indexOffset + index + 2] = flip ? second : third
          }
          group.indexOffset += item.data.indices.length
        }
        group.vertexOffset += item.vertices
      }
    }
  }

  const result = new Map<string, { material: Material; data: VertexData; sideOrientation: number }>()
  for (const group of byMaterial.values()) {
    let name = group.material.name
    if (result.has(name)) name = `${name}\0${group.sideOrientation}`
    const data = new VertexData()
    data.positions = group.positions ?? null
    data.normals = group.normals ?? null
    data.uvs = group.uvs ?? null
    data.colors = group.colors ?? null
    data.indices = group.indices ?? null
    result.set(name, { material: group.material, data, sideOrientation: group.sideOrientation })
  }
  return result
}

export function bakeStaticPlacements(sources: Mesh[], placements: StaticPlacement[]): Map<string, { material: Material; data: VertexData; sideOrientation: number }> {
  return bakeStaticBatches([{ sources, placements }])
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
      if (sources.length === 0 || module.placements.length === 0) throw new Error('No renderable geometry')
      scene.onDisposeObservable.addOnce(() => asset.dispose())
      return { module, sources, placements: module.placements }
    } catch (error) {
      asset.dispose()
      throw error
    }
  }))

  if (scene.isDisposed) return

  const loaded = []
  const batchesToBake: StaticBatch[] = []
  for (const [index, result] of results.entries()) {
    if (result.status === 'rejected') {
      console.warn(`Forma module ${modules[index].name} unavailable.`, result.reason)
      continue
    }
    if (!result.value) continue
    loaded.push(result.value.module)
    batchesToBake.push({ sources: result.value.sources, placements: result.value.placements })
  }

  // Forma uses matching PBR settings for each shared material name across these files.
  const baked = bakeStaticBatches(batchesToBake)
  const batches: Mesh[] = []
  try {
    for (const [name, { material, data, sideOrientation }] of baked) {
      const batch = new Mesh(`Forma static: ${name}`, scene)
      data.applyToMesh(batch)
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
