import { NullEngine } from '@babylonjs/core/Engines/nullEngine'
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera'
import { Vector3 } from '@babylonjs/core/Maths/math.vector'
import { Mesh } from '@babylonjs/core/Meshes/mesh'
import { Scene } from '@babylonjs/core/scene'
import { afterAll, describe, expect, it } from 'vitest'
import { makeGeometry } from './geometry'
import { cutIntoCells, sameCells } from './meshCells'
import { eggData, forTheWorld, loftData, placed, turnedData } from './roundShapes'

const engine = new NullEngine(), scene = new Scene(engine)
const camera = new FreeCamera('eye', new Vector3(0, 1, -5), scene)
afterAll(() => { scene.dispose(); engine.dispose() })

const triangles = (mesh: { getIndices: () => ArrayLike<number> | null }) => {
  const list = Array.from(mesh.getIndices()!), out: string[] = []
  for (let i = 0; i < list.length; i += 3) out.push(list.slice(i, i + 3).join())
  return out.sort()
}

describe('the world in cells', () => {
  const geometry = makeGeometry(scene), paint = geometry.paint('world', '#ffffff')
  // A big rock and a small pebble at each of three places, one of them far away.
  const shapes = [0, 60, 300].flatMap((x) => [placed(eggData(3, 3, 3, 12), x, 0, 0), placed(eggData(0.2, 0.2, 0.2, 8), x, 0, 2)])
  const mesh = geometry.surface('world', shapes, paint), before = triangles(mesh)
  cutIntoCells(mesh)

  it('keeps every triangle and gives each to one cell', () => {
    expect(triangles(mesh)).toEqual(before)
    expect(mesh.subMeshes).toHaveLength(6)
    let next = 0
    for (const part of mesh.subMeshes) { expect(part.indexStart).toBe(next); next += part.indexCount }
    expect(next).toBe(mesh.getTotalIndices())
  })

  it('leaves out small pieces far away and everything behind the camera', () => {
    const seen = (at: Vector3, to: Vector3) => {
      camera.position.copyFrom(at)
      camera.setTarget(to)
      camera.maxZ = 1000
      scene.updateTransformMatrix(true)
      camera.computeWorldMatrix()
      return mesh.subMeshes.filter((part) => part.isInFrustum(scene.frustumPlanes)).length
    }
    expect(seen(new Vector3(0, 1, -8), new Vector3(0, 0, 0))).toBe(2)
    expect(seen(new Vector3(-10, 1, 0), new Vector3(0, 1, 0))).toBe(4)
    expect(seen(new Vector3(-10, 1, 0), new Vector3(-20, 1, 0))).toBe(0)
  })

  it('draws a copy only where its box is', () => {
    const copy = new Mesh('copy', scene), low = [59, -1, 1.7], high = [61, 1, 3]
    mesh.geometry!.applyToMesh(copy)
    sameCells(mesh, copy, low, high)
    expect(copy.subMeshes).toHaveLength(6)
    expect(copy.subMeshes.filter((part) => part.isInFrustum(scene.frustumPlanes)).length).toBe(1)
    low.fill(Infinity)
    expect(copy.subMeshes.filter((part) => part.isInFrustum(scene.frustumPlanes)).length).toBe(0)
  })
})

it('makes lighter shapes for the wide world, and only inside the call', () => {
  const make = () => [turnedData([[0, 0], [0.03, 0], [0.03, 1], [0, 1]], 20), loftData([[0, 0, 0, 0.03], [0, 1, 0, 0.03]], { sides: 12 }), eggData(0.1, 0.1, 0.1, 14)].map((shape) => shape.indices.length)
  const near = make(), far = forTheWorld(make)
  far.forEach((count, i) => expect(count).toBeLessThan(near[i] * 0.6))
  expect(make()).toEqual(near)
})
