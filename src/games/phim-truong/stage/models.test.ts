import { existsSync, readFileSync } from 'node:fs'
import { NullEngine } from '@babylonjs/core/Engines/nullEngine'
import { LoadAssetContainerAsync } from '@babylonjs/core/Loading/sceneLoader'
import { Scene } from '@babylonjs/core/scene'
import '@babylonjs/loaders/glTF/2.0/glTFLoader'
import { afterAll, describe, expect, it, vi } from 'vitest'
import { makeBlocks } from './blocks'
import { dressProps } from './models'
import { modelParts, type ModelGroup, type ModelName } from './parts'

const folder = 'src/assets/phim-truong'
const names = Object.keys(modelParts) as ModelName[]

describe('the show’s Forma models', () => {
  const engine = new NullEngine()
  const scene = new Scene(engine)
  scene.useRightHandedSystem = true
  afterAll(() => { scene.dispose(); engine.dispose() })
  const load = (name: ModelName) => LoadAssetContainerAsync(new Uint8Array(readFileSync(`${folder}/${name}.glb`)), scene, { pluginExtension: '.glb' })

  it('has a source, a spec and a model for each', () => {
    for (const name of names) for (const path of [`forma/${name}.forma`, `${name}.json`, `${name}.glb`]) {
      expect(existsSync(`${folder}/${path}`), path).toBe(true)
    }
  })

  it('dresses every prop in a model of the same size as its blocks', async () => {
    for (const name of names) {
      const blocks = makeBlocks(scene)
      const parts = modelParts[name] as Record<string, Parameters<typeof blocks.prop>[2]>
      const props = Object.entries(parts).map(([group, shape]) => ({ group, node: blocks.prop(group, null, shape, group as ModelGroup) }))
      const size = () => props.map(({ node }) => {
        const { min, max } = node.getHierarchyBoundingVectors(true)
        return [...min.asArray(), ...max.asArray()]
      })
      const before = size()
      expect(await dressProps(blocks, name, () => load(name))).toBe(true)
      size().forEach((edges, i) => edges.forEach((edge, k) => (
        expect(Math.abs(edge - before[i][k]), `${name} ${props[i].group} ${k}`).toBeLessThan(0.03)
      )))
      for (const { node } of props) node.dispose()
    }
  })

  it('leaves alone whatever else hangs on a prop', async () => {
    const blocks = makeBlocks(scene)
    const torch = blocks.prop('torch arm', null, modelParts.museum.torchArm, 'torchArm')
    const [stand] = torch.getChildMeshes()
    const beam = blocks.geometry.box('beam', 0, 0, 0, 1, 1, 1, blocks.geometry.paint('beam', '#ffffff'))
    beam.parent = torch
    await dressProps(blocks, 'museum', () => load('museum'))
    expect(beam.isDisposed()).toBe(false)
    expect(stand.isDisposed()).toBe(true)
    torch.dispose()
  })

  it('keeps the blocks when a model is missing or broken', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const blocks = makeBlocks(scene)
    const node = blocks.prop('desk', null, modelParts.classroom.desk, 'desk')
    const [mesh] = node.getChildMeshes()
    expect(await dressProps(blocks, 'classroom', () => Promise.reject(new Error('404')))).toBe(false)
    expect(await dressProps(blocks, 'classroom', () => load('museum'))).toBe(false)
    expect(node.getChildMeshes()).toEqual([mesh])
    expect(mesh.isDisposed()).toBe(false)
    warn.mockRestore()
  })
})
