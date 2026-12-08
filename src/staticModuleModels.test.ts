import { NullEngine } from '@babylonjs/core/Engines/nullEngine'
import { Material } from '@babylonjs/core/Materials/material'
import { LoadAssetContainerAsync } from '@babylonjs/core/Loading/sceneLoader'
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial'
import { VertexBuffer } from '@babylonjs/core/Buffers/buffer'
import { Mesh } from '@babylonjs/core/Meshes/mesh'
import { CreateBox } from '@babylonjs/core/Meshes/Builders/boxBuilder'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import { Scene } from '@babylonjs/core/scene'
import { describe, expect, it } from 'vitest'
import { bakeStaticPlacements } from './staticModuleModels'
import type { StaticPlacement } from './staticPlacement'

function arraysClose(actual: ArrayLike<number> | null, expected: ArrayLike<number> | null, epsilon = 1e-5) {
  expect(actual?.length).toBe(expected?.length)
  if (!actual || !expected) return
  for (let index = 0; index < actual.length; index++) {
    expect(Math.abs(actual[index] - expected[index])).toBeLessThanOrEqual(epsilon)
  }
}

describe('bakeStaticPlacements', () => {
  it('matches clone-and-merge placement geometry and groups by material name', () => {
    const engine = new NullEngine()
    try {
      const scene = new Scene(engine)
      scene.useRightHandedSystem = true
      const materialA = new StandardMaterial('shared teal', scene)
      const materialB = new StandardMaterial('warm light', scene)

      const parent = new TransformNode('source parent', scene)
      parent.position.set(2, 0.5, -1)
      parent.rotation.set(0.2, 0.4, -0.1)
      parent.scaling.set(1.5, 0.75, 1.2)
      const child = CreateBox('child source', { size: 1 }, scene)
      child.material = materialA
      child.parent = parent
      child.position.set(0.3, 0.2, 0.1)
      child.rotation.set(-0.3, 0.1, 0.5)
      child.scaling.set(1.1, 0.9, 1.3)

      const loose = CreateBox('loose source', { size: 0.7 }, scene)
      loose.material = materialB
      loose.sideOrientation = Material.CounterClockWiseSideOrientation
      loose.position.set(-0.4, 1.1, 0.6)
      loose.rotation.set(0.4, -0.2, 0.3)

      const placements: StaticPlacement[] = [
        { position: [4, 0, 2], rotation: 0.35, roll: -0.2 },
        { position: [-2, 0.5, 3], scale: [-1, 1.4, 0.8], rotation: -0.7, roll: 0.15 },
      ]
      const baked = bakeStaticPlacements([child, loose], placements)
      expect([...baked.keys()]).toEqual(['shared teal', 'warm light'])

      for (const [materialName, source] of [['shared teal', child], ['warm light', loose]] as const) {
        const clones: Mesh[] = []
        for (const { position, scale, rotation = 0, roll = 0 } of placements) {
          const anchor = new TransformNode('reference placement', scene)
          anchor.position.set(...position)
          if (scale) anchor.scaling.set(...scale)
          anchor.rotation.set(0, rotation, roll)
          if (source.parent) {
            const parentClone = source.parent.clone('reference parent', null)
            parentClone!.parent = anchor
            const clone = source.clone('reference clone', null)
            clone!.parent = parentClone
            clones.push(clone!)
          } else {
            const clone = source.clone('reference clone', anchor)
            clones.push(clone!)
          }
        }
        const reference = Mesh.MergeMeshes(clones, false, true)!
        const bakedData = baked.get(materialName)!.data
        const referenceData = {
          positions: reference.getVerticesData(VertexBuffer.PositionKind),
          normals: reference.getVerticesData(VertexBuffer.NormalKind),
          indices: reference.getIndices(),
        }
        arraysClose(bakedData.positions, referenceData.positions)
        arraysClose(bakedData.normals, referenceData.normals)
        expect(Array.from(bakedData.indices ?? [])).toEqual(Array.from(referenceData.indices ?? []))
        expect(baked.get(materialName)!.material.name).toBe(materialName)
        expect(baked.get(materialName)!.sideOrientation).toBe(reference.sideOrientation)
      }
    } finally {
      engine.dispose()
    }
  })

  it('matches real court platform geometry and side orientation', async () => {
    const engine = new NullEngine()
    try {
      const scene = new Scene(engine)
      scene.useRightHandedSystem = true
      // @ts-expect-error Vitest supplies Node module resolution not present in the browser tsconfig types.
      const { readFileSync } = await import('node:fs')
      const bytes = readFileSync('src/assets/court/architecture/court-platform.glb')
      const asset = await LoadAssetContainerAsync(bytes, scene, { pluginExtension: '.glb' })
      const sources = asset.rootNodes.flatMap((node) => node.getChildMeshes())
        .filter((mesh): mesh is Mesh => mesh instanceof Mesh && !!mesh.material && mesh.getTotalVertices() > 0)
      const placements: StaticPlacement[] = [{ position: [3, 0.5, 2], scale: [1.2, 1, 0.8], rotation: 0.4, roll: -0.1 }]
      const baked = bakeStaticPlacements(sources, placements)

      const clones: Mesh[] = []
      for (const { position, scale, rotation = 0, roll = 0 } of placements) {
        const anchor = new TransformNode('glb reference placement', scene)
        anchor.position.set(...position)
        if (scale) anchor.scaling.set(...scale)
        anchor.rotation.set(0, rotation, roll)
        const instance = asset.instantiateModelsToScene(undefined, false, { doNotInstantiate: true })
        for (const root of instance.rootNodes) root.parent = anchor
        clones.push(...instance.rootNodes.flatMap((node) => node.getChildMeshes())
          .filter((mesh): mesh is Mesh => mesh instanceof Mesh && !!mesh.material && mesh.getTotalVertices() > 0))
      }
      const names = [...new Set(clones.map((mesh) => mesh.material!.name))]
      expect([...baked.keys()].sort()).toEqual(names.sort())
      for (const name of names) {
        const reference = Mesh.MergeMeshes(clones.filter((mesh) => mesh.material!.name === name), false, true)!
        const actual = baked.get(name)!
        arraysClose(actual.data.positions, reference.getVerticesData(VertexBuffer.PositionKind))
        expect(Array.from(actual.data.indices ?? [])).toEqual(Array.from(reference.getIndices() ?? []))
        expect(actual.sideOrientation).toBe(reference.sideOrientation)
        expect(reference.sideOrientation).toBe(Material.CounterClockWiseSideOrientation)
      }
      asset.dispose()
    } finally {
      engine.dispose()
    }
  })

})
