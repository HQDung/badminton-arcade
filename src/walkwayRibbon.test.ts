import { phoViewLayer } from './phoView.hot'
// @vitest-environment happy-dom
import { expect, it, vi } from 'vitest'
import { NullEngine } from '@babylonjs/core/Engines/nullEngine'
import { Scene } from '@babylonjs/core/scene'
import { DirectionalLight } from '@babylonjs/core/Lights/directionalLight'
import { Vector3 } from '@babylonjs/core/Maths/math.vector'
import { VertexBuffer } from '@babylonjs/core/Buffers/buffer'
import { DynamicTexture } from '@babylonjs/core/Materials/Textures/dynamicTexture'
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial'
import type { Mesh } from '@babylonjs/core/Meshes/mesh'
import { makeGeometry } from './geometry'
import { loadGlb } from './loadGlb'
import { buildWalkway } from './walkway'

const batchControl = vi.hoisted(() => ({ enabled: true, forwarded: [] as unknown[], boxes: 0 }))

vi.mock('./city', async (importOriginal) => {
  const actual = await importOriginal<typeof import('./city')>()
  const makeCity: typeof actual.makeCity = (scene, geometry, block, onSeaSurfaceAlpha, blockBatch, createItem) => {
    const forwarded = batchControl.enabled ? blockBatch : undefined
    batchControl.forwarded.push(forwarded)
    const counted: typeof block = (...args) => {
      if (!args[7]) batchControl.boxes++
      return block(...args)
    }
    return actual.makeCity(scene, geometry, counted, onSeaSurfaceAlpha, forwarded, createItem)
  }
  return { ...actual, makeCity }
})

// Asset downloads stay out of this test: a never-settling loadGlb keeps the
// build synchronous and identical on every machine, with no network and no
// rejection noise, while both ribbon paths still run their real merge step.
vi.mock('./loadGlb', () => ({ loadGlb: vi.fn(() => new Promise(() => {})) }))

const kinds = [VertexBuffer.PositionKind, VertexBuffer.NormalKind, VertexBuffer.UVKind, VertexBuffer.UV2Kind, VertexBuffer.ColorKind]

type MeshSnapshot = {
  name: string
  material: string
  enabled: boolean
  visible: boolean
  layerMask: number
  pickable: boolean
  receiveShadows: boolean
  vertices: number
  indexCount: number
  buffers: (number[] | null)[]
  indices: number[] | null
}

function snapshot(scene: Scene) {
  // Transient concert overlays do not participate in static scenery batching.
  const scenery = scene.meshes.filter(mesh => mesh.name !== "concert potato confetti") as Mesh[]
  const meshes: MeshSnapshot[] = scenery.map((mesh) => {
    const indices = mesh.getIndices()
    return {
      name: mesh.name,
      material: mesh.material?.name ?? '',
      enabled: mesh.isEnabled(),
      visible: mesh.isVisible,
      layerMask: mesh.layerMask,
      pickable: mesh.isPickable,
      receiveShadows: mesh.receiveShadows,
      vertices: mesh.getTotalVertices(),
      indexCount: mesh.getTotalIndices(),
      buffers: kinds.map((kind) => {
        const data = mesh.getVerticesData(kind)
        return data ? Array.from(data) : null
      }),
      indices: indices ? Array.from(indices) : null,
    }
  })
  return {
    meshes,
    materials: scene.materials.map((material) => material.name),
    vertices: meshes.reduce((sum, mesh) => sum + mesh.vertices, 0),
    indices: meshes.reduce((sum, mesh) => sum + mesh.indexCount, 0),
    materialCount: new Set(meshes.map((mesh) => mesh.material).filter((name) => name.length > 0)).size,
  }
}

type SceneSnapshot = ReturnType<typeof snapshot>

function arrayDifference(actual: number[] | null, expected: number[] | null, near = 1e-4) {
  if (actual === null || expected === null) return actual === expected ? undefined : 'null mismatch'
  if (actual.length !== expected.length) return `length ${actual.length} !== ${expected.length}`
  for (let i = 0; i < actual.length; i++) {
    // The two ways round sums in a different order: a tenth of a millimetre is the same place.
    // `near` is wider for the way a face looks, worked out from places already kept in four bytes: 0.0014 at most (0.08 of a degree) when measured.
    if (!Object.is(actual[i], expected[i]) && !(Math.abs(actual[i] - expected[i]) < near)) return `index ${i}: ${actual[i]} !== ${expected[i]}`
  }
  return undefined
}

function geometryDifferences(actual: SceneSnapshot, expected: SceneSnapshot) {
  const differences: string[] = []
  const add = (message: string) => { differences.push(message) }
  for (const key of ['vertices', 'indices', 'materialCount'] as const) {
    if (!Object.is(actual[key], expected[key])) add(`${key}: ${actual[key]} !== ${expected[key]}`)
  }
  if (actual.materials.join('\n') !== expected.materials.join('\n')) add('scene material order differs')
  if (actual.meshes.length !== expected.meshes.length) {
    add(`mesh count ${actual.meshes.length} !== ${expected.meshes.length}`)
    return differences
  }
  for (let i = 0; i < actual.meshes.length && differences.length < 20; i++) {
    const a = actual.meshes[i]
    const b = expected.meshes[i]
    for (const key of ['name', 'material', 'enabled', 'visible', 'layerMask', 'pickable', 'receiveShadows', 'vertices', 'indexCount'] as const) {
      if (!Object.is(a[key], b[key])) add(`mesh ${i} ${key}: ${a[key]} !== ${b[key]}`)
    }
    for (let k = 0; k < kinds.length; k++) {
      const difference = arrayDifference(a.buffers[k], b.buffers[k], kinds[k] === VertexBuffer.NormalKind ? 2e-3 : undefined)
      if (difference) add(`mesh ${i} ${a.name} ${kinds[k]}: ${difference}`)
    }
    const difference = arrayDifference(a.indices, b.indices)
    if (difference) add(`mesh ${i} ${a.name} indices: ${difference}`)
  }
  return differences
}

function stubCanvas() {
  const context = new Proxy({} as Record<string, unknown>, {
    get(_target, prop) {
      if (prop === 'measureText') return () => ({ width: 100 })
      if (prop === 'getImageData') return () => ({ data: new Uint8ClampedArray(4) })
      if (prop === 'createLinearGradient' || prop === 'createRadialGradient' || prop === 'createPattern') return () => ({ addColorStop() {} })
      if (prop === 'canvas') return { width: 256, height: 256 }
      return () => undefined
    },
    set: () => true,
  })
  const proto = (globalThis as unknown as { HTMLCanvasElement: { prototype: Record<string, unknown> } }).HTMLCanvasElement.prototype
  const originalGetContext = proto.getContext
  const originalToDataURL = proto.toDataURL
  proto.getContext = () => context
  proto.toDataURL = () => ''
  vi.stubGlobal('OffscreenCanvas', class {
    width = 256
    height = 256
    getContext() { return context }
    toDataURL() { return '' }
  })
  return () => {
    proto.getContext = originalGetContext
    proto.toDataURL = originalToDataURL
    vi.unstubAllGlobals()
  }
}

function build(initialBlockMaterialDirtyMechanism = false, check?: (scene: Scene) => void) {
  const engine = new NullEngine()
  const scene = new Scene(engine)
  scene.useRightHandedSystem = true
  scene.blockMaterialDirtyMechanism = initialBlockMaterialDirtyMechanism
  try {
    const geometry = makeGeometry(scene)
    const light = new DirectionalLight('sun', new Vector3(-0.4, -1, -0.3), scene)
    buildWalkway(scene, geometry, light, () => {}).cemetery.raise()
    check?.(scene)
    expect(scene.blockMaterialDirtyMechanism).toBe(initialBlockMaterialDirtyMechanism)
    return snapshot(scene)
  } finally {
    scene.dispose()
    engine.dispose()
  }
}

it('requests both race models once, only after the first frame', () => {
  const restoreCanvas = stubCanvas()
  try {
    vi.mocked(loadGlb).mockClear()
    build(false, scene => {
      const requests = () => vi.mocked(loadGlb).mock.calls.map(([, url]) => url).filter(url => url.includes('kart-'))
      expect(requests()).toEqual([])
      scene.onAfterRenderObservable.notifyObservers(scene)
      expect(requests().sort()).toEqual([expect.stringContaining('kart-items'), expect.stringContaining('kart-racers')])
      scene.onAfterRenderObservable.notifyObservers(scene)
      expect(requests()).toHaveLength(2)
    })
  } finally {
    restoreCanvas()
  }
})

it('matches every merged vertex buffer and index with and without blockBatch', () => {
  const restoreCanvas = stubCanvas()
  batchControl.forwarded.length = 0
  try {
    batchControl.enabled = false
    const legacy = build()
    batchControl.enabled = true
    batchControl.boxes = 0
    const batched = build()
    expect(batchControl.forwarded).toHaveLength(2)
    expect(batchControl.forwarded[0]).toBeUndefined()
    expect(Array.isArray(batchControl.forwarded[1])).toBe(true)
    // Pin the street budget after Neon Sync removed the eight race-only coastal groves,
    // PR #174 added the front push rims (6 racers + ghost: +7 meshes, +2023 verts, +12138 indices),
    // 2026-12-30 added 34 more people and animals to be bitten (+96 meshes, +151543 verts, +831162 indices as counted here; 82 share geometry, 9 more draw calls on the plaza),
    // and the moored ship badminton court was removed (-1 mesh, -706 verts, -1870 indices).
    // City jump ramp 0 adds exactly one mesh, 72 vertices and 108 indices.
    // The fishing gate and text are separate meshes/materials; the new sign replaces the hanging fish and chains.
    // Both render paths still compare every mesh, including the separate Phở service layer.
    const street = batched.meshes.filter(({ layerMask }) => layerMask !== phoViewLayer)
    expect(street.some(({ name }) => name === 'moored ship net')).toBe(false)
    const ramps = street.filter(({ name }) => name === 'jump ramp 0')
    expect(ramps).toHaveLength(1)
    expect({ vertices: ramps[0].vertices, indices: ramps[0].indexCount }).toEqual({ vertices: 72, indices: 108 })
    expect({
      meshes: street.length,
      vertices: street.reduce((sum, mesh) => sum + mesh.vertices, 0),
      indices: street.reduce((sum, mesh) => sum + mesh.indexCount, 0),
      materials: new Set(street.map(({ material }) => material).filter(Boolean)).size,
    }).toEqual({ meshes: 1389, vertices: 2921590, indices: 12396486, materials: 198 })
    expect(batchControl.boxes).toBeLessThan(1000)
    expect(geometryDifferences(batched, legacy)).toEqual([])
  } finally {
    restoreCanvas()
  }
}, 90_000)

it('restores the caller material dirty setting after building', () => {
  const restoreCanvas = stubCanvas()
  batchControl.enabled = true
  batchControl.forwarded.length = 0
  try {
    build(true)
  } finally {
    restoreCanvas()
  }
}, 90_000)


it('builds the fishing sign, updates its language, and disposes its texture', async () => {
  const restoreCanvas = stubCanvas()
  const originalLang = document.documentElement.lang
  const engine = new NullEngine()
  const scene = new Scene(engine)
  const draw = vi.spyOn(DynamicTexture.prototype, 'drawText')
  try {
    document.documentElement.lang = 'en'
    scene.useRightHandedSystem = true
    buildWalkway(scene, makeGeometry(scene), new DirectionalLight('sun', new Vector3(-0.4, -1, -0.3), scene), () => {})
    const gate = scene.getMeshByName('fishing gate and sign')!
    const sign = scene.getMeshByName('fishing gate text')!
    expect(gate.getTotalVertices()).toBeGreaterThan(0)
    expect(sign.getTotalVertices()).toBe(4)
    expect(gate.isPickable).toBe(false)
    expect(sign.isPickable).toBe(false)
    const texture = (sign.material as StandardMaterial).emissiveTexture as DynamicTexture
    expect(texture).toBeInstanceOf(DynamicTexture)
    await vi.waitFor(() => expect(draw.mock.calls.some(args => args[0] === 'Fishing')).toBe(true))
    document.documentElement.lang = 'vi'
    await vi.waitFor(() => expect(draw.mock.calls.some(args => args[0] === 'Câu cá')).toBe(true))
    const dispose = vi.spyOn(texture, 'dispose')
    scene.dispose()
    expect(dispose).toHaveBeenCalled()
    const calls = draw.mock.calls.length
    document.documentElement.lang = 'en'
    await new Promise(resolve => setTimeout(resolve, 0))
    expect(draw).toHaveBeenCalledTimes(calls)
  } finally {
    scene.dispose()
    engine.dispose()
    document.documentElement.lang = originalLang
    draw.mockRestore()
    restoreCanvas()
  }
}, 90_000)
