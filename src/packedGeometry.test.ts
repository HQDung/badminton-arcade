import { expect, it } from 'vitest'
import { NullEngine } from '@babylonjs/core/Engines/nullEngine'
import type { Mesh } from '@babylonjs/core/Meshes/mesh'
import { Scene } from '@babylonjs/core/scene'
import { makeGeometry } from './geometry'
import { packBytes, packIndices } from './packedGeometry'
import { eggData } from './roundShapes'

// A phone closed the page for want of memory: the city was kept as plain lists, at eight bytes a number.
it('keeps no shape as a plain list of numbers', () => {
  const engine = new NullEngine(), scene = new Scene(engine), geometry = makeGeometry(scene), paint = geometry.paint('p', '#ffffff'), shape = eggData(1, 1, 1)
  geometry.box('box', 0, 0, 0, 1, 1, 1, paint)
  geometry.item('item', [{ hex: '#ff8800', shape }], 0, 0, 0, paint)
  geometry.soft('soft', 0, 0, 0, 1, 1, 1, paint)
  geometry.ball('ball', 0, 0, 0, 1, 1, 1, paint)
  for (const mesh of scene.meshes as Mesh[]) {
    for (const kind of mesh.getVerticesDataKinds()) expect(mesh.getVerticesData(kind), `${mesh.name} ${kind}`).toBeInstanceOf(Float32Array)
    expect(mesh.getIndices(), mesh.name).toBeInstanceOf(Uint16Array)
  }
  const item = scene.getMeshByName('item')!
  expect([...item.getIndices()!]).toEqual(shape.indices)
  expect([...item.getVerticesData('position')!]).toEqual([...Float32Array.from(shape.positions)])
  // Colours come back as they were given, from a byte each.
  expect(item.getVertexBuffer('color')!.getData()).toBeInstanceOf(Uint8Array)
  const colors = item.getVerticesData('color')!
  expect(colors).toHaveLength(item.getTotalVertices() * 4)
  for (const [i, value] of [1, 0x88 / 255, 0, 1].entries()) expect(colors[colors.length - 4 + i]).toBeCloseTo(value, 6)
  engine.dispose()
})

it('packs a colour only when it stays exactly the same', () => {
  expect(packBytes([1, 0x88 / 255, 0, 1])).toEqual(Uint8Array.of(255, 0x88, 0, 255))
  expect(packBytes([0.5, 0, 0, 1])).toBeNull()
  expect(packBytes([1.2, 0, 0, 1])).toBeNull()
  expect(packBytes([NaN, 0, 0, 1])).toBeNull()
})

it('takes four bytes for a corner only where two are too few', () => {
  expect(packIndices([0, 1, 65534])).toBeInstanceOf(Uint16Array)
  expect(packIndices([0, 1, 65535])).toBeInstanceOf(Uint32Array)
  expect([...packIndices([0, 70000, 3])]).toEqual([0, 70000, 3])
})
