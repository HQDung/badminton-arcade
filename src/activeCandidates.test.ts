import { NullEngine } from '@babylonjs/core/Engines/nullEngine'
import { Mesh } from '@babylonjs/core/Meshes/mesh'
import { Scene } from '@babylonjs/core/scene'
import { describe, expect, it } from 'vitest'
import { installCandidateFilter, setMeshExcluded, setMeshesExcluded } from './activeCandidates'

describe('activeCandidates', () => {
  it('excludes only explicitly marked meshes and updates on add/remove', () => {
    const engine = new NullEngine()
    const scene = new Scene(engine)
    installCandidateFilter(scene)

    const a = new Mesh('a', scene)
    const b = new Mesh('b', scene)
    const c = new Mesh('c', scene)

    expect(scene.getActiveMeshCandidates().length).toBe(3)

    setMeshExcluded(scene, b, true)
    let out = scene.getActiveMeshCandidates()
    expect(out.length).toBe(2)
    expect(out.data.slice(0, out.length)).toEqual([a, c])

    const d = new Mesh('d', scene)
    out = scene.getActiveMeshCandidates()
    expect(out.length).toBe(3)
    expect(out.data.slice(0, out.length)).toEqual([a, c, d])

    setMeshesExcluded(scene, [a, d], true)
    out = scene.getActiveMeshCandidates()
    expect(out.length).toBe(1)
    expect(out.data.slice(0, out.length)).toEqual([c])

    setMeshExcluded(scene, b, false)
    out = scene.getActiveMeshCandidates()
    expect(out.length).toBe(2)
    expect(out.data.slice(0, out.length)).toEqual([b, c])

    b.dispose()
    out = scene.getActiveMeshCandidates()
    expect(out.length).toBe(1)
    expect(out.data.slice(0, out.length)).toEqual([c])

    engine.dispose()
  })
})
