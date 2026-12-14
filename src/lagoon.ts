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
import { voyageColumn } from './lagoon.hot'
import voyageUrl from './assets/fishing/voyage.glb?url'
import { cells } from './assets/fishing/voyage.json'
import type { FishingRun } from './fishing.hot'
import lagoonUrl from './assets/fishing/lagoon.glb?url'
import { lagoonShader } from './lagoonShader'

// A right-handed 16 x 20 orthographic stage. The source GLB shares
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
  tail: 1, fin: 2, lid: 3, spark: 4, hands: 5, arms: 6, eyes: 7, disco: 8, midnight: 9, pearl: 9, wing: 10, pincer: 11,
}

export async function loadSchool(scene: Scene, material: ShaderMaterial, signal: AbortSignal, url = lagoonUrl) {
  const asset = await loadGlb(scene, url, signal)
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

// Separate shared material indices once. Reuse the fifth row for the current
// species, boss, tool and the jelly hazard. The original 16 cells stay intact.
export async function loadVoyage(scene: Scene, material: ShaderMaterial, signal: AbortSignal) {
  const asset = await loadGlb(scene, voyageUrl, signal)
  try {
    if (signal.aborted || scene.isDisposed) return null
    const batches = cells.map(() => lagoonGeometry())
    for (const part of asset.meshes) {
      if (!part.getTotalVertices()) continue
      const surface = part.material as PBRMaterial
      const { r, g, b } = surface.albedoColor
      const joint = joints[surface.name.split(' ')[0]] ?? 0
      const positions = part.getVerticesData('position')!
      const normals = part.getVerticesData('normal')!
      const groups = new Map<number, number[]>()
      const indices = part.getIndices()!
      let first = -1
      for (let i = 0; i < indices.length; i++) {
        const index = indices[i]
        const cell = Math.round(positions[index * 3] / 4) - Math.round(positions[index * 3 + 1] / 4) * 4
        if (i % 3 === 0) first = cell
        else if (cell !== first) throw new Error('Triangle crosses a Forma cell')
        let group = groups.get(cell)
        if (!group) groups.set(cell, group = [])
        group.push(index)
      }
      for (const [cell, indices] of groups) {
        batches[cell].append(positions, normals, indices, r, g, b, joint, -4 * (cell % 4), 4 * Math.floor(cell / 4))
      }
    }
    const models = new Map<string, Mesh>()
    batches.forEach((batch, i) => {
      const mesh = batch.build(scene, material)
      mesh.name = cells[i]
      mesh.sideOrientation = Material.CounterClockWiseSideOrientation
      mesh.setEnabled(false)
      models.set(mesh.name, mesh)
    })
    return models
  } finally {
    asset.dispose()
  }
}

export function selectVoyage(models: Map<string, Mesh>, run: FishingRun) {
  for (const mesh of models.values()) mesh.setEnabled(false)
  if (!run.voyage) return
  for (const fish of run.fish) {
    const name = fish.tool ?? fish.species
    const mesh = name && models.get(name)
    if (!mesh || mesh.isEnabled()) continue
    mesh.unfreezeWorldMatrix()
    mesh.position.set(voyageColumn(fish) * 4, -16, 0)
    mesh.freezeWorldMatrix()
    mesh.setEnabled(true)
  }
}

export function configureLagoon(scene: Scene) {
  scene.detachControl()
  scene.useRightHandedSystem = true
  scene.clearColor = new Color4(0, 0, 0, 0)
  const camera = new FreeCamera('Lagoon camera', new Vector3(6, -6, 20), scene)
  camera.setTarget(new Vector3(6, -6, 0))
  camera.mode = FreeCamera.ORTHOGRAPHIC_CAMERA
  camera.orthoLeft = -8
  camera.orthoBottom = -12
  camera.orthoRight = camera.orthoTop = 8
  scene.activeCamera = camera
  const material = new ShaderMaterial('Sunset lacquer', scene, lagoonShader, {
    attributes: ['position', 'normal', 'color'], uniforms: ['worldViewProjection', 'world', 'clock', 'night', 'struggle', 'clampClaws', 'tailFlick'],
  })
  return material
}

// Bake the gear once on the existing context, outside the fish render loop.
export async function gearAtlas(pass: Lagoon, signal: AbortSignal) {
  const scene = new Scene(pass.scene.getEngine())
  try {
    const material = configureLagoon(scene)
    const { default: url } = await import('./assets/fishing/charms.glb?url')
    if (signal.aborted) return
    let mesh = await loadSchool(scene, material, signal, url).catch(() => null)
    if (signal.aborted) return
    if (!mesh) {
      const batch = lagoonGeometry()
      for (let i = 0; i < 31; i++) {
        const rod = i === 9 || i === 10 || i >= 27
        const box = CreateBoxVertexData({ width: rod ? 3.4 : 1.6, height: rod ? 0.3 : 1.6, depth: 0.5 })
        batch.append(box.positions!, box.normals!, box.indices!, 1, 0.6, 0.1, 0, i % 4 * 4, -Math.floor(i / 4) * 4)
      }
      mesh = batch.build(scene, material)
    }
    await material.forceCompilationAsync(mesh)
    if (signal.aborted) return
    scene.render(false)
    const atlas = document.createElement('canvas')
    atlas.width = 512
    atlas.height = 1024
    const ctx = atlas.getContext('2d')!
    ctx.drawImage(pass.canvas, 0, 0)
    // The first pass covers five rows. Shift the orthographic window for the last three.
    scene.activeCamera!.orthoTop = -12
    scene.activeCamera!.orthoBottom = -32
    scene.render(false)
    ctx.drawImage(pass.canvas, 0, 640)
    pass.updated = -Infinity
    pass.scene.render(false)
    return atlas
  } finally {
    scene.dispose()
  }
}

export function createLagoon() {
  const canvas = document.createElement('canvas')
  canvas.width = 512
  canvas.height = 640
  const engine = new Engine(canvas, true, {
    adaptToDeviceRatio: false, alpha: true, preserveDrawingBuffer: true, canvasTabIndex: -1,
    powerPreference: 'low-power', premultipliedAlpha: true, stencil: false, loseContextOnDispose: true,
  })
  try {
    engine.setSize(512, 640)
    const scene = new Scene(engine)
    const material = configureLagoon(scene)
    const abort = new AbortController()
    let models: Map<string, Mesh> | null = null
    let loading = false
    let current: FishingRun
    const pass = {
      atlas: undefined as HTMLCanvasElement | undefined,
      voyage: null as FishingRun | null,
      select(run: FishingRun) {
        current = run
        pass.voyage = null
        pass.updated = -Infinity
        if (models) {
          selectVoyage(models, run)
          if (run.voyage) pass.voyage = run
        } else if (run.voyage && !loading) {
          loading = true
          void loadVoyage(scene, material, abort.signal).then(result => {
            if (!result || abort.signal.aborted) return
            models = result
            pass.select(current)
          }).catch(() => { loading = false })
        }
      },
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
