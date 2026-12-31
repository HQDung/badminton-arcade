import { NullEngine } from '@babylonjs/core/Engines/nullEngine'
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera'
import { Material } from '@babylonjs/core/Materials/material'
import { Vector3 } from '@babylonjs/core/Maths/math.vector'
import { Mesh } from '@babylonjs/core/Meshes/mesh'
import { Scene } from '@babylonjs/core/scene'
import { afterAll, describe, expect, it } from 'vitest'
import { makeGeometry } from './geometry'
import { cutIntoCells, placedCells, sameCells } from './meshCells'
import { farErrors, farFrom, pickSeen, runs, type Cells } from './meshCells.hot'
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

  // Draws the mesh as the engine would and returns how many corners went by.
  const drawn = (from: Mesh) => {
    let count = 0
    const { drawElementsType } = engine
    engine.drawElementsType = (_fill, _first, corners) => { count += corners }
    ;(from as unknown as { _draw: (part: unknown, fill: number) => void })._draw(from.subMeshes[0], Material.TriangleFillMode)
    engine.drawElementsType = drawElementsType
    return count
  }
  const look = (at: Vector3, to: Vector3) => {
    camera.position.copyFrom(at)
    camera.setTarget(to)
    camera.maxZ = 1000
    scene.updateTransformMatrix(true)
    camera.computeWorldMatrix()
  }
  const big = shapes[0].indices.length, small = shapes[1].indices.length

  it('keeps every triangle and gives each to one cell', () => {
    expect(triangles(mesh)).toEqual(before)
    // Its paint is set up once, however many cells there are.
    expect(mesh.subMeshes).toHaveLength(1)
    const { count, spans } = placedCells(mesh)!
    expect(count).toBe(6)
    let next = 0
    for (let c = 0; c < count; c++) { expect(spans[c * 2]).toBe(next); next += spans[c * 2 + 1] }
    expect(next).toBe(mesh.getTotalIndices())
  })

  it('leaves out small pieces far away and everything behind the camera', () => {
    look(new Vector3(0, 1, -8), new Vector3(0, 0, 0))
    expect(drawn(mesh)).toBe(big + small)
    look(new Vector3(-10, 1, 0), new Vector3(0, 1, 0))
    expect(drawn(mesh)).toBe(big * 3 + small)
    look(new Vector3(-10, 1, 0), new Vector3(-20, 1, 0))
    expect(drawn(mesh)).toBe(0)
  })

  it('draws a copy only where it is asked to', () => {
    const copy = new Mesh('copy', scene)
    let from = 59
    mesh.geometry!.applyToMesh(copy)
    sameCells(mesh, copy, (x0, _y0, z0, x1, _y1, z1) => x1 > from && x0 < 61 && z1 > 1.7 && z0 < 3)
    look(new Vector3(-10, 1, 0), new Vector3(0, 1, 0))
    expect(drawn(copy)).toBe(small)
    from = Infinity
    expect(drawn(copy)).toBe(0)
  })

  it('swaps a cell for its far look only once that is less than a pixel off', () => {
    const cells: Cells = { count: 1, boxes: Float32Array.of(-1, -1, 9, 1, 1, 11), spans: Uint32Array.of(0, 900), reach: Float32Array.of(Infinity), far: Uint32Array.of(0, 600, 600, 300, 0, 0) }
    const pick = (afar: boolean, z: number) => { const end = pickSeen(cells, [], afar, 0, 0, z, 1000); return end ? [runs[0], runs[1]] : [] }
    const near = 9 - farFrom(farErrors[0], 1000), further = 9 - farFrom(farErrors[1], 1000)
    expect([pick(false, near + 0.1), pick(true, near + 0.1)]).toEqual([[0, 900], []])
    expect([pick(false, near - 0.1), pick(true, near - 0.1)]).toEqual([[], [0, 600]])
    expect([pick(false, further - 0.1), pick(true, further - 0.1)]).toEqual([[], [600, 300]])
    // Never more than a pixel, on any screen.
    for (const error of farErrors) expect(error * 1000 / farFrom(error, 1000)).toBeLessThan(1)
  })
})

it('lets go of the lists it was made from, and of scenery taken away', async () => {
  const { setFlagsFromString } = await import('node:v8'), { runInNewContext } = await import('node:vm')
  setFlagsFromString('--expose_gc')
  const gc = runInNewContext('gc') as () => void, geometry = makeGeometry(scene), paint = geometry.paint('gone', '#ffffff')
  const cut = () => {
    const mesh = geometry.surface('gone', [0, 60].map((x) => placed(eggData(3, 3, 3, 12), x, 0, 0)), paint), before = new WeakRef(mesh.getIndices()!)
    cutIntoCells(mesh)
    expect(placedCells(mesh)).toBeDefined()
    return { mesh, before }
  }
  const { mesh, before } = cut(), gone = (() => { const { mesh } = cut(); const ref = new WeakRef(mesh); mesh.dispose(); return ref })()
  for (let i = 0; i < 5; i++) {
    await new Promise((resolve) => { setTimeout(resolve, 10) })
    gc()
  }
  expect(mesh.getIndices()!.length).toBeGreaterThan(0)
  expect(before.deref() === undefined).toBe(true)
  expect(gone.deref() === undefined).toBe(true)
  mesh.dispose()
})

it('makes lighter shapes for the wide world, and only inside the call', () => {
  const make = () => [turnedData([[0, 0], [0.03, 0], [0.03, 1], [0, 1]], 20), loftData([[0, 0, 0, 0.03], [0, 1, 0, 0.03]], { sides: 12 }), eggData(0.1, 0.1, 0.1, 14)].map((shape) => shape.indices.length)
  const near = make(), far = forTheWorld(make)
  far.forEach((count, i) => expect(count).toBeLessThan(near[i] * 0.6))
  expect(make()).toEqual(near)
})
