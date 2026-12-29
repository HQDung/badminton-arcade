import '@babylonjs/core/Meshes/instancedMesh'
import { NullEngine } from '@babylonjs/core/Engines/nullEngine'
import { Scene } from '@babylonjs/core/scene'
import { MeshBuilder } from '@babylonjs/core/Meshes/meshBuilder'
import { expect, it } from 'vitest'
import { collectLobbyCandidates, type MeshCandidates } from './lobbyCandidates.hot'

it('reuses candidates without hiding enabled instances, unready meshes or newly enabled scenery', () => {
  const engine = new NullEngine()
  try {
    const scene = new Scene(engine)
    const parent = MeshBuilder.CreateBox('parent', {}, scene)
    const child = MeshBuilder.CreateBox('child', {}, scene)
    child.parent = parent
    parent.setEnabled(false)
    const source = MeshBuilder.CreateBox('source', {}, scene)
    const instance = source.createInstance('instance')
    source.setEnabled(false)
    const loading = MeshBuilder.CreateBox('loading', {}, scene)
    loading.isReady = () => false
    const result: MeshCandidates = { data: [], length: 0 }
    expect(collectLobbyCandidates(scene.meshes, result)).toBe(result)
    expect(result.data).toEqual([source, instance, loading])
    parent.setEnabled(true)
    expect(collectLobbyCandidates(scene.meshes, result).data).toEqual([parent, child, source, instance, loading])
    loading.dispose()
    expect(collectLobbyCandidates(scene.meshes, result).data).toEqual([parent, child, source, instance])
  } finally {
    engine.dispose()
  }
})
