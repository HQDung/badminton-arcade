import { bakeCabinV7 } from '../art/cabinV7'
import { Engine } from '@babylonjs/core/Engines/engine'
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera'
import { Color4 } from '@babylonjs/core/Maths/math.color'
import { Vector3 } from '@babylonjs/core/Maths/math.vector'
import { Material } from '@babylonjs/core/Materials/material'
import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial'
import type { PBRMaterial } from '@babylonjs/core/Materials/PBR/pbrMaterial'
import { Mesh } from '@babylonjs/core/Meshes/mesh'
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData'
import { Scene } from '@babylonjs/core/scene'
import { createFishRigRuntime, resolveFishRig, type FishRigRuntime, type FishRigTable, type RigPrimitive } from './fishRig'
import { fetchGlb, loadGlb } from '../../../../loadGlb'
import { eggData, loftData, rodData, type Shape } from '../../../../roundShapes'
import { voyageColumn } from './lagoon.hot'
import voyageUrl from '../../../../assets/fishing/soft/voyage.glb.gz?url'
import { cells } from '../../../../assets/fishing/voyage.json'
import type { FishingRun } from '../../gameplay/fishing.hot'
import lagoonUrl from '../../../../assets/fishing/soft/lagoon.glb.gz?url'
import { lagoonShader } from './lagoonShader'
import { gearAtlasCols, gearAtlasHeight, gearAtlasWidth, gearCellRows, gearCellPx, gearFxFishCell, gearFxRow } from '../gearAtlas'

// A right-handed 16 x 20 orthographic stage. The source GLB shares
// vertex buffers across materials, so only copy indexed corners of each part.
function lagoonGeometry() {
  const positions: number[] = []
  const normals: number[] = []
  const colors: number[] = []
  const indices: number[] = []
  const segments: number[] = []
  function append(p: ArrayLike<number>, n: ArrayLike<number>, ids: ArrayLike<number>,
    r: number, g: number, b: number, joint: number | ((id: number) => number), x = 0, y = 0, z = 0, assignment?: readonly number[]) {
    const used = new Map<number, number>()
    for (let i = 0; i < ids.length; i++) {
      const id = ids[i]
      const segment=assignment?.[Math.floor(i/3)] ?? 0
      const key=id*48+segment
      let vertex = used.get(key)
      if (vertex === undefined) {
        vertex = positions.length / 3
        used.set(key, vertex)
        segments.push(segment)
        const j = id * 3
        positions.push(p[j] + x, p[j + 1] + y, p[j + 2] + z)
        normals.push(n[j], n[j + 1], n[j + 2])
        colors.push(r, g, b, typeof joint === 'function' ? joint(id) : joint)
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
    mesh.setVerticesData('fishSegment', segments, false, 1)
    mesh.material = material
    mesh.isPickable = false
    mesh.freezeWorldMatrix()
    return mesh
  }
  return { append, build }
}

/** Three simple fish for the moment before the models arrive. */
export function blockSchool(scene: Scene, material: ShaderMaterial) {
  const batch = lagoonGeometry()
  const add = (shape: Shape, x: number, y: number, z: number, r: number, g: number, b: number, joint = 0) =>
    batch.append(shape.positions, shape.normals, shape.indices, r, g, b, joint, x, y, z)
  for (let slot = 0; slot < 3; slot++) {
    const x = slot * 4, warm = slot !== 0, tall = slot === 1 ? 0.72 : 0.5
    const body = loftData([[-0.84, 0, 0, 0.1, 0.12], [-0.5, 0, 0, 0.28, tall * 0.62], [0, 0, 0, 0.44, tall], [0.44, 0, 0, 0.4, tall * 0.88], [0.78, 0, 0, 0.18, tall * 0.4]], { sides: 18, smooth: 4 })
    add(body, x, 0, 0, warm ? 1 : 0.04, slot === 1 ? 0.23 : 0.7, warm ? 0.06 : 0.9)
    for (const side of [-1, 1]) add(loftData([[-0.72, 0, 0, 0.08, 0.1], [-1.02, side * 0.24, 0, 0.09, 0.16], [-1.3, side * 0.52, 0, 0.05, 0.08]], { sides: 10, smooth: 3 }), x, 0, 0, 1, 0.34, 0.04, 1)
    add(eggData(0.35, 0.4, 0.14), x + 0.39, 0.09, 0.41, 0.01, 0.02, 0.06)
    add(eggData(0.13, 0.14, 0.06), x + 0.45, 0.17, 0.48, 1, 1, 1)
    if (slot === 0) for (const stripe of [-0.42, -0.1]) add(eggData(0.13, stripe < -0.2 ? 0.82 : 1.02, stripe < -0.2 ? 0.74 : 0.9), x + stripe, 0, 0, 0.01, 0.12, 0.44)
  }
  return batch.build(scene, material)
}

const joints: Record<string, number> = {
  tail: 1, fin: 2, lid: 3, spark: 4, hands: 5, arms: 6, eyes: 7, disco: 8, midnight: 9, pearl: 9, wing: 10, pincer: 11, valve: 12,
}

function coordKey(p: ArrayLike<number>, id: number) {
  const j = id * 3
  return `${Math.round(p[j] * 1e5)},${Math.round(p[j + 1] * 1e5)},${Math.round(p[j + 2] * 1e5)}`
}

// Group cell 61 tentacles by connected components sorted by root X into 4 left-to-right pairs (16..19).
function mapKrakenArmPairs(asset: Awaited<ReturnType<typeof loadGlb>>) {
  const adj = new Map<string, Set<string>>()
  const xByKey = new Map<string, { sum: number; count: number }>()
  const cx = 4 * (61 % 4)
  const cy = -4 * Math.floor(61 / 4)
  for (const part of asset.meshes) {
    if (!part.getTotalVertices()) continue
    const surface = part.material as PBRMaterial
    if (!surface.name.startsWith('arms')) continue
    const pos = part.getVerticesData('position')!
    const ids = part.getIndices()!
    for (let i = 0; i < ids.length; i += 3) {
      const a = ids[i], b = ids[i + 1], c = ids[i + 2]
      const cellA = Math.round(pos[a * 3] / 4) - Math.round(pos[a * 3 + 1] / 4) * 4
      if (cellA !== 61) continue
      const ks = [coordKey(pos, a), coordKey(pos, b), coordKey(pos, c)]
      const vs = [a, b, c]
      for (let u = 0; u < 3; u++) {
        let set = adj.get(ks[u])
        if (!set) adj.set(ks[u], set = new Set())
        for (let w = 0; w < 3; w++) if (u !== w) set.add(ks[w])
        const localY = pos[vs[u] * 3 + 1] - cy
        if (Math.abs(localY + 0.12) < 0.25) {
          const entry = xByKey.get(ks[u]) ?? { sum: 0, count: 0 }
          entry.sum += pos[vs[u] * 3] - cx
          entry.count++
          xByKey.set(ks[u], entry)
        }
      }
    }
  }
  const compOf = new Map<string, number>()
  const comps: { rootX: number; id: number }[] = []
  for (const start of adj.keys()) {
    if (compOf.has(start)) continue
    const id = comps.length
    const queue = [start]
    compOf.set(start, id)
    let sum = 0, count = 0
    for (let head = 0; head < queue.length; head++) {
      const cur = queue[head]
      const rx = xByKey.get(cur)
      if (rx) { sum += rx.sum; count += rx.count }
      for (const next of adj.get(cur) ?? []) {
        if (!compOf.has(next)) {
          compOf.set(next, id)
          queue.push(next)
        }
      }
    }
    comps.push({ rootX: count ? sum / count : 0, id })
  }
  comps.sort((a, b) => a.rootX - b.rootX)
  const pairOfComp = new Map<number, number>()
  comps.forEach((c, rank) => pairOfComp.set(c.id, 16 + Math.min(3, Math.floor(rank / 2))))
  const keyToPair = new Map<string, number>()
  for (const [key, cid] of compOf) keyToPair.set(key, pairOfComp.get(cid) ?? 6)
  return keyToPair
}

export async function loadSchool(scene: Scene, material: ShaderMaterial, signal: AbortSignal, url = lagoonUrl, rigSource?: {table:FishRigTable;forma:string}) {
  const bytes=rigSource ? await fetchGlb(url,signal) : undefined
  const asset = await loadGlb(scene, url, signal, bytes)
  try {
    if (signal.aborted || scene.isDisposed) return null
    const batch = lagoonGeometry()
    const primitives:RigPrimitive[]=[]
    const keys=new Map<Mesh,string>()
    for (const part of asset.meshes) {
      if (!part.getTotalVertices()) continue
      const pointers=part._internalMetadata?.gltf?.pointers as string[] | undefined
      const pointer=pointers?.find(p=>/^\/meshes\/\d+\/primitives\/\d+$/.test(p))
      if (!pointer) continue
      const fields=pointer.split('/')
      primitives.push({mesh:Number(fields[2]),primitive:Number(fields[4]),material:part.material!.name,positions:part.getVerticesData('position')!,indices:part.getIndices()!})
      keys.set(part as Mesh, fields[2]+'/'+fields[4])
    }
    const rig=rigSource && bytes && primitives.length===asset.meshes.filter(p=>p.getTotalVertices()).length
      ? await resolveFishRig(rigSource.table,bytes,rigSource.forma,primitives) : null
    if (rig) {
      material.setDefine('FISH_RIG',true)

    }
    for (const part of asset.meshes) {
      if (!part.getTotalVertices()) continue
      const surface = part.material as PBRMaterial
      const color = surface.albedoColor
      const rawIndices = part.getIndices()
      const partIndices = rawIndices && rawIndices.length
        ? rawIndices
        : Array.from({ length: part.getTotalVertices() }, (_, k) => k)
      batch.append(part.getVerticesData('position')!, part.getVerticesData('normal')!, partIndices,
        color.r, color.g, color.b, joints[surface.name.split(' ')[0]] ?? 0, 0, 0, 0, rig?.triangles.get(keys.get(part as Mesh) ?? ''))
    }
    const mesh = batch.build(scene, material)
    if (rig) mesh.metadata={fishRig:rig}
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
    const seamMats = Array.from({ length: cells.length }, () => new Map<string, Set<string>>())
    for (const part of asset.meshes) {
      if (!part.getTotalVertices()) continue
      const surface = part.material as PBRMaterial
      const positions = part.getVerticesData('position')!
      const indices = part.getIndices()!
      for (let i = 0; i < indices.length; i++) {
        const index = indices[i]
        const cell = Math.round(positions[index * 3] / 4) - Math.round(positions[index * 3 + 1] / 4) * 4
        if (cell < 52 || cell >= cells.length) continue
        const key = coordKey(positions, index)
        let set = seamMats[cell].get(key)
        if (!set) seamMats[cell].set(key, set = new Set())
        set.add(surface.name)
      }
    }
    const krakenArms = mapKrakenArmPairs(asset)
    const batches = cells.map(() => lagoonGeometry())
    for (const part of asset.meshes) {
      if (!part.getTotalVertices()) continue
      const surface = part.material as PBRMaterial
      const { r, g, b } = surface.albedoColor
      const matPrefix = surface.name.split(' ')[0]
      const baseJoint = surface.name === 'gear copper' ? 13
        : surface.name === 'gear silver' ? 14
        : (joints[matPrefix] ?? 0)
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
      for (const [cell, cellIndices] of groups) {
        const cellJoint = cell === 61 && surface.name === 'snow' ? 15 : baseJoint
        const lockSeam = cell >= 52 && (cellJoint === 1 || cellJoint === 2 || cellJoint === 6 || cellJoint === 10)
        const useArmsMap = cell === 61 && matPrefix === 'arms'
        const seam = lockSeam ? seamMats[cell] : null
        const jointFor = seam || useArmsMap
          ? (id: number) => {
            const key = coordKey(positions, id)
            if (seam && (seam.get(key)?.size ?? 0) >= 2) return 0
            if (useArmsMap) return krakenArms.get(key) ?? cellJoint
            return cellJoint
          }
          : cellJoint
        batches[cell].append(positions, normals, cellIndices, r, g, b, jointFor, -4 * (cell % 4), 4 * Math.floor(cell / 4))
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

export function configureLagoon(scene: Scene, gear = false) {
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
    defines: gear ? ['#define GEAR_ATLAS'] : [],
    attributes: ['position', 'normal', 'color', 'fishSegment'],
    uniforms: ['worldViewProjection', 'world', 'clock', 'night', 'struggle', 'clampClaws', 'tailFlick', 'bossStyle', 'valveHeat', 'gearStep', 'platesLeft', 'sailLift', 'armSpread', 'rigPivotAngles', 'rigAxisParents', 'rigRoots'],
  })
  return material
}

// The final atlas row holds the soft light masks and a sample fish for the gear menu.
// Generate gradients once, never inside the foreground or preview animation loops.
function bakeTractorLight(ctx: CanvasRenderingContext2D) {
  ctx.save()
  ctx.translate(0, gearFxRow * gearCellPx)
  const rays = ctx.createLinearGradient(-64, 0, 64, 0)
  for (const [position, color] of [
    [0, '#68ff1000'], [.16, '#68ff1044'], [.24, '#baff638a'], [.28, '#eaffafcc'],
    [.33, '#8aff28aa'], [.45, '#c8ff56d9'], [.51, '#e4ff8dc2'], [.59, '#95ff2999'],
    [.71, '#bdff5edb'], [.76, '#a2ff31a1'], [.84, '#61ff1744'], [1, '#68ff1000'],
  ] as const) rays.addColorStop(position, color)
  ctx.fillStyle = rays
  for (let y = 0; y < 128; y++) {
    ctx.save()
    ctx.translate(64, y)
    ctx.scale(.4 + .6 * y / 127, 1)
    ctx.fillRect(-64, 0, 128, 1)
    ctx.restore()
  }
  const glow = ctx.createRadialGradient(192, 64, 0, 192, 64, 64)
  glow.addColorStop(0, '#ffffeb')
  glow.addColorStop(.22, '#dcff8cea')
  glow.addColorStop(.45, '#a1ff2a8a')
  glow.addColorStop(1, '#8cff1200')
  ctx.fillStyle = glow
  ctx.fillRect(128, 0, 128, 128)
  ctx.restore()
}

export type GearAtlasCanvas = HTMLCanvasElement & {
  snowBack?: HTMLCanvasElement
  snowFront?: HTMLCanvasElement
}

// Bake machines #7 & #8 (cells 25, 26, 27, 32, 33, 34) plus split barrel/base layers
// (cells 36, 37, 38) and Snowmere v5 back/front canvases directly from gear.glb.
async function bakeMachinesV3(
  scene: Scene,
  material: ShaderMaterial,
  canvas: HTMLCanvasElement,
  atlas: GearAtlasCanvas,
  ctx: CanvasRenderingContext2D,
  signal: AbortSignal,
) {
  const { default: rawUrl } = await import('../../../../assets/fishing/gear.glb?url')
  if (signal.aborted) return
  const res = await fetch(rawUrl, { signal })
  if (!res.ok || signal.aborted) return
  const buf = await res.arrayBuffer()
  if (signal.aborted) return
  const view = new DataView(buf)
  const jsonLen = view.getUint32(12, true)
  const gltf = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 20, jsonLen)))
  const binStart = 28 + jsonLen
  const accessors = gltf.accessors
  const bViews = gltf.bufferViews
  const readF32 = (idx: number) => {
    const a = accessors[idx]
    const v = bViews[a.bufferView]
    const off = binStart + (v.byteOffset || 0) + (a.byteOffset || 0)
    return new Float32Array(buf, off, a.count * 3)
  }
  const readIdx = (idx: number) => {
    const a = accessors[idx]
    const v = bViews[a.bufferView]
    const off = binStart + (v.byteOffset || 0) + (a.byteOffset || 0)
    return a.componentType === 5123 ? new Uint16Array(buf, off, a.count) : new Uint32Array(buf, off, a.count)
  }
  const cellCenter = (c: number) => [(c % 4) * 4, -Math.floor(c / 4) * 4]
  const buildFiltered = (filterFn: (cx: number, cy: number, cz: number, matName: string) => boolean) => {
    const batch = lagoonGeometry()
    const tmpP = new Float32Array(9)
    const tmpN = new Float32Array(9)
    const tmpI = new Uint16Array([0, 1, 2])
    for (const prim of gltf.meshes[0].primitives) {
      const mat = gltf.materials[prim.material]
      const matName = String(mat?.name ?? '')
      const col = mat?.pbrMetallicRoughness?.baseColorFactor ?? [1, 1, 1, 1]
      const pos = readF32(prim.attributes.POSITION)
      const nrm = readF32(prim.attributes.NORMAL)
      const indices = prim.indices !== undefined ? readIdx(prim.indices) : null
      const triLen = indices ? indices.length : Math.floor(pos.length / 3)
      for (let t = 0; t < triLen; t += 3) {
        const i0 = indices ? indices[t] : t
        const i1 = indices ? indices[t + 1] : t + 1
        const i2 = indices ? indices[t + 2] : t + 2
        const cx = (pos[i0 * 3] + pos[i1 * 3] + pos[i2 * 3]) / 3
        const cy = (pos[i0 * 3 + 1] + pos[i1 * 3 + 1] + pos[i2 * 3 + 1]) / 3
        const cz = (pos[i0 * 3 + 2] + pos[i1 * 3 + 2] + pos[i2 * 3 + 2]) / 3
        if (!filterFn(cx, cy, cz, matName)) continue
        for (let k = 0; k < 3; k++) {
          const vi = (indices ? indices[t + k] : t + k) * 3
          tmpP[k * 3] = pos[vi]; tmpP[k * 3 + 1] = pos[vi + 1]; tmpP[k * 3 + 2] = pos[vi + 2]
          tmpN[k * 3] = nrm[vi]; tmpN[k * 3 + 1] = nrm[vi + 1]; tmpN[k * 3 + 2] = nrm[vi + 2]
        }
        batch.append(tmpP, tmpN, tmpI, col[0], col[1], col[2], 0, 0, 0, 0)
      }
    }
    return batch.build(scene, material)
  }
  // Hide old meshes while rendering machine cells onto exact atlas slots
  const prevMeshes = scene.meshes.slice()
  for (const m of prevMeshes) m.setEnabled(false)
  const cam = scene.activeCamera!
  const prevL = cam.orthoLeft, prevR = cam.orthoRight, prevT = cam.orthoTop, prevB = cam.orthoBottom
  // Camera sits at (6, -6, 20), so ortho [-8, 8] covers world x = [-2, 14] (cols 0..3).
  cam.orthoLeft = -8
  cam.orthoRight = 8
  const renderCell = (cell: number, dstX: number, dstY: number) => {
    const row = Math.floor(cell / 4)
    // World y for cell row is [-row*4 - 2, -row*4 + 2]; relative to cam.y (-6) that is [4 - row*4, 8 - row*4].
    cam.orthoTop = 8 - row * 4
    cam.orthoBottom = -12 - row * 4
    scene.render(false)
    ctx.clearRect(dstX, dstY, 128, 128)
    ctx.drawImage(canvas, (cell % 4) * 128, 0, 128, 128, dstX, dstY, 128, 128)
  }
  const [c36x, c36y] = cellCenter(36)
  const [c37x, c37y] = cellCenter(37)
  const full = buildFiltered((_cx, cy) => cy < -21.5 && cy > -34)
  await material.forceCompilationAsync(full)
  renderCell(25, 128, 6 * 128)
  renderCell(26, 256, 6 * 128)
  renderCell(27, 384, 6 * 128)
  renderCell(32, 0, 8 * 128)
  renderCell(33, 128, 8 * 128)
  renderCell(34, 256, 8 * 128)
  full.dispose()
  // Pirate Cannon v4.1 layered bake from cells 36 (barrel) and 37 (mount):
  //   atlas 36 (row 9 col 0): barrel only
  //   atlas 37 (row 9 col 1): yokeFar (behind barrel)
  //   atlas 38 (row 9 col 2): pedestal + yokeNear + cannonPin + gears + crank (in front of barrel)
  const barrel = buildFiltered((cx, cy) => Math.abs(cx - c36x) < 2.01 && Math.abs(cy - c36y) < 2.01)
  await material.forceCompilationAsync(barrel)
  renderCell(36, 0, 9 * 128)
  barrel.dispose()
  const backMount = buildFiltered((cx, cy, _cz, matName) =>
    Math.abs(cx - c37x) < 2.01 && Math.abs(cy - c37y) < 2.01 && matName === 'yokeFar')
  await material.forceCompilationAsync(backMount)
  renderCell(37, 128, 9 * 128)
  backMount.dispose()
  const frontMount = buildFiltered((cx, cy, _cz, matName) =>
    Math.abs(cx - c37x) < 2.01 && Math.abs(cy - c37y) < 2.01 && matName !== 'yokeFar')
  await material.forceCompilationAsync(frontMount)
  renderCell(37, 256, 9 * 128)
  frontMount.dispose()
  // Snowmere Lighthouse v5 (cell 26): bake snowBack_* and snowFront_* into separate 128x128 canvases
  // so cell 38 stays exclusively for Pirate Cannon front mount.
  const [c26x, c26y] = cellCenter(26)
  const renderToCanvas = (cell: number) => {
    const out = document.createElement('canvas')
    out.width = 128
    out.height = 128
    const octx = out.getContext('2d')!
    const row = Math.floor(cell / 4)
    cam.orthoTop = 8 - row * 4
    cam.orthoBottom = -12 - row * 4
    scene.render(false)
    octx.drawImage(canvas, (cell % 4) * 128, 0, 128, 128, 0, 0, 128, 128)
    return out
  }
  const snowBackMesh = buildFiltered((cx, cy, _cz, matName) =>
    Math.abs(cx - c26x) < 2.01 && Math.abs(cy - c26y) < 2.01 && matName.startsWith('snowBack_'))
  await material.forceCompilationAsync(snowBackMesh)
  atlas.snowBack = renderToCanvas(26)
  snowBackMesh.dispose()
  const snowFrontMesh = buildFiltered((cx, cy, _cz, matName) =>
    Math.abs(cx - c26x) < 2.01 && Math.abs(cy - c26y) < 2.01 && matName.startsWith('snowFront_'))
  await material.forceCompilationAsync(snowFrontMesh)
  atlas.snowFront = renderToCanvas(26)
  snowFrontMesh.dispose()
  cam.orthoLeft = prevL
  cam.orthoRight = prevR
  cam.orthoTop = prevT
  cam.orthoBottom = prevB
  for (const m of prevMeshes) m.setEnabled(true)
}

// Bake the gear once on the existing context, outside the fish render loop.
export async function gearAtlas(pass: Lagoon, signal: AbortSignal) {
  const scene = new Scene(pass.scene.getEngine())
  try {
    const material = configureLagoon(scene, true)
    const { default: url } = await import('../../../../assets/fishing/soft/gear.glb.gz?url')
    if (signal.aborted) return
    let mesh = await loadSchool(scene, material, signal, url).catch(() => null)
    if (signal.aborted) return
    const cabinModelLoaded = !!mesh
    if (!mesh) {
      const batch = lagoonGeometry()
      for (let i = 0; i < 44; i++) {
        const part = (x: number, y: number, width: number, height: number, r = 1, g = .6, b = .1, z = 0) => {
          // Bars with round ends and eggs: still soft shapes when the model does not arrive.
          const long = Math.max(width, height) > 1.6 * Math.min(width, height), soft = long ? rodData(width, height, Math.min(width, height, 0.5)) : eggData(width * 1.12, height * 1.12, 0.6)
          batch.append(soft.positions, soft.normals, soft.indices, r, g, b, 0, i % 4 * 4 + x, -Math.floor(i / 4) * 4 + y, z)
        }
        if (i < 6) {
          if (i === 0 || i === 3) {
            part(0, 0, 2.6, .48, .3, 1, .9)
            part(0, 0, .48, 2.6, .3, 1, .9)
            if (i === 3) for (const side of [-1, 1]) part(side * .74, 0, .24, 1.8, .7, .93, 1)
          } else if (i === 1) {
            part(0, .32, 2.2, 1.65, .01, .44, 1)
            part(0, -.69, 1.32, .7, .01, .65, 1)
          } else if (i === 4) {
            part(.32, .65, .78, 1.28)
            part(0, 0, 1.64, .48)
            part(-.32, -.65, .78, 1.28)
          } else {
            for (const side of [-1, 1]) part(side * .75, 0, .58, 2.25, 1, i === 2 ? .12 : .8, .6)
            if (i === 2) part(0, -.98, 2, .52, 1, .12, .2)
          }
        } else if (i === 9 || i === 21 || i === 22) {
          part(-.2, -.84, 3.3, .24)
          part(.5, 0, 1.8, 1.5, .23, .86, .04)
          for (const x of [.1, .95]) {
            part(x, .8, .56, .6, .23, .86, .04)
            part(x, .8, .23, .27, .02, .02, .08, .15)
          }
        } else if (i === 10 || i === 7) {
          const ufo = i === 10
          const x = ufo ? 0 : -.94
          if (ufo) {
            part(0, -.34, 3.6, .74, .45, .05, .96)
            part(.32, -.8, 1.2, .24, .05, .95, .44)
          } else {
            part(-.46, -.56, 2.68, .78)
            part(.35, .91, 2.65, .31)
          }
          part(x, .53, 1.52, 1.41, .02, .36, .64)
          part(x, .55, .75, .61, 1, .65, .32, .23)
          part(x, .96, 1.12, .24, .02, .9, .52, .31)
          part(x + .18, .59, .14, .17, .02, .02, .08, .4)
        } else if (i === 11) {
          part(-.6, 0, 2, 2.7, 1, .05, .31)
          part(-.6, .1, 1.54, 1.56, .04, .56, .86, .2)
          part(1, .78, 1.48, .37, 1, .05, .31)
        } else if (i === 17 || i === 18 || i === 24) {
          part(0, 1.12, 2.6, .66, 1, .05, .31)
          for (const side of [-1, 1]) {
            part(side * 1.21, 0, .32, 2.4, .65, .76, .94)
            part(side * .91, -1, i === 18 ? 1.39 : .72, .4, 1, .05, .31)
          }
        } else if (i === 14 || i === 19 || i === 23) {
          part(0, 1.2, 1.7, .58)
          part(0, .3, 2.1, 1.32, 1, .88, .65)
          for (let j = 0; j < 4; j++) part((j - 1.5) * .55, -.52, .45, i === 14 ? 1.74 : .74, 1, .88, .65)
        } else if (i === 39 || i === 40 || i === 41) {
          part(0, 0, 3.1, 1.2, 1, .05, .31)
          part(0, -.1, 2.9, .18, 1, .55, .03)
          part(0, 0, .7, .7, .03, .95, .5)
        } else if (i === 42) {
          part(0, .05, 2.2, 1.1, 1, .05, .31)
          part(0, .05, .4, 1.2, 1, .55, .03)
        } else if (i === 43) {
          part(0, .95, .3, .3, 1, .55, .03)
          part(-.2, 0, .12, 1.6, 1, .55, .03)
          part(.2, 0, .12, 1.6, 1, .55, .03)
        } else if (i >= 12) {
          part(0, 0, .36, 2)
          part(-.45, -1, 1.26, .36)
          part(-.9, -.62, .36, .8)
        } else if (i === 6 || i === 8) {
          part(0, 0, 3.4, .3)
          part(1.5, 0, .25, 2)
          part(-.8, -.3, .7, .7)
        } else part(0, 0, 1.6, 1.6)
      }
      mesh = batch.build(scene, material)
    }
    await material.forceCompilationAsync(mesh)
    if (signal.aborted || pass.lost) return
    const atlas = document.createElement('canvas')
    atlas.width = gearAtlasWidth
    atlas.height = gearAtlasHeight
    const ctx = atlas.getContext('2d')!
    for (let row = 0; row < gearCellRows; row += 5) {
      if (signal.aborted || pass.lost) return
      scene.activeCamera!.orthoTop = 8 - row * 4
      scene.activeCamera!.orthoBottom = -12 - row * 4
      scene.render(false)
      ctx.drawImage(pass.canvas, 0, row * gearCellPx)
    }
    if (signal.aborted || pass.lost) return
    pass.updated = -Infinity
    pass.scene.render(false)
    if (cabinModelLoaded) await bakeCabinV7(atlas, signal).catch(() => undefined)
    bakeTractorLight(ctx)
    ctx.drawImage(pass.canvas, 0, 0, 128, 128, gearFxFishCell % gearAtlasCols * gearCellPx, gearFxRow * gearCellPx, gearCellPx, gearCellPx)
    await bakeMachinesV3(scene, material, pass.canvas, atlas, ctx, signal).catch(() => undefined)
    return atlas
  } finally {
    scene.dispose()
  }
}

export function createLagoon(onRestore?: () => void) {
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
    const idleCanvas=document.createElement('canvas');idleCanvas.width=512;idleCanvas.height=640
    const activeCanvas=document.createElement('canvas');activeCanvas.width=activeCanvas.height=128
    let models: Map<string, Mesh> | null = null
    let loading = false
    let current: FishingRun | undefined
    const pass: {
      fishRig?: FishRigRuntime
      atlas: HTMLCanvasElement | undefined
      voyage: FishingRun | null
      onRestore?: () => void
      select(run: FishingRun): void
      canvas: HTMLCanvasElement
      scene: Scene
      material: ShaderMaterial
      mesh: Mesh
      assetFailed?: boolean
      loaded: boolean
      ready: boolean
      lost: boolean
      updated: number
      night: boolean
      struggle: boolean
      poseKey: number
      dispose(): void
    } = {
      atlas: undefined,
      voyage: null,
      onRestore,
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
            if (abort.signal.aborted) return
            if (!result) { pass.assetFailed = true; return }
            models = result
            if (current) pass.select(current)
          }).catch(() => { loading = false; pass.assetFailed = true })
        }
      },
      canvas, scene, material, mesh: blockSchool(scene, material), loaded: false, ready: false, assetFailed: false,
      lost: false, updated: -Infinity, night: false, struggle: false, poseKey: -1,
      dispose() {
        pass.onRestore = undefined
        lostObs.remove()
        restoredObs.remove()
        abort.abort()
        scene.dispose()
        engine.dispose()
      },
    }
    const lostObs = engine.onContextLostObservable.add(() => {
      pass.lost = true
      pass.ready = false
      pass.updated = -Infinity
    })
    const restoredObs = engine.onContextRestoredObservable.add(() => {
      pass.lost = false
      pass.ready = false
      pass.updated = -Infinity
      pass.poseKey = -1
      if (current) pass.select(current)
      pass.onRestore?.()
    })
    const rigModules=import.meta.glob('../../../../assets/fishing/soft/lagoon.rig.json', {import:'default'})
    const rigModule=rigModules['../../../../assets/fishing/soft/lagoon.rig.json']
    void (async () => {
      if (!rigModule) return loadSchool(scene,material,abort.signal)
      try {
        const table=await rigModule() as FishRigTable
        const {default:forma}=await import('../../../../assets/fishing/forma/lagoon.forma?raw')
        return await loadSchool(scene,material,abort.signal,lagoonUrl,{table,forma})
      } catch { return loadSchool(scene,material,abort.signal) }
    })().then(mesh => {
      if (abort.signal.aborted) return
      if (!mesh) { pass.assetFailed = true; return }
      pass.mesh.dispose()
      pass.mesh = mesh
      if (mesh.metadata?.fishRig) pass.fishRig=createFishRigRuntime(mesh.metadata.fishRig,idleCanvas,activeCanvas)
      pass.loaded = true
      pass.updated = -Infinity
    }).catch(() => { pass.assetFailed = true })
    return pass
  } catch (error) {
    engine.dispose()
    throw error
  }
}

export type Lagoon = ReturnType<typeof createLagoon>
