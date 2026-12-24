// The safari island in 3D: land, water, plants, bridge, huts, animals, cars and the
// habitats' sky and weather. Built the first time a visitor walks west (lobby.ts);
// what moves is worked out in safariSim.ts and drawn by safariStage.hot.ts.
import '@babylonjs/core/Meshes/thinInstanceMesh'
import { Material } from '@babylonjs/core/Materials/material'
import { RawTexture } from '@babylonjs/core/Materials/Textures/rawTexture'
import { Texture } from '@babylonjs/core/Materials/Textures/texture'
import { VertexBuffer } from '@babylonjs/core/Buffers/buffer'
import { Effect } from '@babylonjs/core/Materials/effect'
import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial'
import type { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial'
import { Color3 } from '@babylonjs/core/Maths/math.color'
import { Vector3 } from '@babylonjs/core/Maths/math.vector'
import { CreateSphere } from '@babylonjs/core/Meshes/Builders/sphereBuilder'
import { Mesh } from '@babylonjs/core/Meshes/mesh'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData'
import type { Scene } from '@babylonjs/core/scene'
import { rgb } from './safariAir'
import { animalIds, animalKinds, cars as carRules, wheelRadius, type AnimalId, type CarId } from './safariKinds'
import {
  groundY, lionRock, safariBooth, safariBridge, safariBoomX, safariGateX, safariLake, safariLava, safariPier, safariLand, safariLanding, safariMiddleZ, safariOpen,
  layLand, type LandPoint, type Plant,
} from './safariLand'
import {
  animalParts, boothParts, buildShape, carParts, carSoftness, floraBounds, floraParts, gateParts, goodParts, goodSoftness, heightOf, groupParts, groupsOf, hipOf, hutParts,
  lionRockParts, lowFlora, softnessOf, type Part, type Shape,
} from './safariParts'
import { creekPieces, grainUvs, roadPieces, stonePieces, swampPieces, type MappedShape } from './safariRoad'
import { safariPieces, stepSafari, type CarState, type PuffLook, type Safari } from './safariSim'
import { adoptLayouts, adoptThings, layAround, layoutGhosts, refreshThings, warmShaders } from './seeThrough'
import { addDrop, addSoft, dropColors, dropMatrices, softColors, softMatrices, stepDrops, stepSofts, trunkLinks } from './safariSpray.hot'
import {
  addPuff, airNow, drawAnimals, glassMost, drawCar, drawDecoy, drawMorsel, drawn, flakeColors, flakeMatrices, flakeMost, markMost, marksAt, puffColors, puffMatrices,
  puffMost, shadowMost, shadowsAt, show, stepAir, stepPuffs, stepWeather, type CarModel, type Herd,
} from './safariStage.hot'

const clamp01 = (value: number) => Math.max(0, Math.min(1, value))
const ease = (value: number) => { const t = clamp01(value); return t * t * (3 - 2 * t) }
export const seaY = -2.1
// The island's own sky takes over while the bridge is crossed.
export const safariAirAt = (x: number) => ease((-187 - x) / 42)
// Past here everything on the island moves; before, it is scenery in the distance.
export const safariAwakeX = -150

const skyVertex = `precision highp float;
attribute vec3 position;
uniform mat4 world;
uniform mat4 viewProjection;
varying vec3 at;
void main() {
  at = position;
  gl_Position = viewProjection * world * vec4(position, 1.0);
}`
const skyFragment = `precision highp float;
varying vec3 at;
uniform vec3 top;
uniform vec3 low;
uniform float strength;
void main() {
  float height = normalize(at).y;
  gl_FragColor = vec4(mix(low, top, smoothstep(0.02, 0.62, height)), strength);
}`

const puffLooks: Partial<Record<PuffLook, readonly [string, number]>> = {
  dust: ['#d8b27a', 2], sand: ['#f0d093', 3], mud: ['#5b4029', 9], ash: ['#5a5459', 2], leaf: ['#d98a35', 1.5], snow: ['#ffffff', 2], spark: ['#ffd76a', 9], heart: ['#ef4c5b', 0], shock: ['#a8f1ff', 0],
}

// Soft rounds: colour, how much they swell, how thick, how far they turn pale.
const softLooks: Partial<Record<PuffLook, readonly [string, number, number, number]>> = {
  smoke: ['#2b2826', 4.6, 0.85, 0.75], steam: ['#f3f6f7', 4.2, 0.5, 0], mist: ['#e6f5fc', 4, 0.3, 0],
}

type Paint = (name: string, hex: string, glow?: number) => StandardMaterial

type StageOf<T> = T extends Generator<undefined, infer Stage> ? Stage : never
export type SafariStage = StageOf<ReturnType<typeof stagePieces>>
type StageNeeds = [scene: Scene, paint: Paint, sea: Material | undefined, changed: () => void]

// The whole island in one go.
export function buildSafariStage(...needs: StageNeeds): SafariStage {
  const pieces = stagePieces(...needs)
  for (;;) {
    const { done, value } = pieces.next()
    if (done) return value
  }
}
// The same a little at a time, so that the city goes on smoothly meanwhile. `pause`
// waits for the next frame and tells how many milliseconds to work then, or null when
// the island is no longer wanted.
export async function raiseSafariStage(needs: StageNeeds, pause: () => Promise<number | null>): Promise<SafariStage | null> {
  const pieces = stagePieces(...needs)
  let budget: number | null = 0
  for (;;) {
    const until = performance.now() + budget
    do {
      const { done, value } = pieces.next()
      if (done) return value
    } while (performance.now() < until)
    budget = await pause()
    if (budget === null) return null
  }
}

function* stagePieces(...[scene, paint, sea, changed]: StageNeeds) {
  while (!layLand()) yield
  const root = new TransformNode('safari', scene)
  // Out of sight until the first step of the finished island.
  root.setEnabled(false)
  const land = safariLand()
  const safari: Safari = yield* safariPieces()
  yield

  function solid(name: string, shape: Shape, material: Material, parent: TransformNode | null = root) {
    const mesh = new Mesh(name, scene)
    fill(mesh, shape)
    mesh.material = material
    mesh.isPickable = false
    mesh.parent = parent
    return mesh
  }
  const still = (mesh: Mesh, x: number, y: number, z: number, yaw = 0) => {
    mesh.position.set(x, y, z)
    mesh.rotation.y = yaw
    mesh.freezeWorldMatrix()
    return mesh
  }

  const mapped = (name: string, shape: MappedShape, material: Material) => {
    const mesh = solid(name, shape, material)
    mesh.setVerticesData(VertexBuffer.UVKind, shape.uvs)
    return still(mesh, 0, 0, 0)
  }
  const grainy = (name: string, shape: Shape, material: Material) => mapped(name, { ...shape, uvs: grainUvs(shape.positions) }, material)

  // --- land, in tiles, so only those in view are drawn ---
  const groundPaint = paint('safari ground', '#ffffff')
  const grain = grained(scene)
  groundPaint.diffuseTexture = grain
  yield
  const { cols, rows, x0, z0, cell, cellZ, heights, colors } = land
  const high = (i: number, j: number) => heights[Math.max(0, Math.min(rows, j)) * (cols + 1) + Math.max(0, Math.min(cols, i))]
  const tile = 26
  for (let tj = 0; tj < rows; tj += tile) {
    for (let ti = 0; ti < cols; ti += tile) {
      yield
      const shape: Shape = { positions: [], normals: [], colors: [], indices: [] }
      const wide = Math.min(tile, cols - ti)
      const deep = Math.min(tile, rows - tj)
      let above = false
      for (let j = tj; j <= tj + deep; j++) {
        for (let i = ti; i <= ti + wide; i++) {
          const y = high(i, j)
          above ||= y > seaY - 0.3
          shape.positions.push(x0 + i * cell, y, z0 + j * cellZ)
          const nx = (high(i - 1, j) - high(i + 1, j)) / (2 * cell)
          const nz = (high(i, j - 1) - high(i, j + 1)) / (2 * cellZ)
          const long = Math.hypot(nx, 1, nz)
          shape.normals.push(nx / long, 1 / long, nz / long)
          const c = (j * (cols + 1) + i) * 3
          shape.colors.push(colors[c], colors[c + 1], colors[c + 2], 1)
        }
      }
      if (!above) continue
      for (let j = 0; j < deep; j++) {
        for (let i = 0; i < wide; i++) {
          const q = j * (wide + 1) + i
          const down = q + wide + 1
          shape.indices.push(q, q + 1, down, down + 1, down, q + 1)
        }
      }
      grainy('safari ground', shape, groundPaint)
    }
  }

  // --- the road and the creek, as ribbons laid on the land ---
  // Raised where the land bulges on the way to the next points of the ribbon, or it
  // would stick out through the road.
  function overGround(x: number, z: number, ax: number, az: number) {
    const here = groundY(x, z)
    let more = 0
    for (let i = -1; i <= 1; i++) for (let k = -1; k <= 1; k++) {
      const dx = ax * 2 * i + az * 1.55 * k
      const dz = az * 2 * i - ax * 1.55 * k
      for (const part of [0.25, 0.5, 0.75]) more = Math.max(more, groundY(x + dx * part, z + dz * part) - mixed(here, groundY(x + dx, z + dz), part))
    }
    return here + more
  }
  const mixed = (a: number, b: number, k: number) => a + (b - a) * k
  function* ribbon(name: string, line: readonly (LandPoint & { y: number })[], closed: boolean, from: number, to: number, lift: number, color: string, level: boolean, material: Material) {
    const shape: Shape = { positions: [], normals: [], colors: [], indices: [] }
    const across = level ? 1 : 4
    const tint = rgb(color)
    const count = line.length
    for (let i = 0; i < count; i++) {
      if (i % 25 === 0) yield
      const a = line[closed ? (i + count - 1) % count : Math.max(0, i - 1)]
      const b = line[closed ? (i + 1) % count : Math.min(count - 1, i + 1)]
      const long = Math.hypot(b.x - a.x, b.z - a.z) || 1
      for (let k = 0; k <= across; k++) {
        const off = from + (to - from) * k / across
        const x = line[i].x + (b.z - a.z) / long * off
        const z = line[i].z - (b.x - a.x) / long * off
        shape.positions.push(x, (level ? line[i].y : overGround(x, z, (b.x - a.x) / long, (b.z - a.z) / long)) + lift, z)
        shape.normals.push(0, 1, 0)
        shape.colors.push(...tint, 1)
      }
    }
    const turns = closed ? count : count - 1
    for (let i = 0; i < turns; i++) {
      for (let k = 0; k < across; k++) {
        const q = i * (across + 1) + k
        const next = (i + 1) % count * (across + 1) + k
        shape.indices.push(q, q + 1, next, q + 1, next + 1, next)
      }
    }
    still(solid(name, shape, material), 0, 0, 0)
  }
  const roadPaint = paint('safari road', '#ffffff')
  roadPaint.zOffset = -2
  roadPaint.diffuseTexture = grain
  yield
  for (const shape of roadPieces()) { if (shape) mapped('safari road', shape, roadPaint); yield }
  yield* ribbon('safari lake road', land.lakeWay, false, -2.2, 2.2, 0.06, '#cfa467', false, roadPaint)

  yield
  // --- water: the lake, the swamp, the creeks, and more sea round the city's own ---
  const waterPaint = paint('safari water', '#ffffff', 0.12)
  waterPaint.backFaceCulling = false
  waterPaint.alpha = 0.82
  const disc = (name: string, x: number, y: number, z: number, rx: number, rz: number, color: string) => {
    const shape: Shape = { positions: [x, y, z], normals: [0, 1, 0], colors: [...rgb(color), 1], indices: [] }
    for (let i = 0; i < 48; i++) {
      const a = i / 48 * 2 * Math.PI
      shape.positions.push(x + Math.cos(a) * rx, y, z + Math.sin(a) * rz)
      shape.normals.push(0, 1, 0)
      shape.colors.push(...rgb(color), 1)
      shape.indices.push(0, 1 + i, 1 + (i + 1) % 48)
    }
    return still(solid(name, shape, waterPaint), 0, 0, 0)
  }
  disc('safari lake', safariLake.x, safariLake.y, safariLake.z, safariLake.rx * 1.12, safariLake.rz * 1.12, '#5fb6cc')
  const flowing = (name: string, shape: MappedShape, material: Material) => {
    const mesh = mapped(name, shape, material)
    mesh.hasVertexAlpha = true
    return mesh
  }
  const bogPaint = paint('safari bog', '#ffffff', 0.1)
  for (const shape of swampPieces()) { if (shape) flowing('safari swamp', shape, bogPaint); yield }
  yield
  // The ripples run down the creeks.
  const creekPaint = paint('safari creek', '#ffffff', 0.16)
  // Over the road at the fords, however shallow.
  creekPaint.zOffset = bogPaint.zOffset = -5
  const ripples = rippled(scene)
  creekPaint.diffuseTexture = ripples
  for (const shape of creekPieces()) { if (shape) flowing('safari creek', shape, creekPaint); yield }
  for (const shape of stonePieces()) { if (shape) mapped('safari creek stones', shape, groundPaint); yield }
  const lavaPaint = paint('safari lava', '#ffffff', 1)
  lavaPaint.disableLighting = true
  const lava = (y: number, r: number, color: string) => { const mesh = disc('safari lava', safariLava.x, y, safariLava.z, r, r, color); mesh.material = lavaPaint }
  lava(safariLava.y, safariLava.r * 1.25, '#e2491b')
  lava(safariLava.y + 0.06, safariLava.r * 0.7, '#ff8a2b')
  lava(safariLava.y + 0.12, safariLava.r * 0.34, '#ffd35a')
  if (sea) {
    // The same ripples as the city's sea (560 by 340 m round -80, 30), carried on
    // past its edges with the same picture coordinates, so no seam shows.
    const shape = { positions: [] as number[], normals: [] as number[], uvs: [] as number[], indices: [] as number[] }
    for (const [ax, bx, az, bz] of [[-1500, -360, -1100, 1160], [-360, 700, 200, 1160], [-360, 700, -1100, -140]]) {
      const from = shape.positions.length / 3
      for (const [x, z] of [[ax, az], [bx, az], [ax, bz], [bx, bz]]) {
        shape.positions.push(x, seaY, z)
        shape.normals.push(0, 1, 0)
        shape.uvs.push((x + 360) / 560, (z + 140) / 340)
      }
      shape.indices.push(from, from + 1, from + 2, from + 3, from + 2, from + 1)
    }
    const mesh = new Mesh('safari sea', scene)
    const data = new VertexData()
    Object.assign(data, shape)
    data.applyToMesh(mesh)
    mesh.material = sea
    mesh.isPickable = false
    mesh.parent = root
    mesh.freezeWorldMatrix()
  }

  yield
  // --- landing, bridge, gate, desk and huts ---
  const buildPaint = paint('safari timber', '#ffffff')
  const slab = (color: string, x: number, y: number, z: number, w: number, h: number, d: number): Part => ({ color, at: [x, y, z], size: [w, h, d] })
  const floor: Part[] = []
  // The planks stop where the city's own ground begins.
  const landingEnd = safariLanding.x1 - 0.2
  const middleX = (safariLanding.x0 + landingEnd) / 2
  const middleZ = (safariLanding.z0 + safariLanding.z1) / 2
  const wide = landingEnd - safariLanding.x0
  const deep = safariLanding.z1 - safariLanding.z0
  for (let i = 0; i < 12; i++) floor.push(slab(i % 2 ? '#b98a5c' : '#a97b4f', safariLanding.x0 + (i + 0.5) * wide / 12 - middleX, -0.13, 0, wide / 12, 0.26, deep))
  for (const x of [-1, 0, 1]) for (const z of [-1, 0, 1]) floor.push(slab('#6f4c32', x * (wide / 2 - 0.6), -1.6, z * (deep / 2 - 0.6), 0.5, 3, 0.5))
  still(solid('safari landing', buildShape(floor, 0.03), buildPaint), middleX, 0, middleZ)
  const rails: Mesh[] = []
  const rail = (ax: number, az: number, bx: number, bz: number) => {
    const long = Math.hypot(bx - ax, bz - az)
    const count = Math.max(1, Math.round(long / 5))
    // In lengths of a few metres, so they fade a piece at a time.
    for (let i = 0; i < count; i++) {
      const piece = long / count
      const parts = [slab('#c79358', 0, 1.05, 0, piece, 0.14, 0.16), slab('#c79358', 0, 0.6, 0, piece, 0.1, 0.12), slab('#7a5233', -piece / 2 + 0.16, 0.5, 0, 0.3, 1.3, 0.3)]
      const k = (i + 0.5) / count
      rails.push(still(solid('safari rail', buildShape(parts, 0.03), buildPaint), ax + (bx - ax) * k, 0, az + (bz - az) * k, -Math.atan2(bz - az, bx - ax)))
    }
  }
  const mouth = 3.1
  rail(safariLanding.x0, safariLanding.z0, safariLanding.x1, safariLanding.z0)
  rail(safariLanding.x0, safariLanding.z1, safariLanding.x1, safariLanding.z1)
  rail(safariLanding.x0, safariLanding.z0, safariLanding.x0, safariMiddleZ - mouth)
  rail(safariLanding.x0, safariMiddleZ + mouth, safariLanding.x0, safariLanding.z1)
  const span = safariLanding.x0 - safariGateX
  const planks: Part[] = []
  for (let i = 0; i < 38; i++) planks.push(slab(i % 2 ? '#9a6b42' : '#8a5d38', (i + 0.5) * span / 38 - span / 2, -0.12, 0, span / 38 - 0.05, 0.24, safariBridge.z1 - safariBridge.z0 + 0.8))
  for (let i = 0; i <= 6; i++) for (const side of [-1, 1]) planks.push(slab('#6f4c32', (i / 6 - 0.5) * (span - 1), -1.6, side * 2.6, 0.45, 3, 0.45))
  still(solid('safari bridge', buildShape(planks, 0.03), buildPaint), (safariGateX + safariLanding.x0) / 2, 0, safariMiddleZ)
  for (const side of [-1, 1]) rail(safariGateX, safariMiddleZ + side * mouth, safariLanding.x0, safariMiddleZ + side * mouth)

  yield
  // The pier on the lake: a walk, then a square end with a rail round it.
  const pier = safariPier
  const boards: Part[] = []
  for (let x = pier.x0; x < pier.x1 - 0.1; x += 0.6) boards.push(slab(Math.round(x / 0.6) % 2 ? '#b98a5c' : '#a97b4f', x + 0.3 - pier.x0, -0.1, 0, 0.56, 0.2, (x < pier.endX ? pier.endHalf : pier.half) * 2))
  for (let x = pier.x0 + 0.5; x < pier.x1 - 4; x += 5) for (const side of [-1, 1]) boards.push(slab('#6f4c32', x - pier.x0, -1.1, side * ((x < pier.endX ? pier.endHalf : pier.half) - 0.25), 0.35, 2.2, 0.35))
  const pierDeck = still(solid('safari pier', buildShape(boards, 0.03), buildPaint), pier.x0, pier.y, pier.z)
  const from = rails.length
  for (const side of [-1, 1]) {
    rail(pier.x0, pier.z + side * pier.endHalf, pier.endX, pier.z + side * pier.endHalf)
    rail(pier.endX, pier.z + side * pier.endHalf, pier.endX, pier.z + side * pier.half)
    rail(pier.endX, pier.z + side * pier.half, pier.x1 - 5, pier.z + side * pier.half)
  }
  rail(pier.x0, pier.z - pier.endHalf, pier.x0, pier.z + pier.endHalf)
  for (const mesh of rails.slice(from)) { mesh.unfreezeWorldMatrix(); mesh.position.y = pier.y; mesh.freezeWorldMatrix() }

  yield
  const built = [
    pierDeck,
    ...rails,
    still(solid('safari gate', buildShape(gateParts, 0.14), buildPaint), safariGateX - 14, groundY(safariGateX - 14, safariMiddleZ), safariMiddleZ),
    still(solid('safari desk', buildShape(boothParts, 0.14), buildPaint), safariBooth.x, 0, safariBooth.z),
    still(solid('safari lion rock', buildShape(lionRockParts, 0.6), buildPaint), lionRock.x, groundY(lionRock.x, lionRock.z) - 0.3, lionRock.z, 0.6),
    ...land.huts.map((hut) => still(solid('safari hut', buildShape(hutParts, 0.1), buildPaint), hut.x, hut.y, hut.z, hut.yaw)),
  ]
  yield
  // The boom goes up once a ticket is bought.
  const boom = solid('safari boom', buildShape([
    ...Array.from({ length: 7 }, (_, i) => slab(i % 2 ? '#fff3dc' : '#c4512d', 0, 0, 0.42 + i * 0.84, 0.16, 0.18, 0.84)), slab('#6f4c32', 0, 0, -0.5, 0.4, 0.5, 0.5),
  ], 0.03), buildPaint)
  boom.position.set(safariBoomX, 1.05, safariMiddleZ - mouth)
  built.push(still(solid('safari boom post', buildShape([slab('#6f4c32', 0, 0.55, 0, 0.36, 1.4, 0.36)], 0.05), buildPaint), safariBoomX, 0, safariMiddleZ - mouth))
  yield
  adoptThings(scene, built)
  yield

  // --- plants: only those near the visitor, laid out again as they go ---
  const floraPaint = paint('safari plants', '#ffffff')
  const grassPaint = paint('safari grass', '#ffffff')
  const layBed = (plant: Plant) => {
    const low = lowFlora.includes(plant.kind)
    const mesh = solid(`safari ${plant.kind}`, buildShape(floraParts[plant.kind], 0.24, true), low ? grassPaint : floraPaint, null)
    const copies = new Float32Array(plant.count * 16)
    mesh.alwaysSelectAsActiveMesh = true
    mesh.thinInstanceSetBuffer('matrix', copies, 16, false)
    // Thick woods end in their own haze sooner than lone trees on open ground.
    return { plant, low, mesh, copies, reach: low ? 55 : plant.count > 400 ? 115 : 230, bounds: floraBounds(plant.kind), things: new Float32Array(0) }
  }
  const beds: ReturnType<typeof layBed>[] = []
  for (const plant of land.plants) { beds.push(layBed(plant)); yield }
  adoptLayouts(scene, beds.filter(({ low }) => !low))
  const middle = { x: Infinity, z: 0, thin: false }
  const step = 12
  let laid = false
  function layPlants(x: number, z: number, thin: boolean, visiting: boolean) {
    if (Math.hypot(x - middle.x, z - middle.z) < step && thin === middle.thin && laid === visiting) return
    Object.assign(middle, { x, z, thin })
    for (const bed of beds) {
      const { plant: { count, data }, mesh, copies, low, bounds: [wideness, height] } = bed
      const reach = bed.reach * (thin ? 0.65 : 1)
      const things: number[] = []
      let n = 0
      for (let i = 0; i < count * 6; i += 6) {
        const px = data[i]
        const pz = data[i + 2]
        const d = Math.hypot(px - x, pz - z)
        if (d > reach) continue
        // The outermost are still small, so they grow up instead of popping up.
        const size = data[i + 3] * clamp01((reach - d) / step * 0.5 + 0.35)
        const tall = data[i + 4] * size / data[i + 3]
        const c = Math.cos(data[i + 5]) * size
        const s = Math.sin(data[i + 5]) * size
        const at = n++ * 16
        copies.fill(0, at, at + 16)
        copies[at] = c
        copies[at + 2] = -s
        copies[at + 5] = tall
        copies[at + 8] = s
        copies[at + 10] = c
        copies[at + 12] = px
        copies[at + 13] = data[i + 1]
        copies[at + 14] = pz
        copies[at + 15] = 1
        if (!low && d < step + 17) {
          // The outline of its square, turned as the plant is.
          const wide = wideness * (Math.abs(c) + Math.abs(s))
          things.push(px - wide, data[i + 1] - 0.2, pz - wide, px + wide, data[i + 1] + height * tall, pz + wide)
        }
      }
      show(mesh, n)
      bed.things = Float32Array.from(things)
    }
    const here = visiting ? { x, z } : undefined
    if (here || laid) layAround(scene, here)
    laid = !!here
  }

  // --- animals ---
  const furPaint = paint('safari animals', '#ffffff')
  const glassPaint = paint('safari animals in the way', '#ffffff')
  glassPaint.alpha = 0.22
  glassPaint.needDepthPrePass = true
  const shadowPaint = paint('safari shadows', '#23373b')
  shadowPaint.alpha = 0.26
  shadowPaint.disableDepthWrite = true
  shadowPaint.zOffset = -3
  shadowPaint.backFaceCulling = false
  const lit = paint('safari puffs', '#ffffff', 1)
  lit.disableLighting = true
  function crowd(name: string, shape: Shape, material: Material, matrices: Float32Array, tints?: Float32Array) {
    const mesh = solid(name, shape, material, null)
    mesh.alwaysSelectAsActiveMesh = true
    mesh.thinInstanceSetBuffer('matrix', matrices, 16, false)
    if (tints) mesh.thinInstanceSetBuffer('color', tints, 4, false)
    mesh.setEnabled(false)
    return mesh
  }
  let first = 0
  const gather = (id: AnimalId): Herd => {
    const { count, size } = animalKinds[id]
    const pieces = animalShapes(id)
    const link = pieces[3]
    const links = groupsOf(id).includes('trunk') ? trunkLinks : link ? 1 : 0
    const make = (most: number, material: Material, glass: Herd | null): Herd => {
      const at = [0, 1, 2].map(() => new Float32Array(most * 16))
      const [body, one, two] = pieces.slice(0, 3).map((shape, i) => crowd(`safari ${id} ${['body', 'legs', 'other legs'][i]}`, shape, material, at[i]))
      const trunkAt = new Float32Array(most * links * 16)
      const trunk = link ? crowd(`safari ${id} trunk`, link, material, trunkAt) : null
      return { first, count, hip: hipOf(id), tall: heightOf(id), wide: animalParts[id][0].size[0] * 0.62, size, body, legs: [one, two], bodyAt: at[0], legsAt: [at[1], at[2]], trunk, trunkAt, links, glass }
    }
    const herd = make(count, furPaint, make(glassMost, glassPaint, null))
    first += count
    return herd
  }
  const herds: Herd[] = []
  for (const id of animalIds) { herds.push(gather(id)); yield }
  const round: Shape = { positions: [0, 0, 0], normals: [0, 1, 0], colors: [1, 1, 1, 1], indices: [] }
  for (let i = 0; i < 12; i++) {
    round.positions.push(Math.cos(i / 6 * Math.PI), 0, Math.sin(i / 6 * Math.PI))
    round.normals.push(0, 1, 0)
    round.colors.push(1, 1, 1, 1)
    round.indices.push(0, 1 + i, 1 + (i + 1) % 12)
  }
  const shadowMesh = crowd('safari shadow', round, shadowPaint, shadowsAt)
  const cube = buildShape([slab('#ffffff', 0, 0, 0, 1, 1, 1)], 0)
  const markMesh = crowd('safari hunting mark', buildShape([slab('#e0362c', 0, 0.42, 0, 0.17, 0.62, 0.17), slab('#e0362c', 0, 0, 0, 0.17, 0.17, 0.17)], 0.03), lit, marksAt)
  const puffMesh = crowd('safari puff', cube, lit, puffMatrices, puffColors)
  const flakeMesh = crowd('safari weather', cube, lit, flakeMatrices, flakeColors)
  // Drops and soft rounds are see-through, and leave the depth alone.
  const dropPaint = paint('safari drops', '#ffffff', 1)
  const softPaint = paint('safari smoke', '#ffffff', 1)
  for (const one of [dropPaint, softPaint]) {
    one.disableLighting = true
    one.disableDepthWrite = true
    one.backFaceCulling = false
  }
  softPaint.opacityTexture = softRound(scene)
  const dropMesh = crowd('safari drop', bead(), dropPaint, dropMatrices, dropColors)
  const softMesh = crowd('safari smoke', { positions: [-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0], normals: [0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1], colors: Array(16).fill(1), indices: [0, 2, 1, 0, 3, 2] }, softPaint, softMatrices, softColors)
  softMesh.setVerticesData(VertexBuffer.UVKind, [0, 0, 1, 0, 1, 1, 0, 1])
  for (const mesh of [dropMesh, softMesh]) mesh.hasVertexAlpha = true
  const softs = new Map(Object.entries(softLooks).map(([look, [hex, ...rest]]) => [look as PuffLook, [...rgb(hex), ...rest]]))
  const tones = new Map(Object.entries(puffLooks).map(([look, [hex, weight]]) => [look as PuffLook, [...rgb(hex), weight]]))
  safari.puff = (look, x, y, z, vx, vy, vz, size, life) => {
    if (look === 'water') { addDrop(x, y, z, vx, vy, vz, size, life, 1); return }
    const round = softs.get(look)
    if (round) {
      const [r, g, b, swell, alpha, pale] = round
      addSoft(x, y, z, vx, vy, vz, size, size * swell, life, r, g, b, alpha, pale)
      return
    }
    const [r, g, b, weight] = tones.get(look)!
    addPuff(r, g, b, x, y, z, vx, vy, vz, size, life, weight)
  }

  // --- cars ---
  const wheelShape = wheel()
  const scarPaint = paint('safari scratches', '#3a2015')
  const models = new Map<CarState, CarModel>()
  const bodies = new Map<CarState['id'], Mesh[]>()
  const carShapes = new Map<CarState['id'], Shape>()
  function carModel(state: CarState): CarModel {
    const holder = new TransformNode(`safari ${state.id}`, scene)
    holder.parent = root
    const rule = carRules[state.id === 'parked' ? 'jeep' : state.id]
    const body = solid(`safari ${state.id} body`, carShapes.get(state.id) ?? buildShape(carParts[state.id], carSoftness(state.id)), furPaint, holder)
    bodies.set(state.id, [...bodies.get(state.id) ?? [], body])
    const [front, frontZ, back, backZ] = rule.wheels
    const wheels = [[front, frontZ], [back, backZ]].flatMap(([size, z]) => [-1, 1].map((side) => {
      const mesh = solid('safari wheel', wheelShape, furPaint, holder)
      mesh.position.set(side * rule.track, wheelRadius * size, z)
      mesh.scaling.setAll(size)
      return mesh
    }))
    const scars = Array.from({ length: 12 }, (_, i) => {
      const side = i % 2 ? 1 : -1
      const row = Math.floor(i / 2)
      const mesh = solid('safari scratch', buildShape([-0.12, 0, 0.12].map((z) => slab('#ffffff', 0, 0, z, 0.03, 0.5, 0.045)), 0), scarPaint, holder)
      mesh.position.set(side * (carParts[state.id][0].size[0] / 2 + 0.015), 0.98 + row % 2 * 0.12, -1.35 + row * 0.5)
      mesh.rotation.x = 0.5 + row * 0.1
      mesh.setEnabled(false)
      return mesh
    })
    let lamp: Mesh | null = null
    if (rule.shock) {
      lamp = solid('safari shock coil', buildShape([slab('#ffe25e', 0, 0, 0, 0.38, 0.38, 0.38)], 0.08), lit, holder)
      lamp.position.set(0, 2.88, -0.45)
    }
    return { state, root: holder, wheels, scars, lamp }
  }

  // --- food and blow-up zebras ---
  const foods = safari.food.flatMap(() => (['fruit', 'fish'] as const).map((id) => {
    const mesh = solid(`safari ${id}`, buildShape(goodParts[id], goodSoftness(id)), furPaint)
    mesh.setEnabled(false)
    return mesh
  }))
  const decoys = safari.decoys.map(() => {
    const mesh = solid('safari zebra', buildShape(goodParts.zebra, goodSoftness('zebra')), furPaint)
    mesh.setEnabled(false)
    return mesh
  })

  yield
  // --- sky ---
  Effect.ShadersStore.safariSkyVertexShader = skyVertex
  Effect.ShadersStore.safariSkyFragmentShader = skyFragment
  const skyPaint = new ShaderMaterial('safari sky', scene, 'safariSky', { attributes: ['position'], uniforms: ['world', 'viewProjection', 'top', 'low', 'strength'], needAlphaBlending: true })
  skyPaint.backFaceCulling = false
  skyPaint.disableDepthWrite = true
  const sky = CreateSphere('safari sky', { diameter: 1240, segments: 12 }, scene)
  sky.material = skyPaint
  sky.isPickable = false
  sky.alwaysSelectAsActiveMesh = true
  // Before everything else that is blended, or it would cover the lake.
  sky.alphaIndex = -1000
  sky.setEnabled(false)
  const cloudPaint = paint('safari clouds', '#fff6ea', 0.35)
  const clouds = solid('safari clouds', buildShape(Array.from({ length: 16 }, (_, i) => slab('#ffffff',
    safariGateX - 40 - (i * 0.618 % 1) * 480, 78 + (i * 0.37 % 1) * 30, safariMiddleZ + ((i * 0.414 % 1) - 0.5) * 420, 26 + i % 5 * 6, 4, 13 + i % 4 * 4)), 1), cloudPaint)
  clouds.freezeWorldMatrix()

  // --- each frame ---
  const top = new Color3()
  const low = new Color3()
  const nightTop = Color3.FromHexString('#0f1530')
  const nightLow = Color3.FromHexString('#2a3558')
  const cityFog = new Color3()
  let cityHaze = 0
  let held = false
  let on = 0
  let awake = false
  let lite = false
  let still0 = false
  let boomAt = safariOpen() ? 1 : 0

  function air(x: number, z: number, night: number, dt: number) {
    const before = on
    on = safariAirAt(x)
    if (!on) {
      if (!held) return
      held = false
      scene.fogColor.copyFrom(cityFog)
      scene.fogDensity = cityHaze
      sky.setEnabled(false)
      return
    }
    if (!held) {
      held = true
      cityFog.copyFrom(scene.fogColor)
      cityHaze = scene.fogDensity
      sky.setEnabled(true)
    }
    stepAir(Math.min(x, safariGateX - 6), z, dt, !before)
    const dark = night * 0.86
    top.set(airNow[0], airNow[1], airNow[2])
    low.set(airNow[3], airNow[4], airNow[5])
    Color3.LerpToRef(top, nightTop, dark, top)
    Color3.LerpToRef(low, nightLow, dark, low)
    skyPaint.setColor3('top', top)
    skyPaint.setColor3('low', low)
    skyPaint.setFloat('strength', on)
    Color3.LerpToRef(cityFog, low, on, scene.fogColor)
    scene.fogDensity = cityHaze + (airNow[11] - cityHaze) * on
  }

  function enable(near: boolean) {
    if (root.isEnabled(false) === near) return
    root.setEnabled(near)
    // What is out of sight never hides the visitor, so it is counted anew.
    refreshThings(scene)
    if (near) return
    for (const { mesh } of beds) show(mesh, 0)
    for (const herd of herds) for (const one of [herd, herd.glass!]) for (const mesh of [one.body, ...one.legs, ...one.trunk ? [one.trunk] : []]) show(mesh, 0)
    for (const mesh of [shadowMesh, markMesh, puffMesh, flakeMesh, dropMesh, softMesh]) show(mesh, 0)
    middle.x = Infinity
    if (laid) layAround(scene)
    laid = false
  }

  // Builds every shader of the island one after another while the visitor is still
  // on the way, so that nothing halts when a new kind of thing first comes in sight.
  async function warm() {
    const own = scene.meshes.filter((mesh): mesh is Mesh => mesh instanceof Mesh && mesh.name.startsWith('safari '))
    await warmShaders(scene, [...own, ...layoutGhosts(scene, 'safari ')], new Set(),
      (mesh) => [mesh.material!.uniqueId, mesh.hasThinInstances, mesh.receiveShadows, mesh.hasVertexAlpha, ...mesh.getVerticesDataKinds()].join())
  }

  // The cars are there before anyone comes near, not made on the first frame.
  for (const state of safari.cars) { models.set(state, carModel(state)); yield }

  return {
    root, safari, herds, furPaint, warm,
    // 0 in the city, 1 on the island: how much of the light is the island's.
    get on() { return on },
    airNow,
    get awake() { return awake },
    setLite(value: boolean) { lite = value },
    // Fewer moving things in the air for those who asked for less motion.
    setStill(value: boolean) { still0 = value },
    // Day turned to night under the island's sky.
    rebase() { if (held) cityFog.copyFrom(scene.fogColor) },
    // Swaps the block shapes of an animal, car or good for its Forma model.
    dressAnimal(id: AnimalId, shapes: readonly Shape[]) {
      const herd = herds[animalIds.indexOf(id)]
      for (const one of [herd, herd.glass!]) [one.body, ...one.legs, ...one.trunk ? [one.trunk] : []].forEach((mesh, i) => fill(mesh, shapes[i]))
      changed()
    },
    dressCar(id: CarId | 'parked', shape: Shape) {
      carShapes.set(id, shape)
      for (const mesh of bodies.get(id) ?? []) if (!mesh.isDisposed()) fill(mesh, shape)
      changed()
    },
    dressGood(id: 'fruit' | 'fish' | 'zebra', shape: Shape) {
      for (const mesh of [...foods, ...decoys]) if (mesh.name === `safari ${id}`) fill(mesh, shape)
      changed()
    },
    // One frame. Returns whether the picture changed.
    step(x: number, y: number, z: number, eye: Vector3, night: number, dt: number, yaw = 0, wide = Infinity): boolean {
      const near = x < -70
      enable(near)
      air(x, z, night, dt)
      if (!near) return false
      layPlants(Math.min(x, safariGateX), z, lite, x < safariGateX + 8)
      sky.position.copyFrom(eye)
      const wanted = safariOpen() ? 1 : 0
      const lifting = boomAt !== wanted
      if (lifting) {
        boomAt += Math.sign(wanted - boomAt) * Math.min(Math.abs(wanted - boomAt), dt * 1.4)
        boom.rotation.x = -ease(boomAt) * 1.4
      }
      awake = x < safariAwakeX
      for (const state of safari.cars) {
        let model = models.get(state)
        if (!model) models.set(state, model = carModel(state))
        drawCar(model, safari.time, dt)
      }
      if (models.size > safari.cars.length) {
        for (const [state, model] of models) {
          if (safari.cars.includes(state)) continue
          models.delete(state)
          model.root.dispose()
        }
      }
      if (!awake) {
        drawAnimals(safari, herds, eye, x, y, z, 230, yaw, wide)
        return lifting
      }
      stepSafari(safari, dt)
      if (!still0) ripples.vOffset = (ripples.vOffset - dt * 0.24) % 1
      drawAnimals(safari, herds, eye, x, y, z, lite ? 95 : 190, yaw, wide)
      show(shadowMesh, drawn.shadows)
      show(markMesh, drawn.marks)
      safari.food.forEach((f, i) => {
        drawMorsel(foods[i * 2 + (f.fish ? 1 : 0)], f)
        if (foods[i * 2 + (f.fish ? 0 : 1)].isEnabled(false)) foods[i * 2 + (f.fish ? 0 : 1)].setEnabled(false)
      })
      safari.decoys.forEach((q, i) => drawDecoy(decoys[i], q, safari.time))
      if (stepPuffs(dt)) puffMesh.thinInstanceBufferUpdated('color')
      show(puffMesh, puffMost)
      // They shine by themselves, so the night has to dim them.
      const lightness = 1 - night * 0.6
      dropPaint.emissiveColor.set(lightness, lightness, lightness)
      softPaint.emissiveColor.set(lightness, lightness, lightness)
      const drops = stepDrops(dt)
      show(dropMesh, drops)
      if (drops) dropMesh.thinInstanceBufferUpdated('color')
      const rounds = stepSofts(dt, eye)
      show(softMesh, rounds)
      if (rounds) softMesh.thinInstanceBufferUpdated('color')
      const flakes = on > 0.5 ? still0 ? 90 : lite ? 240 : flakeMost : 0
      if (flakes && stepWeather(flakes, x, y, z, safari.time, dt)) flakeMesh.thinInstanceBufferUpdated('color')
      show(flakeMesh, flakes)
      return true
    },
  }
}

export function fill(mesh: Mesh, { positions, normals, colors, indices }: Shape) {
  const data = new VertexData()
  data.positions = positions
  data.normals = normals
  data.colors = colors
  data.indices = indices
  data.applyToMesh(mesh)
}

// The body, then the two pairs of legs that swing against each other.
export const animalShapes = (id: AnimalId): Shape[] => groupsOf(id).map((group) => buildShape(groupParts(id, group), softnessOf(id)))

// A small round drop, one across.
function bead(): Shape {
  const shape: Shape = { positions: [], normals: [], colors: [], indices: [] }
  for (let j = 0; j <= 4; j++) {
    for (let i = 0; i <= 6; i++) {
      const a = i / 3 * Math.PI
      const b = j / 4 * Math.PI
      const at = [Math.sin(b) * Math.cos(a), Math.cos(b), Math.sin(b) * Math.sin(a)]
      shape.positions.push(...at.map((n) => n / 2))
      shape.normals.push(...at)
      shape.colors.push(1, 1, 1, 1)
      if (j < 4 && i < 6) shape.indices.push(j * 7 + i, j * 7 + i + 1, j * 7 + i + 7, j * 7 + i + 1, j * 7 + i + 8, j * 7 + i + 7)
    }
  }
  return shape
}

// Fine earth: soft blotches, grit and a few small stones; it repeats both ways.
function grained(scene: Scene): RawTexture {
  const side = 256
  const light = new Float32Array(side * side).fill(0.93)
  let seed = 41
  const random = () => (seed = seed * 16807 % 2147483647) / 2147483647
  const dab = (x: number, y: number, r: number, by: number, hard: number) => {
    for (let j = Math.floor(y - r); j <= y + r; j++) for (let i = Math.floor(x - r); i <= x + r; i++) {
      const k = 1 - Math.hypot(i - x, j - y) / r
      if (k > 0) light[((j + side) % side) * side + (i + side) % side] += by * Math.min(1, k * hard)
    }
  }
  for (let n = 0; n < 130; n++) dab(random() * side, random() * side, 10 + random() * 26, (random() - 0.55) * 0.09, 1.4)
  for (let n = 0; n < 2600; n++) dab(random() * side, random() * side, 0.9 + random() * 1.5, (random() - 0.6) * 0.17, 2)
  // Each stone with its shadow.
  for (let n = 0; n < 150; n++) {
    const [x, y, r] = [random() * side, random() * side, 1.6 + random() * 2.8]
    dab(x + 1.2, y + 1.4, r, -0.2, 3)
    dab(x, y, r, 0.22, 3)
  }
  const data = new Uint8Array(side * side * 4).fill(255)
  for (let i = 0; i < light.length; i++) data.fill(Math.round(255 * Math.max(0.5, Math.min(1, light[i]))), i * 4, i * 4 + 3)
  const texture = RawTexture.CreateRGBATexture(data, side, side, scene, true, false, Texture.TRILINEAR_SAMPLINGMODE)
  texture.wrapU = texture.wrapV = Texture.WRAP_ADDRESSMODE
  texture.anisotropicFilteringLevel = 4
  return texture
}

// Light threads drawn out along the stream; it repeats both ways.
function rippled(scene: Scene): RawTexture {
  const [wide, long] = [64, 128]
  const data = new Uint8Array(wide * long * 4).fill(255)
  const turn = 2 * Math.PI
  for (let j = 0; j < long; j++) {
    for (let i = 0; i < wide; i++) {
      const u = i / wide * turn
      const v = j / long * turn
      const bent = u * 3 + 1.1 * Math.sin(v * 2 + u) + 0.7 * Math.sin(v * 5 - u * 2)
      const thread = Math.max(0, Math.sin(bent)) ** 7 * (0.5 + 0.5 * Math.sin(v * 3 + u * 2 + 1))
      const swell = 0.5 + 0.5 * Math.sin(v * 4 + 1.3 * Math.sin(u * 2) + u)
      const light = 0.7 + swell * 0.1 + thread * 0.5
      for (let k = 0; k < 3; k++) data[(j * wide + i) * 4 + k] = Math.round(255 * Math.min(1, light + k * 0.02))
    }
  }
  const texture = RawTexture.CreateRGBATexture(data, wide, long, scene, true, false, Texture.TRILINEAR_SAMPLINGMODE)
  texture.wrapU = texture.wrapV = Texture.WRAP_ADDRESSMODE
  return texture
}

// A billow with a ragged, soft edge.
function softRound(scene: Scene): RawTexture {
  const side = 64
  const data = new Uint8Array(side * side * 4).fill(255)
  for (let j = 0; j < side; j++) {
    for (let i = 0; i < side; i++) {
      const x = (i + 0.5) / side * 2 - 1
      const y = (j + 0.5) / side * 2 - 1
      const a = Math.atan2(y, x)
      const edge = 0.86 + 0.07 * Math.sin(a * 5 + 1) + 0.05 * Math.sin(a * 8)
      const k = Math.max(0, 1 - Math.hypot(x, y) / edge)
      const lumps = 0.86 + 0.14 * Math.sin(x * 7 + 2) * Math.cos(y * 6)
      data[(j * side + i) * 4 + 3] = Math.round(255 * k * k * (3 - 2 * k) * lumps)
    }
  }
  const texture = RawTexture.CreateRGBATexture(data, side, side, scene, false, false, Texture.BILINEAR_SAMPLINGMODE)
  texture.hasAlpha = true
  return texture
}

function wheel(): Shape {
  const shape = buildShape([{ color: '#2b2624', at: [0, 0, 0], size: [wheelRadius * 2 / 1.12, 0.34, wheelRadius * 2 / 1.12], shape: 'post', top: 1 }, { color: '#cfc4b2', at: [0, 0.02, 0], size: [0.42, 0.34, 0.42], shape: 'post', top: 1 }])
  // Laid on its side, with both faces closed.
  const turn = (list: number[]) => { for (let i = 0; i < list.length; i += 3) [list[i], list[i + 1]] = [list[i + 1], -list[i]] }
  turn(shape.positions)
  turn(shape.normals)
  const half = shape.positions.length / 3
  const back = { ...shape, positions: shape.positions.map((v, i) => i % 3 === 2 ? v : -v), normals: shape.normals.map((v, i) => i % 3 === 2 ? v : -v) }
  return {
    positions: [...shape.positions, ...back.positions], normals: [...shape.normals, ...back.normals], colors: [...shape.colors, ...shape.colors],
    indices: [...shape.indices, ...shape.indices.map((i) => i + half)],
  }
}
