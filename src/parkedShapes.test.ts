import { afterEach, beforeEach, expect, test } from 'vitest'
import { NullEngine } from '@babylonjs/core/Engines/nullEngine'
import { Scene } from '@babylonjs/core/scene'
import { Mesh } from '@babylonjs/core/Meshes/mesh'
import type { DataBuffer } from '@babylonjs/core/Buffers/dataBuffer'
import { parkShapes } from './parkedShapes'
import './packedGeometry'

// A card that keeps what it is given, as the real one does, and can be read again.
type Bytes = { bytes: Uint8Array }
let engine: NullEngine, scene: Scene, reads = 0, parked: ReturnType<typeof parkShapes>
const count = 12_000
const inside = (owner: object, key: string) => Object.getOwnPropertyDescriptor(owner, key)!
const geometryOf = (mesh: Mesh) => mesh.geometry as unknown as { _indices: ArrayLike<number>; _vertexBuffers: Record<string, { _buffer: { _data: Float32Array } }> }

beforeEach(() => {
  reads = 0
  engine = new NullEngine()
  let bound: Bytes | null = null
  const store = (data: ArrayLike<number> | ArrayBufferView, wide: boolean) => {
    const list = ArrayBuffer.isView(data) ? data : new Float32Array(data as ArrayLike<number>)
    const resource: Bytes = { bytes: new Uint8Array(list.buffer.slice(list.byteOffset, list.byteOffset + list.byteLength) as ArrayBuffer) }
    return { references: 1, is32Bits: wide, underlyingResource: resource, uniqueId: 0, capacity: 0 } as unknown as DataBuffer
  }
  Object.assign(engine, {
    _gl: {
      COPY_READ_BUFFER: 1,
      bindBuffer(_: number, buffer: Bytes | null) { bound = buffer },
      getBufferSubData(_: number, from: number, into: ArrayBufferView) {
        reads++
        new Uint8Array(into.buffer).set(bound!.bytes.subarray(from, from + into.byteLength))
      },
    },
    createVertexBuffer: (data: Float32Array) => store(data, false),
    createIndexBuffer: (data: Uint16Array | Uint32Array) => {
      const wide = data.some((index) => index > 65_535)
      return store(wide ? new Uint32Array(data) : new Uint16Array(data), wide)
    },
  })
  Object.defineProperty(engine, 'webGLVersion', { value: 2 })
  scene = new Scene(engine)
})
afterEach(() => { parked?.stop(); scene.dispose(); engine.dispose() })

function shape(corners = count) {
  const mesh = new Mesh('shape', scene)
  mesh.setVerticesData('position', Float32Array.from({ length: corners * 3 }, (_, i) => i * 0.5))
  mesh.setIndices(Uint32Array.from({ length: corners * 3 }, (_, i) => i % corners))
  return mesh
}
function parkAll() {
  parked = parkShapes(scene)
  while (parked.rest()) { /* the next slice */ }
}

test('moves big shapes out and gives them back exactly when somebody reads them', () => {
  const mesh = shape(), positions = Array.from(mesh.getVerticesData('position')!), indices = Array.from(mesh.getIndices()!)
  parkAll()
  const geometry = geometryOf(mesh)
  expect(inside(geometry, '_indices').get).toBeTypeOf('function')
  expect(inside(geometry._vertexBuffers.position._buffer, '_data').get).toBeTypeOf('function')
  expect(mesh.getTotalIndices()).toBe(indices.length)
  expect(reads).toBe(0)
  expect(Array.from(mesh.getVerticesData('position')!)).toEqual(positions)
  expect(Array.from(mesh.getIndices()!)).toEqual(indices)
  expect(reads).toBe(2)
  // Whoever read it once will read it again: it stays, and costs nothing more.
  while (parked.rest()) { /* another round */ }
  mesh.getVerticesData('position')
  expect(reads).toBe(2)
})

test('reads corners that need four bytes as well', () => {
  const mesh = shape(70_000), indices = Array.from(mesh.getIndices()!)
  parkAll()
  expect(Array.from(mesh.getIndices()!)).toEqual(indices)
})

test('moves a little at a time', () => {
  for (let i = 0; i < 6; i++) shape(40_000)
  parked = parkShapes(scene)
  const out = () => scene.geometries.filter((one) => inside(one, '_indices').get).length
  expect(parked.rest()).toBe(true)
  expect(out()).toBe(1)
})

test('leaves small shapes and those that change alone', () => {
  const small = shape(30), moving = new Mesh('moving', scene)
  moving.setVerticesData('position', new Float32Array(count * 3), true)
  parkAll()
  expect(inside(geometryOf(small)._vertexBuffers.position._buffer, '_data').get).toBeUndefined()
  expect(inside(geometryOf(moving)._vertexBuffers.position._buffer, '_data').get).toBeUndefined()
})

test('brings every shape back before the world is built anew after the graphics were lost', async () => {
  const mesh = shape(), positions = Array.from(mesh.getVerticesData('position')!), indices = Array.from(mesh.getIndices()!)
  parkAll()
  const own = engine as unknown as { _restoreEngineAfterContextLost(init: () => unknown): void }
  engine.onContextLostObservable.notifyObservers(engine)
  expect(parked.rest()).toBe(false)
  let had: { positions: number[]; indices: number[] } | undefined
  await new Promise<void>((done) => own._restoreEngineAfterContextLost(() => {
    const geometry = geometryOf(mesh)
    had = { positions: Array.from(geometry._vertexBuffers.position._buffer._data), indices: Array.from(geometry._indices) }
    done()
  }))
  expect(had).toEqual({ positions, indices })
  expect(reads).toBe(0)
})
