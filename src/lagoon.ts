import { Engine } from '@babylonjs/core/Engines/engine'
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera'
import { Color4 } from '@babylonjs/core/Maths/math.color'
import { Vector3 } from '@babylonjs/core/Maths/math.vector'
import { Material } from '@babylonjs/core/Materials/material'
import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial'
import type { PBRMaterial } from '@babylonjs/core/Materials/PBR/pbrMaterial'
import { Mesh } from '@babylonjs/core/Meshes/mesh'
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData'
import { CreateBoxVertexData } from '@babylonjs/core/Meshes/Builders/boxBuilder'
import { Scene } from '@babylonjs/core/scene'
import { loadGlb } from './loadGlb'
import lagoonUrl from './assets/fishing/lagoon.glb?url'
import { lagoonShader } from './lagoonShader'

// A single right-handed 16 x 16 orthographic stage. The source GLB shares
// vertex buffers across materials, so only copy indexed corners of each part.
function lagoonGeometry() {
  const positions: number[] = []
  const normals: number[] = []
  const colors: number[] = []
  const indices: number[] = []
  function append(p: ArrayLike<number>, n: ArrayLike<number>, ids: ArrayLike<number>,
    r: number, g: number, b: number, joint: number, x = 0, y = 0, z = 0) {
    const used = new Map<number, number>()
    for (let i = 0; i < ids.length; i++) {
      const id = ids[i]
      let vertex = used.get(id)
      if (vertex === undefined) {
        vertex = positions.length / 3
        used.set(id, vertex)
        const j = id * 3
        positions.push(p[j] + x, p[j + 1] + y, p[j + 2] + z)
        normals.push(n[j], n[j + 1], n[j + 2])
        colors.push(r, g, b, joint)
      }
      indices.push(vertex)
    }
  }
  function build(scene: Scene, material: ShaderMaterial) {
    if (!indices.length) throw new Error('Empty lagoon geometry')
    const mesh = new Mesh('Lagoon actors', scene)
    const data = new VertexData()
    data.positions = positions
    data.normals = normals
    data.colors = colors
    data.indices = indices
    data.applyToMesh(mesh)
    mesh.material = material
    mesh.isPickable = false
    mesh.freezeWorldMatrix()
    return mesh
  }
  return { append, build }
}

export function blockSchool(scene: Scene, material: ShaderMaterial) {
  const batch = lagoonGeometry()
  function box(x: number, y: number, z: number, width: number, height: number, depth: number,
    r: number, g: number, b: number, joint = 0) {
    const data = CreateBoxVertexData({ width, height, depth })
    batch.append(data.positions!, data.normals!, data.indices!, r, g, b, joint, x, y, z)
  }
  for (let slot = 0; slot < 3; slot++) {
    const x = slot * 4
    const y = 0
    const warm = slot !== 0
    box(x, y, 0, 1.6, slot === 1 ? 1.4 : 1, 0.9, warm ? 1 : 0.04, slot === 1 ? 0.23 : 0.7, warm ? 0.06 : 0.9)
    box(x - 1, y, 0, 0.63, 0.42, 0.2, 1, 0.34, 0.04, 1)
    box(x - 1.2, y, 0, 0.3, 1, 0.25, 1, 0.34, 0.04, 1)
    box(x + 0.39, y + 0.09, 0.47, 0.35, 0.39, 0.12, 0.01, 0.02, 0.06)
    box(x + 0.45, y + 0.16, 0.55, 0.14, 0.14, 0.08, 1, 1, 1)
    if (slot === 0) for (const stripe of [-0.46, -0.12]) box(x + stripe, y, 0, 0.15, 1.03, 0.93, 0.01, 0.12, 0.44)
  }
  return batch.build(scene, material)
}

const joints: Record<string, number> = {
  tail: 1, fin: 2, lid: 3, spark: 4, hands: 5, arms: 6, eyes: 7, disco: 8, midnight: 9, pearl: 9,
}

export async function loadSchool(scene: Scene, material: ShaderMaterial, signal: AbortSignal) {
  const asset = await loadGlb(scene, lagoonUrl, signal)
  try {
    if (signal.aborted || scene.isDisposed) return null
    const batch = lagoonGeometry()
    for (const part of asset.meshes) {
      if (!part.getTotalVertices()) continue
      const surface = part.material as PBRMaterial
      const color = surface.albedoColor
      batch.append(part.getVerticesData('position')!, part.getVerticesData('normal')!, part.getIndices()!,
        color.r, color.g, color.b, joints[surface.name.split(' ')[0]] ?? 0)
    }
    const mesh = batch.build(scene, material)
    // Reuse the GLTF loader's winding convention in our right-handed scene.
    mesh.sideOrientation = Material.CounterClockWiseSideOrientation
    return mesh
  } finally {
    asset.dispose()
  }
}

export function configureLagoon(scene: Scene) {
  scene.detachControl()
  scene.useRightHandedSystem = true
  scene.clearColor = new Color4(0, 0, 0, 0)
  const camera = new FreeCamera('Lagoon camera', new Vector3(6, -6, 20), scene)
  camera.setTarget(new Vector3(6, -6, 0))
  camera.mode = FreeCamera.ORTHOGRAPHIC_CAMERA
  camera.orthoLeft = camera.orthoBottom = -8
  camera.orthoRight = camera.orthoTop = 8
  scene.activeCamera = camera
  const material = new ShaderMaterial('Sunset lacquer', scene, lagoonShader, {
    attributes: ['position', 'normal', 'color'], uniforms: ['worldViewProjection', 'clock', 'night', 'struggle'],
  })
  return material
}

export function createLagoon() {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 512
  const engine = new Engine(canvas, true, {
    adaptToDeviceRatio: false, alpha: true, preserveDrawingBuffer: true, canvasTabIndex: -1,
    powerPreference: 'low-power', premultipliedAlpha: true, stencil: false, loseContextOnDispose: true,
  })
  try {
    engine.setSize(512, 512)
    const scene = new Scene(engine)
    const material = configureLagoon(scene)
    const abort = new AbortController()
    const pass = {
      canvas, scene, material, mesh: blockSchool(scene, material), loaded: false, ready: false,
      lost: false, updated: -Infinity, night: false, struggle: false,
      dispose() {
        abort.abort()
        scene.dispose()
        engine.dispose()
      },
    }
    engine.onContextLostObservable.add(() => { pass.lost = true })
    engine.onContextRestoredObservable.add(() => { pass.lost = false; pass.updated = -Infinity })
    void loadSchool(scene, material, abort.signal).then(mesh => {
      if (!mesh || abort.signal.aborted) return
      pass.mesh.dispose()
      pass.mesh = mesh
      pass.loaded = true
      pass.updated = -Infinity
    }).catch(() => { /* Keep the procedural school and Canvas items. */ })
    return pass
  } catch (error) {
    engine.dispose()
    throw error
  }
}

export type Lagoon = ReturnType<typeof createLagoon>
