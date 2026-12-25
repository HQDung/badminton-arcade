import { Constants } from '@babylonjs/core/Engines/constants'
import { Color3, Color4 } from '@babylonjs/core/Maths/math.color'
import { Quaternion, Vector3 } from '@babylonjs/core/Maths/math.vector'
import { CreateGround } from '@babylonjs/core/Meshes/Builders/groundBuilder'
import { CreateCylinder } from '@babylonjs/core/Meshes/Builders/cylinderBuilder'
import { CreatePlane } from '@babylonjs/core/Meshes/Builders/planeBuilder'
import { CreateSphere } from '@babylonjs/core/Meshes/Builders/sphereBuilder'
import { CreateBoxVertexData } from '@babylonjs/core/Meshes/Builders/boxBuilder'
import '@babylonjs/core/Meshes/thinInstanceMesh'
import { CreateTorus } from '@babylonjs/core/Meshes/Builders/torusBuilder'
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial'
import { PointLight } from '@babylonjs/core/Lights/pointLight'
import { DynamicTexture } from '@babylonjs/core/Materials/Textures/dynamicTexture'
import { Texture } from '@babylonjs/core/Materials/Textures/texture'
import { Mesh } from '@babylonjs/core/Meshes/mesh'
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import { VertexBuffer } from '@babylonjs/core/Buffers/buffer'
import type { AbstractMesh } from '@babylonjs/core/Meshes/abstractMesh'
import type { Scene } from '@babylonjs/core/scene'
import { blockPattern, patternIndex, type BlockPattern } from './blockStyle'
import { gymSign } from './games/badminton/rendering/court/gym'
import { cemeteryGloom, cemeteryMistAlpha, cemeteryShroudAlpha } from './cemetery'
import { makeCemeteryVeil } from './cemeteryVeil'
import { makeCemeteryStage } from './cemeteryStage'
import { deckColors, makePlazaPaverTexture, makeStreetTexture, plazaPaverUv } from './sunsetSky'
import { cityAvenues, cityBeach, cityLanes, cityLots, cityRoundabout, clubLink, clubSpine } from './cityPlan'
import {
  ARENA, BEACH_RAMP, SEABED_RECT, SEABED_TOP, beachRampY,
  grandPrixPath, pitchAt, pointAt, rockObstacles, rollAt, SEA_Y,
  sectorAt, startBeaconOffset, streetHalfWidth, trackLength, turnDelta, validateTrackPath,
  type TrackSample,
} from './games/wheelchair-race/track/grandPrix'
import type { makeGeometry } from './geometry'
import {
  cityBridge, cityBuildings, cityEnterables, cityGate,
  cityLand, cityLanding, cityNorthLand, cityPlayground, cityProps, cityStreet, cityWestLand,
  arenaGap, cityKitePark, cemeteryFogPools, cemeteryGateX, cemeteryIsland, cemeteryMistBanks, cemeteryShroudClouds, cemeteryZone, houseSolids, nursingHome, parkLake, pierDeck, pierRails, trackTerrain, wallThickness, walkSurfaceY,
  binPatrol,
} from './walkmap'

type Block = (hex: string, x: number, y: number, z: number, w: number, h: number, d: number, into?: Mesh[], pat?: BlockPattern) => Mesh

type RibbonBatch = {
  // Plain number arrays, exactly the arrays CreateBox hands the box path:
  // positions and normals keep double precision through the merge, and tint()
  // rounds colours and UV2 through a Float32Array, which the flush repeats.
  positions: number[]
  uvs: number[]
  uv2: number[]
  colors: number[]
  indices: number[]
  parts: number
}

const ribbonBatch = (): RibbonBatch => ({
  positions: [],
  uvs: [],
  uv2: [],
  colors: [],
  indices: [],
  parts: 0,
})

type RibbonPart = (hex: string, side: number, lift: number, w: number, h: number, d: number, along: number,
  step: number, start: Quaternion, end: Quaternion, a: TrackSample, b: TrackSample) => void

function makeRibbonDirect(scene: Scene, block: Block, deckInto: Mesh[], trimInto: Mesh[]) {
  const template = block('#ffffff', 0, 0, 0, 1, 1, 1, [], 'plain')
  const boxPositions = template.getVerticesData('position')!.slice()
  const boxUvs = template.getVerticesData('uv')!.slice()
  const boxIndices = template.getIndices()!.slice()
  const boxVertexCount = boxPositions.length / 3
  const boxIndexCount = boxIndices.length
  template.dispose()
  const pattern = patternIndex('plain')
  const deck = ribbonBatch()
  const trim = ribbonBatch()
  const local = new Vector3()
  const from = new Vector3()
  const to = new Vector3()
  const warped = new Vector3()

  const part: RibbonPart = (hex, side, lift, w, h, d, along, step, start, end, a, b) => {
    const batch = hex === '#d3f65a' ? trim : deck
    const color = Color3.FromHexString(hex)
    const base = batch.parts * boxVertexCount
    const { positions, colors, uvs, uv2 } = batch
    for (let v = 0; v < boxVertexCount; v++) {
      const px = boxPositions[v * 3] * w
      const py = boxPositions[v * 3 + 1] * h
      const pz = boxPositions[v * 3 + 2] * d
      const t = 0.5 + (pz + along) / step
      local.set(side + px, lift + py, 0)
      local.applyRotationQuaternionToRef(start, from)
      from.addInPlaceFromFloats(a.x, a.y, a.z)
      local.applyRotationQuaternionToRef(end, to)
      to.addInPlaceFromFloats(b.x, b.y, b.z)
      Vector3.LerpToRef(from, to, t, warped)
      const at = base + v
      positions[at * 3] = warped.x
      positions[at * 3 + 1] = warped.y
      positions[at * 3 + 2] = warped.z
      colors[at * 4] = color.r
      colors[at * 4 + 1] = color.g
      colors[at * 4 + 2] = color.b
      colors[at * 4 + 3] = 1
      uvs[at * 2] = boxUvs[v * 2]
      uvs[at * 2 + 1] = boxUvs[v * 2 + 1]
      uv2[at * 2] = pattern
      uv2[at * 2 + 1] = 0
    }
    const indices = batch.indices
    const indexBase = batch.parts * boxIndexCount
    for (let i = 0; i < boxIndexCount; i++) indices[indexBase + i] = boxIndices[i] + base
    batch.parts++
  }

  const flush = (batch: RibbonBatch, into: Mesh[]) => {
    if (!batch.parts) return
    const { positions, indices, uvs, uv2, colors } = batch
    const normals: number[] = new Array(positions.length)
    VertexData.ComputeNormals(positions, indices, normals)
    const mesh = new Mesh('walkway block', scene)
    mesh.setVerticesData('position', positions)
    mesh.setVerticesData('normal', normals)
    mesh.setVerticesData('uv', uvs)
    mesh.setVerticesData('uv2', new Float32Array(uv2))
    mesh.setVerticesData('color', new Float32Array(colors))
    mesh.setIndices(indices)
    into.push(mesh)
  }

  return {
    part,
    flush: () => {
      flush(trim, trimInto)
      flush(deck, deckInto)
    },
  }
}

// Scratch samples and quaternions for the per-frame drive loop: posing six
// racers must not allocate.
export { type CityRaceHudState, type RaceResult, type RaceStartOptions } from './games/wheelchair-race/app/cityRace'
import { createCityRace } from './games/wheelchair-race/app/cityRace'

// Palette for the landward district: sun-faded plaster, teal shutters, terracotta roofs.
const plaster = '#efe0c0'
const plasterWarm = '#f3d9a4'
const ochre = '#c98a55'
const teal = '#2f6f6c'
const railMetal = '#403b42'
const timber = '#8a5a3b'
const stone = '#b9ad9d'
const charcoal = '#3c4148'
const terracotta = '#b8503f'
const leafDark = '#2f5a34'
const leafMid = '#4b7f45'
const leafLight = '#6f9c4b'
const water = '#79c1cd'

// Local heading axis of a deck segment: what the stunt roll turns about.
const alongDeck = new Vector3(0, 0, 1)

function staticCityBlocks(scene: Scene, create: Block, into?: Mesh[]) {
  const unit = CreateBoxVertexData({ size: 1 })
  let data = ribbonBatch()
  let normals: number[] = []
  function flush() {
    if (!into || !data.parts) return
    const mesh = new Mesh('walkway block', scene)
    mesh.setVerticesData('position', data.positions)
    mesh.setVerticesData('normal', normals)
    mesh.setVerticesData('uv', data.uvs)
    mesh.setVerticesData('uv2', new Float32Array(data.uv2))
    mesh.setVerticesData('color', new Float32Array(data.colors))
    mesh.setIndices(data.indices)
    into.push(mesh)
    data = ribbonBatch()
    normals = []
  }
  const meshBlock: Block = (...args) => {
    flush()
    return create(...args)
  }
  function block(hex: string, x: number, y: number, z: number, w: number, h: number, d: number, target?: Mesh[], pat?: BlockPattern): void {
    if (!into || target) {
      create(hex, x, y, z, w, h, d, target, pat)
      return
    }
    const color = Color3.FromHexString(hex)
    const pattern = patternIndex(pat ?? blockPattern(hex))
    const base = data.positions.length / 3
    const p = unit.positions!
    const n = unit.normals!
    const uv = unit.uvs!
    const indices = unit.indices!
    for (let i = 0; i < p.length; i += 3) {
      data.positions.push(p[i] * (w || 1) + Math.fround(x), p[i + 1] * (h || 1) + Math.fround(y), p[i + 2] * (d || 1) + Math.fround(z))
      normals.push(n[i], n[i + 1], n[i + 2])
      data.colors.push(color.r, color.g, color.b, 1)
      data.uv2.push(pattern, 0)
    }
    for (let i = 0; i < uv.length; i++) data.uvs.push(uv[i])
    for (let i = 0; i < indices.length; i++) data.indices.push(base + indices[i])
    data.parts++
  }
  return { block, meshBlock, flush }
}

type Rest<F extends (...args: never[]) => unknown> = Parameters<F> extends [unknown, unknown, ...infer R] ? R : never
type Rest3<F extends (...args: never[]) => unknown> = Parameters<F> extends [unknown, unknown, unknown, ...infer R] ? R : never

export function makeCity(scene: Scene, geometry: ReturnType<typeof makeGeometry>, createBlock: Block,
  // Sets the opacity of the ocean surface plane (built in walkway.ts).
  onSeaSurfaceAlpha?: (alpha: number) => void,
  // The batch `block` appends to when no destination is given: the ribbon
  // pushes its prebuilt vertex batches there instead of thousands of boxes.
  blockBatch?: Mesh[],
  // Neon Circuit skin: the neon track layer draws the deck markings, edge
  // lines, kerbs and rail lights itself, so the legacy blocky ones are left
  // out (they sat at almost the same height and bled through the dark deck).
  neonTrack = false) {
  const { block, meshBlock, flush } = staticCityBlocks(scene, createBlock, blockBatch)
  const { paint } = geometry
  // Declared before the first person() call below: the interiors block that defines it
  // runs later, and a const there hit the temporal dead zone.
  const residentMat = (hex: string) => paint(`resident ${hex}`, hex)
  const signs: Mesh[] = []
  const windows: Mesh[] = []
  const extra: Mesh[] = []
  const lit = '#ffe3a8'

  // Pavement plate for the district, with a stone quay edge dropping into the sea.
  const landWidth = cityLand.x1 - cityLand.x0
  const landDepth = cityLand.z1 - cityLand.z0
  const landX = (cityLand.x0 + cityLand.x1) / 2
  const landZ = (cityLand.z0 + cityLand.z1) / 2
  // One paving for the whole city, the club plaza's own: same tint, same slab
  // size, laid out in world space so it runs unbroken from plate to plate.
  const groundMat = paint('city pavement', '#dcd5cc')
  groundMat.diffuseTexture = makePlazaPaverTexture(scene)
  groundMat.specularColor = Color3.Black()
  const pave = (mesh: Mesh, cx: number, cz: number) => {
    const at = mesh.getVerticesData(VertexBuffer.PositionKind)!
    const uvs: number[] = []
    for (let i = 0; i < at.length; i += 3) uvs.push(...plazaPaverUv(at[i] + cx, at[i + 2] + cz))
    mesh.setVerticesData(VertexBuffer.UVKind, uvs)
    mesh.material = groundMat
  }
  const ground = CreateGround('city pavement', { width: landWidth, height: landDepth }, scene)
  ground.position.set(landX, 0.001, landZ)
  pave(ground, landX, landZ)
  ground.isPickable = false
  ground.freezeWorldMatrix()
  block(stone, landX, -0.36, landZ, landWidth + 0.5, 0.68, landDepth + 0.5)
  block('#8f8375', landX, -0.7, landZ, landWidth + 0.5, 0.06, landDepth + 0.5)

  // Expansion shell (P2a): pavement plates for the new west and north land,
  // plus the cemetery island plate south across the sea channel.
  for (const rect of [cityWestLand, cityNorthLand, cemeteryIsland]) {
    const width = rect.x1 - rect.x0
    const depth = rect.z1 - rect.z0
    const cx = (rect.x0 + rect.x1) / 2
    const cz = (rect.z0 + rect.z1) / 2
    const plate = CreateGround('city expansion pavement', { width, height: depth }, scene)
    plate.position.set(cx, 0.001, cz)
    pave(plate, cx, cz)
    plate.isPickable = false
    plate.freezeWorldMatrix()
    block(stone, cx, -0.36, cz, width + 0.5, 0.68, depth + 0.5)
  }

  // Streets: dark charcoal slabs with a pale kerb, so the ways through the city
  // stand out from the light stone round them. One mesh for all of them.
  {
    const streetMat = paint('city street', '#d5dade')
    streetMat.diffuseTexture = makeStreetTexture(scene)
    streetMat.specularColor = Color3.Black()
    const plates: Mesh[] = []
    const slab = (mesh: Mesh, cx: number, y: number, cz: number) => {
      const at = mesh.getVerticesData(VertexBuffer.PositionKind)!
      const uvs: number[] = []
      for (let i = 0; i < at.length; i += 3) uvs.push((at[i] + cx) / 4, (at[i + 2] + cz) / 4)
      mesh.setVerticesData(VertexBuffer.UVKind, uvs)
      mesh.position.set(cx, y, cz)
      plates.push(mesh)
    }
    const kerb = '#eef0ec'
    const streets = [...cityLanes.map((rect) => ({ rect, y: 0.008 })), ...cityAvenues.map((rect) => ({ rect, y: 0.012 })),
      // The club's own two lie over its lawn, so they sit a little higher.
      { rect: clubSpine, y: 0.008 }, { rect: clubLink, y: 0.034 }]
    const inside = (x: number, z: number, but: number) => streets.some(({ rect }, i) => i !== but && x > rect.x0 && x < rect.x1 && z > rect.z0 && z < rect.z1)
      || Math.hypot(x - cityRoundabout.x, z - cityRoundabout.z) < cityRoundabout.r
    // A kerb runs along each side and breaks wherever another street opens.
    const edge = (alongX: boolean, side: number, from: number, to: number, but: number) => {
      let start = from
      const lay = (end: number) => {
        if (end - start > 0.3) block(kerb, alongX ? (start + end) / 2 : side, streets[but].y > 0.02 ? 0.031 : 0.009, alongX ? side : (start + end) / 2, alongX ? end - start : 0.22, 0.018, alongX ? 0.22 : end - start, undefined, 'plain')
      }
      for (let at = from; at <= to; at += 0.2) if (alongX ? inside(at, side, but) : inside(side, at, but)) { lay(at); start = at + 0.2 }
      lay(to)
    }
    for (const [i, { rect, y }] of streets.entries()) {
      const width = rect.x1 - rect.x0
      const depth = rect.z1 - rect.z0
      slab(CreateGround('city street', { width, height: depth }, scene), (rect.x0 + rect.x1) / 2, y, (rect.z0 + rect.z1) / 2)
      // The way in to the gate has its own inlaid borders.
      if (rect === clubSpine) continue
      if (width > depth) for (const z of [rect.z0, rect.z1]) edge(true, z, rect.x0, rect.x1, i)
      else for (const x of [rect.x0, rect.x1]) edge(false, x, rect.z0, rect.z1, i)
    }
    const round = CreateCylinder('city roundabout', { diameter: cityRoundabout.r * 2, height: 0.01, tessellation: 48 }, scene)
    slab(round, cityRoundabout.x, 0.011, cityRoundabout.z)
    const merged = Mesh.MergeMeshes(plates, true, true)!
    merged.name = 'city streets'
    merged.material = streetMat
    merged.isPickable = false
    merged.freezeWorldMatrix()

    // Every free lot is marked by a thin border on the ground, nothing more.
    for (const { rect, free } of cityLots) {
      if (!free) continue
      const cx = (rect.x0 + rect.x1) / 2
      const cz = (rect.z0 + rect.z1) / 2
      for (const z of [rect.z0, rect.z1]) block('#8c8189', cx, 0.007, z, rect.x1 - rect.x0, 0.014, 0.16, undefined, 'plain')
      for (const x of [rect.x0, rect.x1]) block('#8c8189', x, 0.007, cz, 0.16, 0.014, rect.z1 - rect.z0, undefined, 'plain')
    }
    // The beach: sand down to the little pier, with two parasols.
    block('#ecd6a2', (cityBeach.x0 - 1.2 + cityBeach.x1) / 2, 0.006, (cityBeach.z0 + cityBeach.z1) / 2, cityBeach.x1 - cityBeach.x0 + 1.2, 0.012, cityBeach.z1 - cityBeach.z0, undefined, 'plain')
    for (const [x, z, hex] of [[-150, 45.5, '#e8513a'], [-156, 37, '#3f8fc0']] as const) {
      block('#f4efe3', x, 1.1, z, 0.1, 2.2, 0.1)
      block(hex, x, 2.2, z, 2.4, 0.14, 2.4)
      block('#fff8e8', x, 2.32, z, 1.3, 0.12, 1.3)
      block('#fff8e8', x + 1.1, 0.03, z, 0.9, 0.04, 2)
    }
  }

  // P3b: park lake with ducks and picnic, plus the small pier and its boat.
  {
    const lakeX = (parkLake.x0 + parkLake.x1) / 2
    const lakeZ = (parkLake.z0 + parkLake.z1) / 2
    const lakeW = parkLake.x1 - parkLake.x0
    const lakeD = parkLake.z1 - parkLake.z0
    block('#3f7f8a', lakeX, 0.02, lakeZ, lakeW, 0.03, lakeD)
    for (const [dx, dz, w, d] of [[0, -1, lakeW + 0.6, 0.3], [0, 1, lakeW + 0.6, 0.3], [-1, 0, 0.3, lakeD + 0.6], [1, 0, 0.3, lakeD + 0.6]] as const) {
      block('#b9b0a0', lakeX + dx * (lakeW / 2), 0.06, lakeZ + dz * (lakeD / 2), w, 0.12, d)
    }
    for (const [dx, dz] of [[-4, 2], [5, -3]] as const) {
      block('#f4efe3', lakeX + dx, 0.12, lakeZ + dz, 0.4, 0.22, 0.5)
      block('#e8b23f', lakeX + dx, 0.18, lakeZ + dz - 0.28, 0.16, 0.16, 0.16)
      block('#f4efe3', lakeX + dx, 0.28, lakeZ + dz - 0.2, 0.14, 0.18, 0.14)
    }
    for (const [bx, bz] of [[-110.8, 60], [-110.8, 66]] as const) {
      block('#8a5a3b', bx, 0.28, bz, 1.6, 0.12, 0.4)
      block('#8a5a3b', bx, 0.5, bz - 0.16, 1.6, 0.3, 0.1)
      for (const seat of [-0.6, 0.6]) block('#5d4029', bx + seat, 0.14, bz, 0.12, 0.28, 0.36)
    }
    block('#d34b3f', -134, 0.02, 63, 2.0, 0.02, 1.6)
    block('#a9704a', -133.4, 0.18, 63.5, 0.5, 0.28, 0.4)
    const px = (pierDeck.x0 + pierDeck.x1) / 2
    const pz = (pierDeck.z0 + pierDeck.z1) / 2
    block('#b78351', px, 0.04, pz, pierDeck.x1 - pierDeck.x0, 0.08, pierDeck.z1 - pierDeck.z0)
    for (let x = pierDeck.x0; x <= pierDeck.x1; x += 1.6) {
      for (const z of [pierDeck.z0 + 0.3, pierDeck.z1 - 0.3]) block('#5d4029', x, -0.4, z, 0.2, 0.9, 0.2)
    }
    for (const rail of pierRails) {
      block('#8a5a3b', (rail.x0 + rail.x1) / 2, 0.5, (rail.z0 + rail.z1) / 2, rail.x1 - rail.x0, 0.08, 0.12)
    }
    block('#8a5a3b', -175, 0.05, 45.5, 4.0, 0.4, 1.6)
    block('#d3a166', -175, 0.3, 45.5, 4.2, 0.16, 1.8)
    block('#6d6a63', -175, 1.0, 45.5, 0.14, 1.6, 0.14)
    block('#fff8e8', -174.4, 1.1, 45.5, 1.0, 1.0, 0.06)
    block('#8a5a3b', -176, 0.3, 39.0, 1.4, 0.12, 0.4)
    signs.push(gymSign(scene, geometry, 'BẾN TÀU NHỎ', '#7ee08a', -172, 2.2, 41, 2.4, 0.6, Math.PI / 2))
  }

  // P4b: residential lane houses.
  {
    const plaster = ['#e8d9b8', '#d9c3a0', '#cfd9c2']
    for (const [index, rect] of houseSolids.entries()) {
      const cx = (rect.x0 + rect.x1) / 2
      const cz = (rect.z0 + rect.z1) / 2
      block(plaster[index % plaster.length], cx, 1.5, cz, 5, 3.0, 4.5)
      block('#b05a45', cx, 3.15, cz, 5.4, 0.3, 4.9)
      block('#5d3829', cx + 1.8, 3.6, cz + 1.2, 0.5, 1.2, 0.5)
      block('#6b4b32', cx, 0.8, cz - 2.30, 1.0, 1.6, 0.1)
      block('#9ec6e0', cx - 1.5, 1.9, cz - 2.30, 0.9, 0.9, 0.08)
      block('#8d9aa8', cx + 2.6, 0.3, cz - 2.6, 0.18, 0.6, 0.18)
      block('#d34b3f', cx + 2.6, 0.7, cz - 2.6, 0.22, 0.22, 0.22)
    }
    person(-116.2, 39.4, '#d9a27c', '#4b5f7d', Math.PI)
    person(-123.4, 39.4, '#e6c08b', '#3c4148', Math.PI)
  }

  // Cemetery state, animated by animateCemetery near the return: the banks of
  // mist over the walks, the oil lanterns, the incense smoke and the soft
  // spirit at the chapel. No chase and no panel: everything answers in place.
  const cemeteryMistMeshes: Mesh[] = []
  const cemeteryMistBase: [number, number, number, number][] = []
  const cemeteryPoolMeshes: Mesh[] = []
  const cemeteryPoolBase: [number, number][] = []
  const cemeteryShroudMeshes: Mesh[] = []
  const cemeteryShroudBase: [number, number, number, number, number][] = []
  let cemeterySkyVeil: Mesh | undefined
  let cemeterySkyMat: StandardMaterial | undefined
  let cemeteryLight: PointLight | undefined
  // The island's scenery and its ghosts live in their own module.
  const cemeteryStage = makeCemeteryStage(scene, geometry)
  let cemeteryActive = false
  let cemeteryFrameAt = 0
  // Nghĩa trang Bình Minh is built by cemeteryStage; the city adds
  // the weather round it: mist, a cloud ring and a night sky.
  {
    // Soft cloud sprite shared by the island's shroud and the mist over the
    // walks: one feathered puff texture so the banks read as vapour instead
    // of solid shapes.
    const mistTexture = new DynamicTexture('cemetery mist puff', { width: 128, height: 128 }, scene, true)
    mistTexture.hasAlpha = true
    {
      const ctx = mistTexture.getContext()
      ctx.clearRect(0, 0, 128, 128)
      const lobe = (cx: number, cy: number, r: number, core: string, mid: string, edge: string) => {
        const g = ctx.createRadialGradient(cx, cy, r * 0.04, cx, cy, r)
        g.addColorStop(0, core)
        g.addColorStop(0.46, mid)
        g.addColorStop(0.8, edge)
        g.addColorStop(1, 'rgba(170, 190, 205, 0)')
        ctx.fillStyle = g
        ctx.beginPath()
        ctx.arc(cx, cy, r, 0, Math.PI * 2)
        ctx.fill()
      }
      lobe(64, 60, 58, 'rgba(247,244,235,1)', 'rgba(228,236,238,0.82)', 'rgba(188,204,214,0.34)')
      lobe(43, 47, 32, 'rgba(250,247,240,0.92)', 'rgba(235,241,242,0.6)', 'rgba(200,214,222,0.2)')
      lobe(84, 52, 33, 'rgba(238,243,244,0.88)', 'rgba(222,232,236,0.56)', 'rgba(190,206,216,0.2)')
      lobe(62, 84, 34, 'rgba(186,203,214,0.6)', 'rgba(184,202,214,0.42)', 'rgba(176,196,210,0.16)')
      mistTexture.update()
    }
    const cloudMistMat = (name: string, tone = '#ffffff') => {
      // Unlit vapour: the emissive white lets the soft sprite show at its own
      // colour whatever the hour, while the scene lights (and the gloom) only
      // touch the solid world around it.
      const mat = geometry.paint(name, tone, 1)
      mat.disableLighting = true
      mat.diffuseTexture = mistTexture
      mat.useAlphaFromDiffuseTexture = true
      mat.backFaceCulling = false
      mat.alpha = 1
      return mat
    }

    // A ring of cloud bank wrapping the island: seen from across the channel
    // it reads as mist around the whole land, with the bridge mouth open.
    // The billboards drift slowly in animateCemetery from anywhere in town.
    const shroudMat = cloudMistMat('cemetery shroud mist')
    for (const [index, cloud] of cemeteryShroudClouds.entries()) {
      const mesh = CreatePlane(`cemetery shroud ${index}`, { width: cloud.w, height: cloud.h }, scene)
      mesh.position.set(cloud.x, cloud.y, cloud.z)
      mesh.material = shroudMat
      mesh.billboardMode = Mesh.BILLBOARDMODE_ALL
      mesh.isPickable = false
      mesh.visibility = 0
      mesh.setEnabled(false)
      extra.push(mesh)
      cemeteryShroudMeshes.push(mesh)
      cemeteryShroudBase.push([cloud.x, cloud.z, cloud.y, cloud.weight, index * 1.37])
    }

    // Banks of mist across the walks ahead: broad soft puffs that fill the
    // distance and melt to nothing as the visitor comes near (the fade is run
    // by animateCemetery from cemeteryMistAlpha).
    const mistMat = cloudMistMat('cemetery mist bank', '#8d9cbc')
    for (const [index, bank] of cemeteryMistBanks.entries()) {
      for (let puff = 0; puff < 5; puff++) {
        const k = (puff - 2) / 2
        const mx = bank.x + k * bank.rx * 0.78
        const mz = bank.z + k * bank.rz * 0.16
        const my = 1.75 + (puff % 2) * 0.55
        const mesh = CreatePlane(`cemetery mist ${index} ${puff}`, {
          width: bank.rx * 0.92, height: 4.4 + (puff % 2) * 0.8,
        }, scene)
        mesh.position.set(mx, my, mz)
        mesh.material = mistMat
        mesh.billboardMode = Mesh.BILLBOARDMODE_ALL
        mesh.isPickable = false
        mesh.visibility = 0
        extra.push(mesh)
        cemeteryMistMeshes.push(mesh)
        cemeteryMistBase.push([mx, mz, my, puff === 2 ? 1 : 0.8])
      }
    }
    // Low pools of ground mist over the lawns.
    const poolMistMat = cloudMistMat('cemetery mist pool', '#8d9cbc')
    for (const [index, pool] of cemeteryFogPools.entries()) {
      for (let puff = 0; puff < 2; puff++) {
        const px = pool.x + puff * 0.6
        const pz = pool.z + puff * 0.3
        const mesh = CreatePlane(`cemetery fog pool ${index} ${puff}`, {
          width: pool.rx * (puff ? 2.0 : 2.3), height: puff ? 1.5 : 1.8,
        }, scene)
        mesh.position.set(px, puff ? 0.72 : 0.82, pz)
        mesh.material = poolMistMat
        mesh.billboardMode = Mesh.BILLBOARDMODE_ALL
        mesh.isPickable = false
        mesh.visibility = 0
        extra.push(mesh)
        cemeteryPoolMeshes.push(mesh)
        cemeteryPoolBase.push([px, pz])
      }
    }

    // A dark overcast veil that closes over the sky when the plot turns
    // gloomy: a back-faced dome drawn just after the opaque world so it tints
    // only the sky, never the buildings, trees or the visitor.
    {
      const veilMat = geometry.paint('cemetery sky veil', '#0c161e', 0.4)
      veilMat.diffuseColor = Color3.Black()
      veilMat.emissiveColor = Color3.FromHexString('#0c161e')
      veilMat.specularColor = Color3.Black()
      veilMat.disableLighting = true
      veilMat.backFaceCulling = false
      veilMat.disableDepthWrite = true
      veilMat.fogEnabled = false
      veilMat.alpha = 0
      const veil = geometry.ball('cemetery sky veil', 0, 2, 0, 700, 700, 700, veilMat, 16)
      veil.isPickable = false
      veil.infiniteDistance = true
      veil.alphaIndex = 0
      veil.setEnabled(false)
      extra.push(veil)
      cemeterySkyVeil = veil
      cemeterySkyMat = veilMat
    }

    // A warm lantern light that follows the visitor along the walks.
    cemeteryLight = new PointLight('cemetery lantern light', new Vector3(cemeteryGateX, 3, -30), scene)
    cemeteryLight.diffuse = Color3.FromHexString('#ffd9a4')
    cemeteryLight.intensity = 0
    cemeteryLight.range = 12
    cemeteryLight.setEnabled(false)
  }

  // The district is pedestrian: no asphalt road with lane markings. The
  // pavement plate underneath runs unbroken from the square to the bridge.

  // Footbridge over the water, with plank decking, pilings and open railings.
  const bridgeZ = (cityBridge.z0 + cityBridge.z1) / 2
  const bridgeWidth = cityBridge.z1 - cityBridge.z0
  {
    const { x0: spanX0, x1: spanX1 } = cityBridge
    const spanW = spanX1 - spanX0
    const spanX = (spanX0 + spanX1) / 2
    // Same deck height and plank palette as the fishing wharf.
    block(deckColors.frame, spanX, -0.02, bridgeZ, spanW + 0.4, 0.16, bridgeWidth + 0.3)
    for (let x = spanX0 + 0.4; x < spanX1; x += 0.3) {
      block(Math.round(x * 10) % 2 ? deckColors.light : deckColors.dark, x, 0.057, bridgeZ, 0.28, 0.01, bridgeWidth - 0.2)
    }
    for (const z of [cityBridge.z0 + 0.1, cityBridge.z1 - 0.1]) {
      block(railMetal, spanX, 1.02, z, spanW, 0.1, 0.11)
      block(railMetal, spanX, 0.5, z, spanW, 0.09, 0.09)
      for (let x = spanX0 + 0.5; x <= spanX1 - 0.3; x += 1.35) {
        block(railMetal, x, 0.55, z, 0.1, 1.0, 0.1)
      }
    }
    for (let x = spanX0 + 1.6; x < spanX1; x += 4.2) {
      for (const z of [cityBridge.z0 + 0.35, cityBridge.z1 - 0.35]) {
        block(deckColors.post, x, -0.52, z, 0.3, 1.25, 0.3)
      }
    }
  }
  // Warm bridge lamps on alternating sides, outside the walking width.
  for (const [x, z] of [[-33.2, cityBridge.z0 - 0.12], [-17.2, cityBridge.z1 + 0.12]] as const) {
    block(teal, x, 1.55, z, 0.12, 1.15, 0.12)
    block(lit, x, 2.18, z, 0.26, 0.26, 0.26, windows)
  }

  // --- Shops along the street ---
  const palette: Record<string, { body: string; trim: string; sign: string; accent: string }> = {
    grocery: { body: '#a8c9a0', trim: teal, sign: 'TẠP HOÁ', accent: '#d9efb0' },
    pho: { body: '#d9a27c', trim: '#7c3f2c', sign: 'QUÁN PHỞ CÔ BA', accent: '#ffe1b3' },
  }
  for (const building of cityBuildings) {
    const style = palette[building.id]
    const width = building.x1 - building.x0
    const depth = building.z1 - building.z0
    const cx = (building.x0 + building.x1) / 2
    const cz = (building.z0 + building.z1) / 2
    const north = building.z1 < 30 // facade looks toward +z (the street)
    const faceZ = north ? building.z1 + 0.02 : building.z0 - 0.02
    const front = north ? 1 : -1
    const shell = cityEnterables.find((entry) => entry.id === building.id)
    if (shell) {
      // Hollow shop: floor, walls around a door gap, and a ceiling under the roof.
      block('#d8c8a8', cx, 0.04, cz, width - 0.2, 0.08, depth - 0.2)
      block(style.body, cx, building.height - 0.14, cz, width, 0.28, depth)
      for (const wall of shell.walls) {
        block(style.body, (wall.x0 + wall.x1) / 2, building.height / 2, (wall.z0 + wall.z1) / 2,
          wall.x1 - wall.x0, building.height, wall.z1 - wall.z0)
        block(style.trim, (wall.x0 + wall.x1) / 2, 0.32, (wall.z0 + wall.z1) / 2,
          wall.x1 - wall.x0 + 0.02, 0.64, wall.z1 - wall.z0 + 0.02)
      }
      // Lintel above the open door and a welcome mat inside it.
      const door = shell.door
      const doorX = door.side === 'east' || door.side === 'west' ? cx : door.at
      const doorZ = door.side === 'east' || door.side === 'west' ? door.at : cz
      block(style.trim, doorX, 2.72, doorZ, door.side === 'east' || door.side === 'west' ? wallThickness : door.width, 0.36,
        door.side === 'east' || door.side === 'west' ? door.width : wallThickness)
      block('#8a6b4f', doorX, 0.06, doorZ, door.side === 'east' || door.side === 'west' ? 0.8 : door.width - 0.3, 0.02,
        door.side === 'east' || door.side === 'west' ? door.width - 0.3 : 0.8)
    } else {
      block(style.body, cx, building.height / 2, cz, width, building.height, depth)
      block(style.trim, cx, 0.32, cz, width + 0.08, 0.64, depth + 0.08)
    }
    block('#6d675e', cx, building.height + 0.09, cz, width + 0.42, 0.18, depth + 0.42)
    block(style.trim, cx, building.height - 0.5, cz, width + 0.06, 0.14, depth + 0.06)
    // Shopfront: an open doorway for enterable shops, canopy and hanging sign.
    if (shell) {
      const half = shell.door.width / 2
      for (const side of [-1, 1]) {
        block('#33403f', cx + side * (half + 0.12), 1.22, faceZ + front * 0.05, 0.24, 2.44, 0.1)
      }
      block('#33403f', cx, 2.5, faceZ + front * 0.05, shell.door.width + 0.48, 0.2, 0.1)
    } else {
      block('#33403f', cx, 1.22, faceZ + front * 0.05, 1.5, 2.44, 0.08)
      block('#8a6b4f', cx, 1.22, faceZ + front * 0.09, 1.24, 2.2, 0.05)
    }
    block(style.trim, cx, 2.62, faceZ + front * 0.42, width * 0.86, 0.1, 0.95)
    for (let stripe = 0; stripe < Math.floor(width * 0.86 / 0.62); stripe++) {
      if (stripe % 2) block('#f2e6cf', building.x0 + width * 0.07 + stripe * 0.62 + 0.3, 2.7, faceZ + front * 0.42, 0.6, 0.05, 0.92)
    }
    signs.push(gymSign(scene, geometry, style.sign, style.accent, cx, 3.34, faceZ + front * 0.33, width * 0.72, 0.66, north ? 0 : Math.PI))
    // Rooftop water tank / plant for a lived-in skyline.
    block('#9a8b76', cx - width * 0.3, building.height + 0.55, cz, 0.85, 0.9, 0.85)
    block('#b05a45', cx - width * 0.3, building.height + 1.06, cz, 0.95, 0.12, 0.95)
  }

  // --- Interiors: the shops and the nursing-home lobby, with people living in them ---
  const interiorOf = (id: (typeof cityEnterables)[number]['id']) => cityEnterables.find((entry) => entry.id === id)!.interior
  const walkers: { root: TransformNode; x0: number; x1: number; z0: number; z1: number; speed: number; phase: number }[] = []
  function person(x: number, z: number, shirt: string, pants: string, yaw = 0, skinTone = '#e8b98f', hairTone = '#3a2a22') {
    const root = new TransformNode('city resident', scene)
    const part = (hex: string, px: number, py: number, pz: number, w: number, h: number, d: number) => {
      const mesh = geometry.box('resident part', px, py, pz, w, h, d, residentMat(hex))
      mesh.parent = root
      return mesh
    }
    part(pants, -0.14, 0.38, 0, 0.22, 0.76, 0.28)
    part(pants, 0.14, 0.38, 0, 0.22, 0.76, 0.28)
    part('#3c4148', -0.14, 0.07, 0.06, 0.24, 0.14, 0.36)
    part('#3c4148', 0.14, 0.07, 0.06, 0.24, 0.14, 0.36)
    part(shirt, 0, 1.02, 0, 0.56, 0.56, 0.32)
    part(skinTone, -0.35, 0.96, 0, 0.16, 0.5, 0.18)
    part(skinTone, 0.35, 0.96, 0, 0.16, 0.5, 0.18)
    part(skinTone, 0, 1.48, 0, 0.4, 0.4, 0.36)
    part(hairTone, 0, 1.68, -0.02, 0.42, 0.12, 0.38)
    root.position.set(x, 0, z)
    root.rotation.y = yaw
    extra.push(...root.getChildMeshes() as Mesh[])
    return root
  }
  function walker(x: number, z0: number, z1: number, shirt: string, pants: string, speed: number, phase: number) {
    const root = person(x, z0, shirt, pants)
    walkers.push({ root, x0: x, x1: x, z0, z1, speed, phase })
    return root
  }
  // Waypoint walker for a straight segment (used by the street cart and the park kid).
  function pathWalker(x0: number, z0: number, x1: number, z1: number, shirt: string, pants: string, speed: number, phase: number) {
    const root = person(x0, z0, shirt, pants)
    walkers.push({ root, x0, x1, z0, z1, speed, phase })
    return root
  }
  // The elders of the nursing home: a stooped figure with grey hair, thick
  // glasses and shoulder pivots so they can eat, stretch and gossip in place.
  type ElderPose = 'eat' | 'tai-chi' | 'squat' | 'pour' | 'fan' | 'gossip' | 'cheer'
  const elders: {
    root: TransformNode; armL: TransformNode; armR: TransformNode; head: TransformNode
    kind: ElderPose; yaw: number; phase: number; speed: number
  }[] = []
  function elder(x: number, z: number, yaw: number, shirt: string, pants: string, hairTone: string, skinTone: string,
    kind: ElderPose, phase = 0, speed = 1) {
    const root = new TransformNode('city elder', scene)
    const part = (hex: string, px: number, py: number, pz: number, w: number, h: number, d: number, into: TransformNode = root) => {
      const mesh = geometry.box('elder part', px, py, pz, w, h, d, residentMat(hex))
      mesh.parent = into
      extra.push(mesh)
      return mesh
    }
    part(pants, -0.13, 0.34, 0, 0.2, 0.68, 0.26)
    part(pants, 0.13, 0.34, 0, 0.2, 0.68, 0.26)
    part('#3c4148', -0.13, 0.07, 0.05, 0.22, 0.14, 0.32)
    part('#3c4148', 0.13, 0.07, 0.05, 0.22, 0.14, 0.32)
    part(shirt, 0, 0.92, -0.02, 0.5, 0.52, 0.3)
    const head = new TransformNode('elder head', scene)
    head.parent = root
    head.position.set(0, 1.35, -0.04)
    part(skinTone, 0, 0.12, 0, 0.36, 0.36, 0.33, head)
    part(hairTone, 0, 0.3, 0.02, 0.39, 0.14, 0.37, head)
    part(hairTone, 0, 0.42, -0.1, 0.16, 0.14, 0.16, head)
    part('#c98a55', 0.11, 0.44, -0.1, 0.22, 0.03, 0.03, head)
    part('#2b2e33', -0.09, 0.14, 0.171, 0.11, 0.06, 0.02, head)
    part('#2b2e33', 0.09, 0.14, 0.171, 0.11, 0.06, 0.02, head)
    const arm = (side: 1 | -1) => {
      const node = new TransformNode('elder arm', scene)
      node.parent = root
      node.position.set(side * 0.32, 1.12, -0.02)
      part(shirt, 0, -0.13, 0, 0.14, 0.3, 0.17, node)
      part(skinTone, 0, -0.4, 0.03, 0.13, 0.26, 0.14, node)
      return node
    }
    const armL = arm(-1)
    const armR = arm(1)
    root.position.set(x, 0, z)
    root.rotation.y = yaw
    elders.push({ root, armL, armR, head, kind, yaw, phase, speed })
    return root
  }
  const lamp = (x: number, z: number, y = 3.4) => meshBlock(lit, x, y, z, 0.34, 0.16, 0.34, windows)

  // Tạp hoá: shelves of goods, crates and a shopkeeper behind the counter.
  {
    const room = interiorOf('grocery')
    for (let shelf = 0; shelf < 3; shelf++) {
      const y = 0.62 + shelf * 0.66
      for (const side of [0, 1]) {
        const z = room.z0 + 1.1 + side * 1.6
        block(timber, room.x0 + 1.8, y, z, 3.0, 0.1, 0.4)
        for (let item = 0; item < 8; item++) {
          block(['#d9efb0', '#f2a7c3', '#ffe08a', '#cfe2f3'][(item + shelf) % 4],
            room.x0 + 0.5 + item * 0.38, y + 0.22, z, 0.26, 0.32, 0.24)
        }
      }
    }
    for (let crate = 0; crate < 4; crate++) {
      block('#a9704a', room.x0 + 0.45, 0.22 + (crate % 2) * 0.42, room.z1 - 1.4 - Math.floor(crate / 2) * 0.7,
        0.62, 0.4, 0.62)
      block('#cfe2f3', room.x0 + 0.45, 0.44 + (crate % 2) * 0.42, room.z1 - 1.4 - Math.floor(crate / 2) * 0.7,
        0.5, 0.1, 0.5)
    }
    person(-50.6, 19.9, '#a8c9a0', '#3c4148', Math.PI)
    block('#8a5a3b', -50.6, 0.52, 20.8, 2.4, 1.04, 0.6)
    block(timber, -50.6, 1.06, 20.8, 2.5, 0.1, 0.7)
    block('#f2e6cf', -50.2, 1.14, 20.8, 0.5, 0.08, 0.4)
    block('#3c4148', -51.0, 1.2, 20.8, 0.3, 0.22, 0.3)
    lamp(-48.8, 20.2)
    lamp(-50.6, 23.2)
    walker(-47.2, 18.2, 23.2, '#e8d27a', '#4b5f7d', 0.5, 1.2)
  }

  // Quán phở: tables, stools, a steaming pot and the cook.
  {
    const room = interiorOf('pho')
    for (const [x, z] of [[-43.6, 19.5], [-39.7, 19.5], [-43.6, 23.0]] as const) {
      block('#a9704a', x, 0.62, z, 1.0, 0.1, 0.8)
      block('#8a5a3b', x, 0.31, z, 0.18, 0.62, 0.18)
      for (const side of [-1, 1]) {
        block('#5d4029', x + side * 0.72, 0.28, z, 0.3, 0.56, 0.3)
        block('#5d4029', x, 0.28, z + side * 0.58, 0.3, 0.56, 0.3)
      }
      block('#f2e6cf', x, 0.72, z, 0.7, 0.04, 0.52)
      block('#e8e2d2', x - 0.2, 0.78, z, 0.16, 0.12, 0.16)
    }
    block('#8a5a3b', -43.5, 1.02, 20.8, 2.8, 0.1, 0.6)
    block('#6d675e', -43.5, 0.5, 20.8, 2.6, 1.0, 0.5)
    block('#9aa3a0', -42.6, 1.3, 20.8, 0.7, 0.46, 0.7)
    block('#e8e2d2', -42.6, 1.58, 20.8, 0.72, 0.1, 0.72)
    block('#f4efe3', -42.6, 1.85, 20.8, 0.2, 0.5, 0.2, windows)
    person(-43.5, 19.9, '#d9a27c', '#f2e6cf', Math.PI)
    lamp(-41.5, 20.4)
    lamp(-43.4, 22.6)
    walker(-39.9, 18.6, 22.6, '#cfe2f3', '#3c4148', 0.42, 2.4)
  }

  // Viện dưỡng lão: a bright day room full of elders — a long dining table in
  // the south-west, a tai chi mat in the north-west, a tea-and-gossip corner in
  // the north-east and the reception desk by the door.
  {
    // The room is measured from where it was first laid out; this carries it
    // to where the home stands now.
    const dx = nursingHome.x1 + 62.9
    const dz = nursingHome.z0 - 21
    const room = {
      block: (hex: string, x: number, y: number, z: number, w: number, h: number, d: number, into?: Mesh[]) => block(hex, x + dx, y, z + dz, w, h, d, into),
      lamp: (x: number, z: number, y?: number) => lamp(x + dx, z + dz, y),
      person: (x: number, z: number, ...look: Rest<typeof person>) => person(x + dx, z + dz, ...look),
      elder: (x: number, z: number, ...look: Rest<typeof elder>) => elder(x + dx, z + dz, ...look),
      walker: (x: number, z0: number, z1: number, ...look: Rest3<typeof walker>) => walker(x + dx, z0 + dz, z1 + dz, ...look),
    }
    // Reception desk by the door: clipboard, phone and a reading poster.
    room.block(timber, -69.7, 1.05, 28.9, 0.6, 0.1, 4.0)
    room.block('#8a5a3b', -69.7, 0.52, 28.9, 0.55, 1.04, 3.9)
    room.block('#f2e6cf', -69.4, 1.12, 28.9, 0.06, 0.32, 1.2)
    room.block('#cfe2f3', -69.4, 1.12, 27.6, 0.06, 0.5, 0.7)
    room.block('#f2e6cf', -63.35, 1.6, 25.4, 0.06, 1.2, 1.6)
    for (let paper = 0; paper < 3; paper++) {
      room.block(['#d9efb0', '#ffe3a8', '#cfe2f3'][paper], -63.31, 1.78 - paper * 0.32, 25.4, 0.03, 0.24, 0.9)
    }
    room.lamp(-68.2, 26.4, 3.1)
    room.lamp(-68.2, 30.8, 3.1)
    room.lamp(-75.6, 28.6, 3.1)

    // Dining hall (south-west): one long table, two benches, bowls, chopsticks
    // and a steaming pot of soup.
    room.block(timber, -76.6, 1.0, 23.2, 4.6, 0.12, 1.3)
    for (const z of [22.68, 23.72]) room.block('#8a5a3b', -76.6, 0.46, z, 4.4, 0.12, 0.36)
    for (const x of [-78.5, -74.7]) {
      for (const z of [22.85, 23.55]) room.block('#5d4029', x, 0.24, z, 0.16, 0.48, 0.16)
    }
    for (const [x, z, hex] of [[-78.0, 23.15, '#f4efe3'], [-77.3, 23.3, '#f2e6cf'], [-76.5, 23.1, '#f4efe3'],
      [-75.7, 23.3, '#f2e6cf'], [-75.0, 23.15, '#f4efe3']] as const) {
      room.block(hex, x, 1.1, z, 0.3, 0.1, 0.3)
      room.block('#d9a27c', x, 1.17, z, 0.24, 0.06, 0.24)
      room.block('#3c4148', x + 0.22, 1.13, z, 0.04, 0.03, 0.26)
    }
    room.block('#f2e6cf', -76.4, 1.11, 22.95, 0.9, 0.08, 0.62)
    room.block('#d9a27c', -76.4, 1.18, 22.95, 0.74, 0.08, 0.5)
    room.block('#9aa3a0', -78.9, 1.3, 23.2, 0.5, 0.34, 0.5)
    room.block('#f4efe3', -78.9, 1.48, 23.2, 0.26, 0.12, 0.26)
    room.block('#cfe2f3', -78.9, 1.7, 23.2, 0.18, 0.3, 0.18, windows)

    // Tai chi mat (north-west): painted mat, a chalkboard of poses, little
    // dumbbells and a boombox on a stool playing the tai-chi tape.
    room.block('#7fb8a8', -77.5, 0.02, 30.3, 5.2, 0.03, 3.6)
    room.block('#e2d4b8', -77.5, 0.026, 30.3, 4.8, 0.02, 3.2)
    room.block('#c98a55', -80.4, 0.6, 28.6, 0.5, 1.2, 0.4)
    room.block('#3c4148', -80.4, 1.28, 28.55, 0.62, 0.5, 0.05)
    room.block('#f2e6cf', -80.4, 1.28, 28.52, 0.5, 0.36, 0.02)
    for (const z of [29.4, 31.2]) {
      room.block('#3c4148', -74.9, 0.14, z, 0.14, 0.14, 0.14)
      room.block('#6d675e', -75.04, 0.16, z, 0.1, 0.1, 0.1)
      room.block('#6d675e', -74.76, 0.16, z, 0.1, 0.1, 0.1)
    }
    room.block('#5d4029', -80.6, 0.28, 31.8, 0.36, 0.56, 0.36)
    room.block('#2f3a44', -80.6, 0.66, 31.8, 0.78, 0.42, 0.3)
    room.block('#d3f65a', -80.6, 0.66, 31.64, 0.56, 0.26, 0.02)
    for (const side of [-1, 1]) room.block('#cfe2f3', -80.6 + side * 0.28, 0.66, 31.62, 0.2, 0.2, 0.02)

    // Tea and gossip corner (north-east): low table, four stools, a teapot, tiny
    // cups and a little radio.
    room.block('#a9704a', -66.3, 0.62, 31.6, 1.7, 0.1, 1.2)
    room.block('#8a5a3b', -66.3, 0.3, 31.6, 0.2, 0.6, 0.2)
    for (const [x, z] of [[-66.3, 30.72], [-66.3, 32.48], [-67.32, 31.6], [-65.28, 31.6]] as const) {
      room.block('#5d4029', x, 0.26, z, 0.34, 0.52, 0.34)
    }
    room.block('#f2e6cf', -66.9, 0.73, 31.6, 0.34, 0.12, 0.34)
    room.block('#d9a27c', -66.9, 0.84, 31.6, 0.2, 0.1, 0.2)
    for (const [x, z] of [[-66.1, 31.4], [-66.1, 31.84], [-65.72, 31.58]] as const) {
      room.block('#f4efe3', x, 0.73, z, 0.16, 0.1, 0.16)
    }
    room.block('#6d675e', -66.3, 0.86, 32.5, 0.52, 0.42, 0.24)
    room.block('#2f3a44', -66.3, 0.88, 32.37, 0.36, 0.26, 0.04)

    // Bà Sáu's bench in the south-east corner: where the bánh mì arrives.
    room.block('#a9704a', -66.4, 0.46, 24.2, 2.2, 0.12, 0.6)
    room.block('#a9704a', -66.4, 0.78, 24.47, 2.2, 0.44, 0.1)
    for (const side of [-1, 1]) room.block('#5d4029', -66.4 + side * 0.85, 0.22, 24.2, 0.14, 0.44, 0.5)

    // Potted plants and the bookshelf along the walls.
    for (const [x, z] of [[-70.4, 22.0], [-64.0, 32.2], [-68.8, 32.6]] as const) {
      room.block('#b06a4a', x, 0.24, z, 0.5, 0.48, 0.5)
      room.block(leafDark, x, 0.62, z, 0.7, 0.3, 0.7)
      room.block(leafLight, x, 0.82, z, 0.44, 0.18, 0.44)
    }
    room.block('#8a5a3b', -81.55, 1.1, 28.0, 0.4, 2.2, 4.0)
    for (let shelf = 0; shelf < 4; shelf++) {
      room.block('#a9704a', -81.5, 0.4 + shelf * 0.5, 28.0, 0.3, 0.08, 3.7)
      for (let book = 0; book < 8; book++) {
        room.block(['#d9efb0', '#f2a7c3', '#ffe08a', '#cfe2f3'][book % 4],
          -81.44, 0.55 + shelf * 0.5, 26.5 + book * 0.4, 0.14, 0.3, 0.18)
      }
    }

    // The elders: a noisy dining table, a tai chi class, a gossip ring, a tea
    // pourer, a fan-waver, a cheer leader and Bà Sáu waiting for her bánh mì.
    room.elder(-78.1, 22.9, 0.12, '#b76f8a', '#5a4a63', '#dcdcdc', '#d8a878', 'eat', 0.2, 2.4)
    room.elder(-77.0, 22.9, -0.05, '#5f8fc4', '#3c4148', '#e8e8e8', '#c98a55', 'eat', 1.6, 2.8)
    room.elder(-75.8, 23.5, Math.PI + 0.1, '#d97b5a', '#4b5f7d', '#dcdcdc', '#e8b98f', 'eat', 2.7, 2.2)
    room.elder(-77.9, 23.6, Math.PI - 0.12, '#cbe86b', '#3c4148', '#f0f0f0', '#d8a878', 'gossip', 0.9, 1.7)
    room.elder(-78.6, 30.0, Math.PI / 2, '#d3e6ef', '#3c3f6b', '#f3f3f3', '#e8b98f', 'tai-chi', 0.0, 1.1)
    room.elder(-77.4, 31.1, Math.PI / 2, '#f2c6a0', '#5f4a7a', '#dcdcdc', '#c98a55', 'tai-chi', 1.2, 1.1)
    room.elder(-76.4, 29.9, Math.PI / 2, '#a8d5c8', '#3c4148', '#e6e6e6', '#d8a878', 'tai-chi', 2.3, 1.1)
    room.elder(-75.1, 31.0, 0.25, '#e9a97c', '#2f4a6b', '#dcdcdc', '#e8b98f', 'squat', 0.6, 1.9)
    room.elder(-66.9, 30.9, 0, '#b7d7a8', '#4a3b5c', '#f0f0f0', '#c98a55', 'pour', 0.4, 1.5)
    room.elder(-67.4, 31.75, Math.PI / 2, '#f0b9c9', '#3c4148', '#dcdcdc', '#d8a878', 'gossip', 1.1, 1.4)
    room.elder(-65.3, 31.5, -Math.PI / 2, '#c9b6e4', '#5a4a63', '#e8e8e8', '#e8b98f', 'fan', 0.3, 1.3)
    room.elder(-66.4, 30.95, Math.PI, '#f2d38a', '#3c4148', '#dcdcdc', '#c98a55', 'cheer', 2.0, 3.3)
    room.elder(-70.9, 26.2, Math.PI / 2, '#a8c9a0', '#4b5f7d', '#e0e0e0', '#d8a878', 'gossip', 2.6, 1.2)
    room.person(-66.6, 24.2, '#b76f8a', '#5a4a63', Math.PI / 2, '#d8a878', '#dcdcdc')

    // One resident shoves a zimmer frame around the room, two more stroll and
    // one keeps looping between the desk and the bookshelves.
    const zimmer = room.walker(-72.6, 25.2, 31.0, '#e8d27a', '#3c4148', 0.3, 0.0)
    for (const side of [-1, 1]) {
      const post = geometry.box('zimmer frame', side * 0.32, 0.5, 0.42, 0.05, 1.0, 0.05, residentMat('#cfe2f3'))
      post.parent = zimmer
      extra.push(post)
      const bar = geometry.box('zimmer frame', side * 0.32, 0.98, 0.24, 0.05, 0.05, 0.42, residentMat('#cfe2f3'))
      bar.parent = zimmer
      extra.push(bar)
    }
    const zimmerBar = geometry.box('zimmer frame', 0, 0.98, 0.42, 0.69, 0.05, 0.05, residentMat('#cfe2f3'))
    zimmerBar.parent = zimmer
    extra.push(zimmerBar)
    room.walker(-68.0, 22.6, 31.8, '#cbe86b', '#3c4148', 0.34, 0.9)
    room.walker(-64.3, 23.0, 31.4, '#cfe2f3', '#5a4a63', 0.28, 2.7)
    room.walker(-70.6, 23.2, 28.2, '#f2c6a0', '#3c4148', 0.32, 1.4)
  }

  // Chị bán chè pushes her cart along the street; Bin runs about on the kite field.
  {
    const che = pathWalker(-38, 29, -52, 29, '#e8a7b8', '#5d4029', 0.35, 0.8)
    const cartWood = residentMat('#c98a4b')
    const canopy = residentMat('#e46f6f')
    for (const mesh of [
      geometry.box('che cart', 0, 0.5, 0.7, 0.9, 0.7, 1.3, cartWood),
      geometry.box('che canopy', 0, 1.2, 0.7, 1.05, 0.1, 1.45, canopy),
      geometry.box('che pot', 0, 0.95, 0.55, 0.5, 0.35, 0.5, residentMat('#d9d2c2')),
    ]) {
      mesh.parent = che
      extra.push(mesh)
    }
  }
  pathWalker(binPatrol.x0, binPatrol.z0, binPatrol.x1, binPatrol.z1, '#8fd0c0', '#3c4148', 0.8, 1.7)

  // --- Binh Minh Grand Prix: floating ribbon, rails, girders, gantry and sector signs ---
  const gpStats = { slabs: 0, railParts: 0, coins: [] as number[] }
  const raceTrim: Mesh[] = []
  const raceLights: Mesh[] = []
  const coinMeshes: Mesh[] = []
  // Animated underwater dressing registries (filled by the seabed build
  // below, driven by updateUnderwaterFx only when the camera is near or
  // below the surface so the cost stays off-screen of the dive).
  const uwPlants: { node: TransformNode; phase: number; amp: number }[] = []
  const uwAnemones: { node: TransformNode; phase: number }[] = []
  const uwFish: { node: TransformNode; tail: Mesh; cx: number; cy: number; cz: number; r: number; speed: number; phase: number; bobPhase: number }[] = []
  const uwCrabs: { node: TransformNode; hx: number; hz: number; x: number; z: number }[] = []
  const uwJellies: { node: TransformNode; cx: number; cy: number; cz: number; r: number; phase: number }[] = []
  let uwRay: { node: TransformNode; wingL: Mesh; wingR: Mesh } | undefined
  let uwTurtle: TransformNode | undefined
  let uwCausticTex: DynamicTexture | undefined
  let uwCausticMesh: Mesh | undefined
  let uwSnellTex: DynamicTexture | undefined
  let uwSnellMesh: Mesh | undefined
  let uwGodrayMat: StandardMaterial | undefined
  const uwGodrays: Mesh[] = []
  const startLightsMesh: Mesh[] = []
  let startWait!: StandardMaterial
  let startGo!: StandardMaterial
  {
    const length = trackLength()
    let slabs = 0
    let railParts = 0
    const directRibbon = blockBatch === undefined ? undefined : makeRibbonDirect(scene, meshBlock, blockBatch, raceTrim)
    // Each slab is a true 3 m ribbon segment pitched along the deck, so the
    // road never bulges sideways into a building, tree or hedge on diagonals.
    const deckQuat = (yaw: number, pitch: number, roll = 0) =>
      Quaternion.RotationAxis(Vector3.Up(), yaw)
        .multiply(Quaternion.RotationAxis(Vector3.Right(), -pitch))
        .multiply(Quaternion.RotationAxis(alongDeck, roll))
    let index = 0
    for (let s = 0; s < length; index++) {
      // Shorter slabs where the deck twists, so the roll reads as a curve.
      const step = Math.min(length - s, rollAt(s) || rollAt(s + 2) ? 1 : 2)
      const a = pointAt(s)
      const b = pointAt(s + step)
      const elevated = a.y > 1
      // Both neighbouring slabs evaluate the same cross section at their seam.
      const start = deckQuat(a.yaw, pitchAt(s), rollAt(s))
      const end = deckQuat(b.yaw, pitchAt(s + step), rollAt(s + step))
      const part = (hex: string, side: number, lift: number, w: number, h: number, d: number, along = 0) => {
        if (directRibbon) {
          directRibbon.part(hex, side, lift, w, h, d, along, step, start, end, a, b)
          return
        }
        const mesh = meshBlock(hex, 0, 0, 0, w, h, d, hex === '#d3f65a' ? raceTrim : undefined, 'plain')
        const positions = mesh.getVerticesData('position')!
        for (let i = 0; i < positions.length; i += 3) {
          const t = 0.5 + (positions[i + 2] + along) / step
          const local = new Vector3(side + positions[i], lift + positions[i + 1], 0)
          const from = local.applyRotationQuaternion(start).addInPlaceFromFloats(a.x, a.y, a.z)
          const to = local.applyRotationQuaternion(end).addInPlaceFromFloats(b.x, b.y, b.z)
          Vector3.Lerp(from, to, t).toArray(positions, i)
        }
        mesh.setVerticesData('position', positions)
        // CreateBox retains its original index winding even in a right-handed scene.
        const normals = mesh.getVerticesData('normal')!
        VertexData.ComputeNormals(positions, mesh.getIndices()!, normals)
        mesh.setVerticesData('normal', normals)
      }
      part('#070c15', 0, 0, streetHalfWidth * 2, 0.18, step)
      if (!neonTrack) {
        part('#526070', 0, 0.095, streetHalfWidth * 2 - 0.4, 0.012, step)
        for (const side of [-(streetHalfWidth - 0.18), streetHalfWidth - 0.18]) part('#fff4da', side, 0.1, 0.14, 0.012, step)
      }
      const dash = Math.min(step, 1.45 - s % 4)
      if (!neonTrack && dash > 0) part('#ffd478', 0, 0.11, 0.11, 0.012, dash, (dash - step) / 2)
      // Kerbs only where the street bends sharply: alternating lime and cream
      // blocks at both edges, so a corner reads before the chair reaches it
      // instead of every slab carrying the detail.
      const bend = Math.abs(turnDelta(a.yaw, b.yaw))
      if (!neonTrack && bend > 0.16 && !rollAt(s) && !rollAt(s + step)) {
        const kerbCount = Math.max(1, Math.round(step / 0.45))
        const kerbStep = step / kerbCount
        for (let k = 0; k < kerbCount; k++) {
          const along = -step / 2 + (k + 0.5) * kerbStep
          const hex = (k + index) % 2 === 0 ? '#d3f65a' : '#f4efe3'
          for (const side of [-(streetHalfWidth - 0.15), streetHalfWidth - 0.15]) part(hex, side, 0.1, 0.24, 0.07, kerbStep * 0.96, along)
        }
      }
      slabs++
      // Deep edge girders under the deck make the ribbon self-supporting:
      // the sky track floats with no ground pillars at all, so nothing
      // stands in the streets, squares or gates below.
      if (a.y > 2.5) {
        for (const side of [-(streetHalfWidth - 0.22), streetHalfWidth - 0.22]) part('#08101c', side, -0.5, 0.36, 0.65, step)
        railParts += 2
      }
      // Low lime guard rails on the elevated ribbon: tall enough to read as
      // an edge, low enough that the road, racers and city beyond stay in view.
      if (elevated) {
        for (const side of [-streetHalfWidth, streetHalfWidth]) {
          part('#0b1727', side, 0.23, 0.12, 0.28, step)
          // Shorter markers on the high spiral keep the horizon open.
          if (!neonTrack && s % 4 < 2) part('#d3f65a', side, 0.36, 0.135, 0.05, step * (a.y > 18 ? 0.48 : 0.8))
        }
        railParts += 2
      }
      s += step
    }
    flush()
    if (directRibbon) directRibbon.flush()
    // No ground pillars anywhere: the girder ribbon floats over streets,
    // squares, the lake and the sea, leaving every walkway below clear.
    // The final approach is marked with short paired strips, not a second finish.
    for (const distance of [17, 15, 13]) {
      const s = length - distance
      const at = pointAt(s)
      const quat = deckQuat(at.yaw, pitchAt(s))
      for (const side of [-1.95, 1.95]) {
        const off = new Vector3(side, 0.125, 0).applyRotationQuaternion(quat)
        meshBlock('#ff6f8f', at.x + off.x, at.y + off.y, at.z + off.z, 0.22, 0.03, 1, undefined, 'plain').rotationQuaternion = quat
      }
    }
    const lineMarker = (s: number, name: string, accent: string) => {
      const at = pointAt(s)
      const perp = { x: Math.cos(at.yaw), z: -Math.sin(at.yaw) }
      const surface = deckQuat(at.yaw, pitchAt(s))
      for (let i = 0; i < 12; i++) {
        for (let row = 0; row < 2; row++) {
          const off = new Vector3((i - 5.5) * 0.4, 0.14, (row - 0.5) * 0.4).applyRotationQuaternion(surface)
          const color = (i + row) % 2 ? '#f4efe3' : '#13252a'
          meshBlock(color, at.x + off.x, at.y + off.y, at.z + off.z, 0.4, 0.04, 0.4, undefined, 'plain').rotationQuaternion = surface
        }
      }
      const glow = paint(`gp ${name} glow`, accent, 0.75)
      const dark = paint(`gp ${name} base`, '#26343a')
      const lit: Mesh[] = []
      for (const side of [-startBeaconOffset, startBeaconOffset]) {
        const x = at.x + perp.x * side
        const z = at.z + perp.z * side
        geometry.box(`gp ${name} base`, x, at.y + 0.11, z, 0.46, 0.22, 0.46, dark)
        geometry.box(`gp ${name} post`, x, at.y + 0.55, z, 0.18, 0.7, 0.18, dark)
        lit.push(geometry.box(`gp ${name} band`, x, at.y + 0.55, z, 0.24, 0.16, 0.24, glow))
        lit.push(geometry.ball(`gp ${name} lamp`, x, at.y + 1.06, z, 0.36, 0.36, 0.36, glow, 8))
      }
      raceLights.push(...lit)
      return lit
    }
    const lights = lineMarker(0, 'start', '#d3f65a')
    // The seam is both the start and the timed finish.
    // Start beacons: amber while the lights hold the grid, green the instant the
    // clock starts. Only two materials are mutated — no per-frame allocation.
    startWait = paint('gp start amber', '#ffb347', 0.75)
    startGo = paint('gp start green', '#5dff9a', 0.9)
    for (const mesh of lights) mesh.material = startWait
    startLightsMesh.push(...lights)
    // Start grid: 6 painted staggered slots on the straight approach matching resetGrid.
    const gridS = [-9.5, -8.5, -6.5, -5.5, -3.5, -2.5]
    const gridLats = [-1.05, 1.05, -1.05, 1.05, -1.05, 1.05]
    const gridDigits = [
      ['010', '110', '010', '010', '111'],
      ['111', '001', '111', '100', '111'],
      ['111', '001', '111', '001', '111'],
      ['101', '101', '111', '001', '001'],
      ['111', '100', '111', '001', '111'],
      ['111', '100', '111', '101', '111'],
    ]
    for (let i = 0; i < gridS.length; i++) {
      const at = pointAt(gridS[i])
      const quat = deckQuat(at.yaw, pitchAt(gridS[i]), rollAt(gridS[i]))
      const lat = gridLats[i]
      const grid = (l: number, lift: number, w: number, h: number, d: number, along = 0) => {
        const off = new Vector3(l, lift, along).applyRotationQuaternion(quat)
        meshBlock('#f4efe3', at.x + off.x, at.y + off.y, at.z + off.z, w, h, d).rotationQuaternion = quat
      }
      for (const side of [-0.54, 0.54]) grid(lat + side, 0.106, 0.07, 0.012, 1.4)
      for (const front of [-0.7, 0.7]) grid(lat, 0.106, 1.15, 0.012, 0.07, front)
      // Painted grid numbers, facing the chase camera.
      for (let row = 0; row < 5; row++) for (let col = 0; col < 3; col++) {
        if (gridDigits[i][row][col] === '1') grid(lat + (1 - col) * 0.14, 0.112, 0.14, 0.012, 0.14, (2 - row) * 0.14)
      }
    }
    // Finish gantry over the arrival line: two posts on the deck edges, a
    // crossbeam well above the chase camera, and a voxel chequered board.
    // Everything is a block in `fillers` (no extra draw calls).
    {
      const at = pointAt(0)
      const quat = deckQuat(at.yaw, 0)
      const gantryHalf = streetHalfWidth + 0.85
      const gantry = (hex: string, side: number, lift: number, w: number, h: number, d: number, along = 0) => {
        const off = new Vector3(side, lift, along).applyRotationQuaternion(quat)
        meshBlock(hex, at.x + off.x, at.y + off.y, at.z + off.z, w, h, d, hex === '#ff6f8f' ? raceTrim : undefined).rotationQuaternion = quat
      }
      for (const side of [-gantryHalf, gantryHalf]) {
        gantry('#26343a', side, 2.45, 0.22, 4.9, 0.22)
        gantry('#ff6f8f', side, 0.36, 0.3, 0.12, 0.3)
        gantry('#ff6f8f', side, 2.45, 0.26, 0.18, 0.26)
      }
      gantry('#26343a', 0, 4.9, gantryHalf * 2 + 0.22, 0.24, 0.26)
      gantry('#ff6f8f', 0, 5.08, gantryHalf * 2 + 0.22, 0.06, 0.28)
      // Outward flags keep the view through the gate clear.
      for (const side of [-1, 1]) {
        gantry('#26343a', side * gantryHalf, 5.62, 0.08, 1.24, 0.08)
        for (let row = 0; row < 3; row++) for (let col = 0; col < 5; col++) {
          gantry((row + col) % 2 ? '#13252a' : '#fff4da', side * (gantryHalf + 0.17 + col * 0.26),
            6.08 - row * 0.26, 0.26, 0.26, 0.06)
        }
      }
      // Chequered board hanging from the beam, 6 x 2 cells, kept well above
      // the chase camera (which rides ~3.4 m over the deck) so driving under
      // it never fills the view.
      for (let row = 0; row < 2; row++) {
        for (let col = 0; col < 6; col++) {
          gantry((row + col) % 2 ? '#f4efe3' : '#13252a', (col - 2.5) * 0.36, 4.66 - row * 0.36, 0.36, 0.36, 0.1)
        }
      }
    }
    // Single-section race: no sector gantries are drawn.
    // Paint the obstructed side in advance for each Forma 3D obstacle (the
    // 3D obstacle meshes themselves are mounted in rebuildRaceModelProps).
    if (!neonTrack) {
      for (const rock of rockObstacles()) {
        for (const distance of [12, 8, 4]) {
          const at = rock.s - distance
          const mark = pointAt(at)
          const tilt = deckQuat(mark.yaw, pitchAt(at), rollAt(at))
          const off = new Vector3(rock.lat, 0.135, 0).applyRotationQuaternion(tilt)
          meshBlock('#ff7435', mark.x + off.x, mark.y + off.y, mark.z + off.z, 0.9, 0.025, 0.28, undefined, 'plain').rotationQuaternion = tilt
        }
      }
    }
    // Coin pickups along the racing line; per-coin meshes so GP3 can hide collected ones.
    const coinCount = 50
    let coinMat: StandardMaterial
    let template: Mesh
    const coinTilt = neonTrack ? Quaternion.Identity() : Quaternion.RotationAxis(Vector3.Right(), Math.PI / 2)
    const coinHeight = neonTrack ? 0.62 : 0.48
    if (neonTrack) {
      // Neon Circuit coin: angled Solar Gold ring around a bright pale-gold core.
      coinMat = new StandardMaterial('gp coin neon', scene)
      coinMat.diffuseColor = Color3.White()
      coinMat.emissiveColor = Color3.FromHexString('#FFD54A').scale(0.42)
      coinMat.specularColor = Color3.Black()
      const ring = CreateTorus('xu ring', { diameter: 0.62, thickness: 0.11, tessellation: 18 }, scene)
      ring.rotation.x = -0.38
      const core = CreateSphere('xu core', { diameter: 0.34, segments: 10 }, scene)
      core.scaling.y = 0.72
      for (const piece of [ring, core]) {
        const colors = new Float32Array(piece.getTotalVertices() * 4)
        const tint = piece === core ? [1.0, 0.96, 0.80, 1] : [0.96, 0.76, 0.16, 1]
        for (let v = 0; v < colors.length; v += 4) colors.set(tint, v)
        piece.setVerticesData('color', colors)
      }
      template = Mesh.MergeMeshes([ring, core], true)!
    } else {
      // Legacy embossed disc, matching the concentric wallet icon when ?neon=off.
      coinMat = paint('gp coin', '#ffcf48', 0.18)
      const disc = CreateCylinder('xu face', { diameter: 0.42, height: 0.075, tessellation: 12 }, scene)
      const rim = CreateTorus('xu rim', { diameter: 0.39, thickness: 0.048, tessellation: 12 }, scene)
      const stamp = CreateTorus('xu stamp', { diameter: 0.2, thickness: 0.038, tessellation: 12 }, scene)
      rim.position.y = stamp.position.y = -0.041
      for (const piece of [disc, rim, stamp]) {
        const colors = new Float32Array(piece.getTotalVertices() * 4)
        const tint = piece === stamp ? [0.55, 0.33, 0.15, 1] : piece === rim ? [1, 1, 1, 1] : [1, 0.78, 0.48, 1]
        for (let v = 0; v < colors.length; v += 4) colors.set(tint, v)
        piece.setVerticesData('color', colors)
      }
      template = Mesh.MergeMeshes([disc, rim, stamp], true)!
    }
    template.material = coinMat
    template.isPickable = false
    for (let i = 0; i < coinCount; i++) {
      const s = (length * i) / coinCount
      const p = pointAt(s)
      const orientation = deckQuat(p.yaw, pitchAt(s), rollAt(s))
      const lift = new Vector3(0, coinHeight, 0).applyRotationQuaternion(orientation)
      const coin = i === 0 ? template : template.clone('gp coin')
      coin.position.set(p.x + lift.x, p.y + lift.y, p.z + lift.z)
      coin.rotationQuaternion = orientation.multiply(coinTilt)
      coinMeshes.push(coin)
      gpStats.coins.push(s)
    }
    // Seabed stretch: a sand bed under the underwater ribbon, a stepped
    // beach ramp where the track climbs out of the sea to the quay top,
    // and voxel sea life either side of the ribbon so the dive reads as
    // racing along the sea floor. Deterministic scatter keeps the
    // dressing identical every load; animated pieces register into the
    // uw* arrays above and only move when the camera is near the water.
    const bedCx = (SEABED_RECT.x0 + SEABED_RECT.x1) / 2
    const bedCz = (SEABED_RECT.z0 + SEABED_RECT.z1) / 2
    const bedW = SEABED_RECT.x1 - SEABED_RECT.x0
    const bedD = SEABED_RECT.z1 - SEABED_RECT.z0
    block('#c9b183', bedCx, SEA_Y - 5.4, bedCz, bedW, 0.5, bedD)
    block('#bfa677', bedCx, SEA_Y - 5.15, bedCz, bedW, 0.15, bedD)
    const sandTop = SEABED_TOP
    // Broken sand ripples leave quiet patches between the moving caustics.
    for (let x = SEABED_RECT.x0 + 1.5; x < SEABED_RECT.x1; x += 2.2) {
      const span = bedD * (0.24 + 0.14 * Math.cos(x))
      const z = bedCz + Math.sin(x * 2.3) * (bedD - span - 2) / 2
      meshBlock('#c6ae80', x, sandTop + 0.008, z, 0.27, 0.02, span, undefined, 'plain').rotation.y = Math.sin(x) * 0.06
    }
    // Stepped beach ramp: 1 m voxel steps from the seabed toe up to the
    // quay top (y=0 at the land edge), the corridor the climb-out deck
    // follows. Alternating tints make the steps read at speed.
    {
      let stepIndex = 0
      for (let x = BEACH_RAMP.x0 + 0.5; x < BEACH_RAMP.x1; x += 1) {
        const top = beachRampY(x)
        const bottom = sandTop - 0.3
        block(stepIndex++ % 2 ? '#c9b183' : '#bfa677', x, (top + bottom) / 2, (BEACH_RAMP.z0 + BEACH_RAMP.z1) / 2, 1.02, top - bottom, BEACH_RAMP.z1 - BEACH_RAMP.z0)
      }
    }
    // Track-relative scatter (rocks, shells, starfish) kept clear of the
    // ribbon: positions at least 3.2 m from every underwater sample.
    const uwTrackPts: { x: number; z: number }[] = []
    for (let s = 0; s < length; s += 2) {
      const p = pointAt(s)
      if (p.y < SEA_Y) uwTrackPts.push({ x: p.x, z: p.z })
    }
    const clearOfTrack = (x: number, z: number, dist: number) => uwTrackPts.every((p) => Math.hypot(p.x - x, p.z - z) > dist)
    const scatterRnd = (i: number, k: number) => { const v = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return v - Math.floor(v) }
    for (let i = 0; i < 26; i++) {
      const x = SEABED_RECT.x0 + 2 + scatterRnd(i, 1) * (bedW - 4)
      const z = SEABED_RECT.z0 + 2 + scatterRnd(i, 2) * (bedD - 4)
      if (!clearOfTrack(x, z, streetHalfWidth + 1.9)) continue
      const rock = meshBlock(i % 3 ? '#8a8378' : '#6f6a61', x, sandTop + 0.22, z, 0.5 + scatterRnd(i, 3) * 0.7, 0.35 + scatterRnd(i, 4) * 0.4, 0.5 + scatterRnd(i, 5) * 0.6)
      rock.rotation.y = scatterRnd(i, 6) * Math.PI
    }
    for (let i = 0; i < 14; i++) {
      const x = SEABED_RECT.x0 + 3 + scatterRnd(i + 40, 1) * (bedW - 6)
      const z = SEABED_RECT.z0 + 3 + scatterRnd(i + 40, 2) * (bedD - 6)
      if (!clearOfTrack(x, z, streetHalfWidth + 1.6)) continue
      const shell = meshBlock(i % 2 ? '#f4efe3' : '#f2c4ce', x, sandTop + 0.05, z, 0.24, 0.09, 0.2)
      shell.rotation.y = scatterRnd(i + 40, 3) * Math.PI
    }
    for (let i = 0; i < 6; i++) {
      const x = SEABED_RECT.x0 + 6 + scatterRnd(i + 80, 1) * (bedW - 12)
      const z = SEABED_RECT.z0 + 5 + scatterRnd(i + 80, 2) * (bedD - 10)
      if (!clearOfTrack(x, z, streetHalfWidth + 1.8)) continue
      block('#ff8c42', x, sandTop + 0.06, z, 0.3, 0.1, 0.3)
      for (const a of [0.4, 2.5, 4.6]) {
        const arm = meshBlock('#ffa53c', x + Math.cos(a) * 0.34, sandTop + 0.05, z + Math.sin(a) * 0.34, 0.42, 0.08, 0.16)
        arm.rotation.y = -a
      }
    }
    // Animated plant/anemone builders: pivot nodes at the sand so the
    // sway/pulse rotations bend from the base instead of spinning.
    const plantMats = new Map<string, StandardMaterial>()
    const plantMat = (hex: string) => {
      let m = plantMats.get(hex)
      if (!m) { m = paint(`uw ${hex}`, hex); plantMats.set(hex, m) }
      return m
    }
    const makePlant = (x: number, z: number, height: number, hex: string, phase: number) => {
      const node = new TransformNode('uw plant', scene)
      node.position.set(x, sandTop, z)
      const blades = 1 + Math.floor(scatterRnd(Math.round(x * 10 + z), 7) * 2)
      for (let b = 0; b < blades; b++) {
        const bx = (b - (blades - 1) / 2) * 0.22
        for (let seg = 0; seg < 3; seg++) {
          const h = height / 3
          const part = geometry.box('uw plant part', bx + seg * seg * 0.05, h * (seg + 0.5), (seg % 2 ? 0.06 : -0.04) * seg, 0.15, h, 0.15, plantMat(seg % 2 ? hex : '#5c9a62'))
          part.parent = node
        }
      }
      uwPlants.push({ node, phase, amp: 0.05 + scatterRnd(Math.round(x), 8) * 0.05 })
    }
    const makeAnemone = (x: number, z: number, hex: string, phase: number) => {
      const node = new TransformNode('uw anemone', scene)
      node.position.set(x, sandTop, z)
      const base = geometry.box('uw anemone base', 0, 0.18, 0, 0.52, 0.36, 0.52, plantMat(hex))
      base.parent = node
      for (const [tx, tz] of [[0, 0], [0.24, 0], [-0.24, 0], [0, 0.24], [0, -0.24]] as const) {
        const tip = geometry.box('uw anemone tip', tx, 0.48, tz, 0.16, 0.28, 0.16, plantMat('#f4efe3'))
        tip.parent = node
      }
      uwAnemones.push({ node, phase })
    }
    const ruinX = 20
    const ruinZ = 65
    const coralTints = ['#ff7f9c', '#ff9a5c', '#c39bd3', '#f2d06b', '#7fd0c9']
    for (let s = 0; s < length; s += 6) {
      const p = pointAt(s)
      if (p.y >= SEA_Y - 0.4) continue
      const perp = { x: Math.cos(p.yaw), z: -Math.sin(p.yaw) }
      const side = Math.sin(s * 12.9898) > 0 ? 1 : -1
      const jitter = Math.abs(Math.sin(s * 3.7)) * 1.6
      const cx = p.x + perp.x * side * (streetHalfWidth + 2.0 + jitter)
      const cz = p.z + perp.z * side * (streetHalfWidth + 2.0 + jitter)
      if (!clearOfTrack(cx, cz, streetHalfWidth + 2.0)) continue
      const floorY = sandTop
      // Coral stack: three shrinking coloured blocks on the sand. In the
      // shallows near the shore the stacks come denser (a twin head).
      const tint = coralTints[Math.floor(s / 6) % coralTints.length]
      block(tint, cx, floorY + 0.3, cz, 0.9, 0.6, 0.9)
      block(tint, cx + 0.15, floorY + 0.85, cz - 0.1, 0.62, 0.55, 0.62)
      block('#f4efe3', cx - 0.08, floorY + 1.3, cz + 0.06, 0.36, 0.4, 0.36)
      // Swaying kelp and grass beside the coral; pulsing anemones on some.
      makePlant(cx + perp.x * 1.2, cz + perp.z * 1.2, 2.1, '#3f7f4f', s * 12.9898)
      makePlant(cx - perp.x * 0.9, cz - perp.z * 0.9, 1.1, '#5c9a62', s * 7.3 + 2)
      if (Math.floor(s / 6) % 2 === 0) makeAnemone(cx + perp.x * 0.8, cz + perp.z * 0.8, tint, s * 3.1)
    }
    // Fish schools: voxel fish circling fixed centres off the ribbon
    // (nearest approach stays >3 m from the centreline), scattering
    // from the player's chair when it passes (updateUnderwaterFx).
    const makeFish = (hex: string) => {
      const node = new TransformNode('uw fish', scene)
      const body = geometry.box('uw fish body', 0, 0, 0, 0.34, 0.3, 0.95, plantMat(hex))
      body.parent = node
      const tail = geometry.box('uw fish tail', 0, 0, -0.62, 0.14, 0.5, 0.4, plantMat(hex))
      tail.parent = node
      return { node, tail }
    }
    const schoolDefs = [
      { cx: ruinX, cy: -4.2, cz: ruinZ - 5, r: 1.8, hex: '#ffa53c' },
      { cx: ruinX - 7, cy: -4.6, cz: ruinZ + 1, r: 2.6, hex: '#5cc8ff' },
      { cx: -28, cy: -4.4, cz: 73, r: 3, hex: '#ff6f8f' },
      { cx: -8, cy: -4.8, cz: 60, r: 3, hex: '#7fd0c9' },
    ]
    for (const school of schoolDefs) {
      for (let i = 0; i < 8; i++) {
        const { node, tail } = makeFish(school.hex)
        uwFish.push({
          node, tail, cx: school.cx, cy: school.cy, cz: school.cz,
          r: school.r * (0.75 + scatterRnd(i + school.cx, 3) * 0.35),
          speed: (0.35 + scatterRnd(i, 4) * 0.2) * (i % 2 ? 1 : -1),
          phase: scatterRnd(i + school.cz, 5) * Math.PI * 2,
          bobPhase: scatterRnd(i, 6) * Math.PI * 2,
        })
      }
    }
    // A ray gliding a wide circle inside the exploration loop, wings flapping.
    {
      const node = new TransformNode('uw ray', scene)
      const body = geometry.box('uw ray body', 0, 0, 0, 1.3, 0.14, 1.7, plantMat('#7d8fa3'))
      body.parent = node
      const wingL = geometry.box('uw ray wing', -1.05, 0, -0.1, 1.5, 0.08, 0.85, plantMat('#8fa5ba'))
      wingL.parent = node
      const wingR = geometry.box('uw ray wing', 1.05, 0, -0.1, 1.5, 0.08, 0.85, plantMat('#8fa5ba'))
      wingR.parent = node
      const tail = geometry.box('uw ray tail', 0, 0, -1.7, 0.09, 0.09, 1.9, plantMat('#7d8fa3'))
      tail.parent = node
      uwRay = { node, wingL, wingR }
    }
    // A slow turtle circling south of the exit run.
    {
      const node = new TransformNode('uw turtle', scene)
      const shell = geometry.box('uw turtle shell', 0, 0.2, 0, 0.95, 0.4, 1.2, plantMat('#5c7a45'))
      shell.parent = node
      const top = geometry.box('uw turtle top', 0, 0.45, 0, 0.6, 0.18, 0.8, plantMat('#7a9a5c'))
      top.parent = node
      const head = geometry.box('uw turtle head', 0, 0.22, 0.85, 0.34, 0.3, 0.4, plantMat('#7a9a5c'))
      head.parent = node
      for (const [fx, fz] of [[-0.62, 0.4], [0.62, 0.4], [-0.62, -0.45], [0.62, -0.45]] as const) {
        const flip = geometry.box('uw turtle flipper', fx, 0.08, fz, 0.3, 0.1, 0.42, plantMat('#5c7a45'))
        flip.parent = node
      }
      uwTurtle = node
    }
    // Pulsing jellyfish drifting off the ribbon.
    for (const [jx, jy, jz, phase] of [[12, -3.6, 58, 0], [-26, -3.8, 60, 2.1], [-30, -3.8, 47, 4.2]] as const) {
      const node = new TransformNode('uw jellyfish', scene)
      const dome = geometry.ball('uw jelly dome', 0, 0.18, 0, 0.72, 0.55, 0.72, plantMat('#f2a7d8'), 8)
      dome.parent = node
      for (const [tx, tz] of [[0.2, 0.1], [-0.18, 0.12], [0.05, -0.2], [-0.1, -0.08]] as const) {
        const tent = geometry.box('uw jelly tentacle', tx, -0.35, tz, 0.09, 0.7, 0.09, plantMat('#e88bc4'))
        tent.parent = node
      }
      node.position.set(jx, jy, jz)
      uwJellies.push({ node, cx: jx, cy: jy, cz: jz, r: 1.5, phase })
    }
    // Crabs on the sand: they sidestep away from the chair (update loop).
    for (const [hx, hz] of [[-28, 52], [20, 58], [-30, 45], [26, 68]] as const) {
      const node = new TransformNode('uw crab', scene)
      const body = geometry.box('uw crab body', 0, 0.14, 0, 0.52, 0.2, 0.4, plantMat('#e07a4a'))
      body.parent = node
      for (const sideSign of [-1, 1]) {
        const claw = geometry.box('uw crab claw', sideSign * 0.34, 0.16, 0.3, 0.2, 0.18, 0.3, plantMat('#c65f33'))
        claw.parent = node
        const leg = geometry.box('uw crab leg', sideSign * 0.36, 0.07, -0.05, 0.3, 0.08, 0.12, plantMat('#c65f33'))
        leg.parent = node
      }
      node.position.set(hx, sandTop + 0.02, hz)
      uwCrabs.push({ node, hx, hz, x: hx, z: hz })
    }
    // Landmark: a half-buried voxel anchor south of the north leg.
    {
      const anchor = new TransformNode('uw anchor', scene)
      anchor.position.set(8, sandTop + 0.05, 56)
      anchor.rotation.set(0, 0.7, 0.1)
      const iron = plantMat('#4a4f57')
      const addPart = (x: number, y: number, z: number, w: number, h: number, d: number, rz = 0) => {
        const part = geometry.box('uw anchor part', x, y, z, w, h, d, iron)
        part.rotation.z = rz
        part.parent = anchor
        return part
      }
      addPart(0, 1.15, 0, 0.27, 2.3, 0.27)
      addPart(0, 2.05, 0, 1.5, 0.22, 0.22)
      addPart(-0.8, 0.5, 0, 1.6, 0.22, 0.22, -0.72)
      addPart(0.8, 0.5, 0, 1.6, 0.22, 0.22, 0.72)
      addPart(-1.5, 0.85, 0, 0.7, 0.65, 0.14, -0.45)
      addPart(1.5, 0.85, 0, 0.7, 0.65, 0.14, 0.45)
      for (let i = 0; i < 7; i++) {
        const link = meshBlock('#565c64', 9.2 + i * 0.42, sandTop + 0.09, 56.6 - i * 0.16, 0.24, 0.12, 0.24)
        link.rotation.y = i * 0.8
      }
    }
    // Landmark: a broken underwater temple ruin inside the far loop -
    // teal-grey prismarine-style stone columns (two still carrying a
    // lintel), a fallen column, glowing lantern blocks and a taller
    // kelp forest, all clear of the ribbon (guarded by clearOfTrack).
    {
      const stone = '#8fa3a8'
      const stoneDark = '#6f8a90'
      // Broken two-layer platform, a few slabs missing.
      for (const [ox, oz, skip] of [[-3, -2, false], [-1, -2, true], [1, -2, false], [3, -2, false], [-3, 0, false], [-1, 0, false], [1, 0, true], [3, 0, false], [-3, 2, false], [-1, 2, false], [1, 2, false], [3, 2, true]] as const) {
        if (!skip) block(ox % 2 ? stoneDark : stone, ruinX + ox * 1.6, sandTop + 0.2, ruinZ + oz * 1.6, 1.55, 0.4, 1.55)
      }
      for (const [ox, oz, skip] of [[-2, -1, false], [0, -1, false], [2, -1, true], [-2, 1, false], [0, 1, false], [2, 1, false]] as const) {
        if (!skip) block(stone, ruinX + ox * 1.6, sandTop + 0.55, ruinZ + oz * 1.6, 1.5, 0.3, 1.5)
      }
      const column = (cx: number, cz: number, blocksHigh: number) => {
        for (let b = 0; b < blocksHigh; b++) {
          block(b % 2 ? stoneDark : stone, cx, sandTop + 0.7 + b * 0.85, cz, 0.9, 0.85, 0.9)
        }
        block(stoneDark, cx, sandTop + 0.45, cz, 1.3, 0.3, 1.3)
      }
      column(ruinX - 3, ruinZ - 2, 4)
      column(ruinX + 3.5, ruinZ - 1.5, 4)
      column(ruinX + 1, ruinZ + 3.5, 2)
      column(ruinX - 4.5, ruinZ + 3, 1)
      // Lintel stones stepping between the two tall columns.
      for (let i = 0; i <= 6; i++) {
        const t = i / 6
        block(stone, ruinX - 3 + t * 6.5, sandTop + 4.35, ruinZ - 2 + t * 0.5, 1.05, 0.55, 0.95)
      }
      // Fallen column drums on the sand beside the platform.
      for (let i = 0; i < 3; i++) {
        const drum = meshBlock(stoneDark, ruinX - 1 + i * 1.1, sandTop + 0.45, ruinZ + 4.6 - i * 0.5, 0.85, 0.85, 0.85)
        drum.rotation.y = i * 0.7
      }
      // Glowing lantern blocks on the platform corners.
      for (const [ox, oz] of [[-3.6, -2.6], [3.9, -2.2], [-3.6, 2.6], [2.2, 2.8]] as const) {
        block('#bdf3ff', ruinX + ox, sandTop + 0.95, ruinZ + oz, 0.42, 0.42, 0.42, windows)
      }
      // Paired fans frame the arch and broken platform.
      for (const [dx, dz] of [[-5, -4.6], [4, -4.6], [6, 1], [-2, 5.2]]) {
        const x = ruinX + dx, z = ruinZ + dz
        if (!clearOfTrack(x, z, streetHalfWidth + 2.2)) continue
        for (const side of [-1, 1]) {
          const height = side === 1 ? 1.1 : 0.65
          block(side === 1 ? '#ff7f9c' : '#ff9a5c', x + side * 0.32, sandTop + height / 2, z, 0.5, height, 0.55)
          block('#ffd6b4', x + side * 0.32, sandTop + height, z, 0.62, 0.16, 0.65)
        }
      }
      // Kelp forest taller than the ribbon-side plants, off the track.
      for (const [kx, kz, kh] of [[ruinX - 5.5, ruinZ - 4, 3.6], [ruinX + 5, ruinZ + 4, 4.0], [ruinX - 4, ruinZ + 5.5, 3.2], [ruinX + 5.5, ruinZ - 3.5, 3.4], [ruinX - 6, ruinZ + 1, 2.8]] as const) {
        if (clearOfTrack(kx, kz, streetHalfWidth + 2.1)) makePlant(kx, kz, kh, '#2f7d4f', kx * 3 + kz)
      }
    }
    // Animated caustic light web on the sand and the rippling surface
    // seen from below (Snell's window glow): scrolling alpha textures,
    // only enabled near/under the water (update loop).
    const makeWaterGlowTexture = (name: string, seed: number, surface = false) => {
      const tex = new DynamicTexture(name, { width: 256, height: 256 }, scene, true)
      const ctx = tex.getContext()
      ctx.clearRect(0, 0, 256, 256)
      if (surface) {
        ctx.fillStyle = '#257990'
        ctx.fillRect(0, 0, 256, 256)
      }
      for (let i = 0; i < 130; i++) {
        const x = scatterRnd(i + seed, 1) * 256
        const y = scatterRnd(i + seed, 2) * 256
        const r = 4 + scatterRnd(i + seed, 3) * 15
        ctx.strokeStyle = `rgba(255,255,255,${0.25 + scatterRnd(i + seed, 4) * 0.45})`
        ctx.lineWidth = 1 + scatterRnd(i + seed, 5) * 2
        ctx.beginPath()
        ctx.arc(x, y, r, scatterRnd(i + seed, 6) * 6.28, scatterRnd(i + seed, 6) * 6.28 + 2 + scatterRnd(i + seed, 7) * 3)
        ctx.stroke()
      }
      tex.update()
      tex.wrapU = Texture.WRAP_ADDRESSMODE
      tex.wrapV = Texture.WRAP_ADDRESSMODE
      tex.hasAlpha = true
      return tex
    }
    {
      uwCausticTex = makeWaterGlowTexture('seabed caustics', 7)
      const mat = new StandardMaterial('seabed caustics', scene)
      mat.diffuseTexture = uwCausticTex
      mat.emissiveTexture = uwCausticTex
      mat.emissiveColor = new Color3(0.4, 0.72, 0.78)
      mat.alpha = 0.26
      mat.disableLighting = true
      mat.backFaceCulling = false
      uwCausticMesh = CreateGround('seabed caustics', { width: bedW, height: bedD }, scene)
      uwCausticMesh.position.set(bedCx, sandTop + 0.04, bedCz)
      uwCausticMesh.material = mat
      uwCausticMesh.isPickable = false
      uwCausticMesh.setEnabled(false)
    }
    {
      uwSnellTex = makeWaterGlowTexture('surface from below', 23, true)
      const mat = new StandardMaterial('surface from below', scene)
      mat.diffuseTexture = uwSnellTex
      mat.emissiveTexture = uwSnellTex
      mat.emissiveColor = new Color3(0.75, 0.95, 1)
      mat.diffuseColor.set(0.13, 0.46, 0.55)
      mat.alpha = 0.36
      mat.disableLighting = true
      mat.backFaceCulling = false
      uwSnellMesh = CreateGround('surface from below', { width: bedW, height: bedD }, scene)
      uwSnellMesh.position.set(bedCx, SEA_Y - 0.06, bedCz)
      uwSnellMesh.material = mat
      uwSnellMesh.isPickable = false
      uwSnellMesh.setEnabled(false)
    }
    // God-ray shafts slanting down through the dive area.
    {
      uwGodrayMat = new StandardMaterial('underwater god rays', scene)
      uwGodrayMat.emissiveColor = Color3.FromHexString('#cfeeff')
      uwGodrayMat.alpha = 0.08
      uwGodrayMat.disableLighting = true
      uwGodrayMat.backFaceCulling = false
      for (const [gx, gz] of [[-31, 72], [-28, 64], [47, 108], [14, 66], [-8, 52], [30, 50]] as const) {
        const ray = CreatePlane('underwater god ray', { width: 1.3, height: 9 }, scene)
        ray.position.set(gx, SEA_Y - 2.2, gz)
        ray.rotation.set(0, 0.6, 0.38)
        ray.material = uwGodrayMat
        ray.isPickable = false
        ray.setEnabled(false)
        uwGodrays.push(ray)
      }
    }
    if (import.meta.env.DEV) {
      const errors = validateTrackPath(grandPrixPath, trackTerrain)
      if (errors.length) {
        console.warn(`Grand Prix track validation: ${errors.length} error(s)`)
        for (const e of errors.slice(0, 40)) {
          console.warn(`  ${e.message}`)
          const marker = meshBlock('#ff2a2a', e.x, e.y + 0.5, e.z, 0.7, 0.7, 0.7)
          marker.isPickable = false
        }
      }
    }
    // Corner flags at the hairpin.
    let hairpinS = 0
    let minX = Infinity
    for (let s = 0; s < length; s += 1) {
      const p = pointAt(s)
      if (p.x < minX) { minX = p.x; hairpinS = s }
    }
    const hairpin = pointAt(hairpinS)
    const hairpinPerp = { x: Math.cos(hairpin.yaw), z: -Math.sin(hairpin.yaw) }
    for (const side of [-1.6, 1.6]) {
      block('#ff6f8f', hairpin.x + hairpinPerp.x * side, hairpin.y + 1.2, hairpin.z + hairpinPerp.z * side, 0.12, 2.4, 0.12)
      block('#ffdc79', hairpin.x + hairpinPerp.x * side, hairpin.y + 2.4, hairpin.z + hairpinPerp.z * side, 0.3, 0.2, 0.3)
    }
    // Expose the primitive count for the phase report.
    Object.assign(gpStats, { slabs, railParts })
  }

  // Residents stroll back and forth inside the buildings.
  const walkerObserver = scene.onBeforeRenderObservable.add(() => {
    if (!walkers.length) return
    const t = performance.now() / 1000
    for (const w of walkers) {
      const swing = Math.sin(t * w.speed + w.phase)
      const k = (swing + 1) / 2
      w.root.position.x = w.x0 + (w.x1 - w.x0) * k
      w.root.position.z = w.z0 + (w.z1 - w.z0) * k
      const dir = Math.cos(t * w.speed + w.phase) >= 0 ? 1 : -1
      w.root.rotation.y = Math.atan2((w.x1 - w.x0) * dir, (w.z1 - w.z0) * dir)
    }
  })
  scene.onDisposeObservable.addOnce(() => scene.onBeforeRenderObservable.remove(walkerObserver))

  // The elders come alive in place: tai chi sweeps, slurping, squats, tea
  // pouring, fan-waving, gossip and a table-wide cheer. One clock, no
  // per-frame allocation.
  const elderObserver = scene.onBeforeRenderObservable.add(() => {
    if (!elders.length) return
    const t = performance.now() / 1000
    for (const e of elders) {
      const w = t * e.speed + e.phase
      if (e.kind === 'tai-chi') {
        const s = Math.sin(w)
        e.armL.rotation.x = -0.6 - s * 0.9
        e.armR.rotation.x = -0.6 + s * 0.9
        e.root.position.y = Math.abs(Math.sin(w * 0.5)) * 0.05
        e.root.rotation.z = s * 0.06
        e.head.rotation.y = Math.sin(w * 0.5) * 0.3
      } else if (e.kind === 'eat') {
        const bite = Math.max(0, Math.sin(w * 2.6))
        e.armR.rotation.x = -0.55 - bite * 0.95
        e.armL.rotation.x = -0.5
        e.head.rotation.x = 0.22 - bite * 0.5
      } else if (e.kind === 'squat') {
        const dip = (Math.sin(w * 1.9) + 1) / 2
        e.root.position.y = -dip * 0.3
        e.root.rotation.x = dip * -0.16
        e.armL.rotation.x = -1.0 - dip * 0.8
        e.armR.rotation.x = -1.0 - dip * 0.8
        e.head.rotation.x = dip * 0.1
      } else if (e.kind === 'pour') {
        const tilt = Math.max(0, Math.sin(w * 1.4))
        e.armR.rotation.x = -1.15 - tilt * 0.35
        e.armL.rotation.x = -0.3
        e.head.rotation.x = 0.3
        e.root.rotation.y = e.yaw + Math.sin(w * 0.5) * 0.18
      } else if (e.kind === 'fan') {
        e.armL.rotation.x = -1.5
        e.armL.rotation.z = Math.sin(w * 5) * 0.55
        e.armR.rotation.x = -0.15
        e.head.rotation.z = Math.sin(w * 0.7) * 0.12
      } else if (e.kind === 'gossip') {
        e.armR.rotation.x = -1.0 + Math.sin(w * 2.2) * 0.45
        e.armL.rotation.x = -0.1
        e.head.rotation.y = Math.sin(w * 0.9) * 0.5
        e.head.rotation.x = Math.sin(w * 1.7) * 0.14
      } else if (e.kind === 'cheer') {
        const clap = Math.max(0, Math.sin(w * 4))
        e.armL.rotation.x = -2.3 + clap * 0.5
        e.armR.rotation.x = -2.3 + clap * 0.5
        e.armL.rotation.z = -0.3 - (1 - clap) * 0.5
        e.armR.rotation.z = 0.3 + (1 - clap) * 0.5
        e.root.position.y = Math.abs(Math.sin(w * 2)) * 0.06
      }
    }
  })
  scene.onDisposeObservable.addOnce(() => scene.onBeforeRenderObservable.remove(elderObserver))

  // --- The round square: fountain, notice board and flag ---
  // Fountain: a chunky stone basin with a tiered centre and a slim water jet.
  {
    const fx = cityRoundabout.x
    const fz = cityRoundabout.z
    const basin = '#c6b79f'
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2
      block(basin, fx + Math.cos(a) * 1.34, 0.26, fz + Math.sin(a) * 1.34, 0.52, 0.52, 0.52)
    }
    block('#aeb39f', fx, 0.3, fz, 2.25, 0.05, 2.25)
    block(water, fx, 0.34, fz, 2.1, 0.03, 2.1)
    block('#a99a80', fx, 0.66, fz, 0.72, 1.0, 0.72)
    block('#d5c8b0', fx, 1.2, fz, 1.35, 0.16, 1.35)
    block(water, fx, 1.3, fz, 1.15, 0.03, 1.15)
    block('#bfe9ef', fx, 1.62, fz, 0.16, 0.55, 0.16, windows)
    block('#a9dfe8', fx, 1.98, fz, 0.26, 0.16, 0.26, windows)
    for (const [dx, dz] of [[-0.55, 0.4], [0.6, 0.35], [0.15, -0.62]] as const) {
      block('#a9dfe8', fx + dx, 1.52, fz + dz, 0.12, 0.3, 0.12, windows)
    }
  }

  // Notice board with the weekly programme and a small roof.
  {
    const b = cityProps.noticeBoard
    const x = (b.x0 + b.x1) / 2
    const z = (b.z0 + b.z1) / 2
    block('#6b4b32', x, 0.55, z, 0.14, 1.1, 0.14)
    block('#6b4b32', x, 0.55, z, 0.14, 1.1, 0.14)
    block('#8a5a3b', x, 1.3, z, b.x1 - b.x0, 0.96, 0.08)
    block('#f2e6cf', x, 1.3, z - 0.06, b.x1 - b.x0 - 0.12, 0.8, 0.03)
    for (let paper = 0; paper < 3; paper++) {
      block(['#d9efb0', '#ffe3a8', '#cfe2f3'][paper], x - 0.66 + paper * 0.66, 1.44, z - 0.085, 0.5, 0.36, 0.02)
    }
    block(teal, x, 1.86, z, b.x1 - b.x0 + 0.14, 0.1, 0.24)
  }

  // Flagpole with a small pennant.
  block('#ded6c6', cityProps.flag.x0 + 0.16, 2.05, cityProps.flag.z0 + 0.16, 0.09, 4.1, 0.09)
  block('#d34b3f', cityProps.flag.x0 + 0.5, 3.72, cityProps.flag.z0 + 0.16, 0.72, 0.42, 0.05)
  block('#e8b23f', cityProps.flag.x0 + 0.5, 3.3, cityProps.flag.z0 + 0.16, 0.48, 0.4, 0.05)

  // --- Viện dưỡng lão Bình Minh: the landmark at the end of the street ---
  const home = nursingHome
  const homeW = home.x1 - home.x0
  const homeD = home.z1 - home.z0
  const homeX = (home.x0 + home.x1) / 2
  const homeZ = (home.z0 + home.z1) / 2
  const floorH = 3.15
  const lobbyH = home.lobbyH
  const roofY = lobbyH + (home.floors - 1) * floorH + 1.1
  const nursingShell = cityEnterables.find((entry) => entry.id === 'nursing')!
  // Ground-floor lobby is hollow and enterable; the upper floors stay a solid mass.
  block('#d8c8a8', homeX, 0.04, homeZ, homeW - 0.2, 0.08, homeD - 0.2)
  for (const wall of nursingShell.walls) {
    block(plaster, (wall.x0 + wall.x1) / 2, lobbyH / 2, (wall.z0 + wall.z1) / 2,
      wall.x1 - wall.x0, lobbyH, wall.z1 - wall.z0)
    block('#e7d3ae', (wall.x0 + wall.x1) / 2, 0.31, (wall.z0 + wall.z1) / 2,
      wall.x1 - wall.x0 + 0.06, 0.62, wall.z1 - wall.z0 + 0.06)
  }
  block(plaster, homeX, (roofY + lobbyH) / 2, homeZ, homeW, roofY - lobbyH, homeD)
  block(plaster, homeX, lobbyH + 0.1, homeZ, homeW, 0.2, homeD)
  // The cornice sits on the lobby ceiling — it used to run across the lobby at
  // eye height and hide the whole room. One band per upper floor above it.
  block(ochre, homeX, lobbyH, homeZ, homeW + 0.22, 0.16, homeD + 0.22)
  for (let floor = 1; floor < home.floors; floor++) {
    block('#e2cba4', homeX, lobbyH + floor * floorH, homeZ, homeW + 0.12, 0.16, homeD + 0.12)
  }
  block(teal, homeX, roofY + 0.08, homeZ, homeW + 0.38, 0.2, homeD + 0.38)
  // Stepped terracotta roof with a ridge and two vents.
  for (let step = 0; step < 4; step++) {
    const shrink = step * 0.9
    block(step % 2 ? '#a8463a' : terracotta, homeX, roofY + 0.32 + step * 0.42,
      homeZ, homeW + 0.3 - shrink, 0.44, homeD + 0.3 - shrink)
  }
  block('#8f3b31', homeX, roofY + 1.98, homeZ, 0.5, 0.34, 0.5)
  block('#8d9aa8', homeX + 1.3, roofY + 2.45, homeZ - 2.1, 0.8, 1.0, 0.8)
  block('#5f6c79', homeX + 1.3, roofY + 2.98, homeZ - 2.1, 0.9, 0.12, 0.9)
  // Rooftop terrace rail and planters on the east edge.
  block('#7f8f89', home.x1 - 0.32, roofY + 0.62, homeZ, 0.1, 0.72, homeD - 0.8)
  for (const z of [home.z0 + 1.5, homeZ - 1.4, homeZ + 1.8, home.z1 - 1.5]) {
    block('#b06a4a', home.x1 - 0.85, roofY + 0.62, z, 0.7, 0.34, 0.7)
    block(leafMid, home.x1 - 0.85, roofY + 0.88, z, 0.5, 0.24, 0.5)
  }

  const doorZ = home.doorZ
  const faceX = home.x1
  // Windows and balconies on the east facade facing the square.
  for (let floor = 0; floor < home.floors; floor++) {
    const y = floor === 0 ? 1.9 : lobbyH + (floor - 1) * floorH + 1.4
    const columns = 5
    for (let column = 0; column < columns; column++) {
      const z = home.z0 + 1.55 + column * ((homeD - 3.1) / (columns - 1))
      if (floor === 0 && Math.abs(z - doorZ) < home.doorHalf + 1.25) continue
      block('#2f3a44', faceX + 0.02, y, z, 0.06, 1.42, 1.02)
      block(lit, faceX + 0.07, y, z, 0.05, 1.2, 0.82, windows)
      block(ochre, faceX + 0.1, y + 0.79, z, 0.11, 0.12, 1.12)
      block(ochre, faceX + 0.11, y - 0.79, z, 0.14, 0.12, 1.12)
    }
    if (floor > 0) {
      block('#cdbfa8', faceX + 0.46, y - 1.16, homeZ, 0.92, 0.14, homeD - 1.4)
      block(teal, faceX + 0.9, y - 0.68, homeZ, 0.08, 0.1, homeD - 1.4)
      for (let z = home.z0 + 1.0; z <= home.z1 - 1.0; z += 1.1) {
        block(teal, faceX + 0.9, y - 0.9, z, 0.06, 0.3, 0.06)
      }
    }
  }
  // Entrance: porch, steps, an open doorway, canopy and the name board.
  for (const side of [-1, 1]) {
    block('#3a4744', faceX + 0.04, 1.35, doorZ + side * (home.doorHalf + 0.06), 0.1, 2.7, 0.12)
  }
  block('#3a4744', faceX + 0.04, 2.76, doorZ, 0.1, 0.24, home.doorHalf * 2)
  // Transom above the door: fills the wall gap from the lintel to the ceiling.
  block(plaster, home.x1 - 0.15, (lobbyH + 2.88) / 2, doorZ, 0.3, lobbyH - 2.88, home.doorHalf * 2 - 0.2)
  // Door leaf swung open against the inner wall, so the lobby entrance reads as open.
  block('#8a6b4f', faceX - 0.45, 1.3, doorZ - home.doorHalf - 0.03, 0.9, 2.2, 0.06)
  block('#caa06a', faceX - 0.82, 1.35, doorZ - home.doorHalf - 0.07, 0.18, 0.18, 0.04)
  for (const side of [-1, 1]) {
    block(plasterWarm, faceX + 0.72, 1.5, doorZ + side * (home.doorHalf + 0.55), 1.44, 3.0, 0.34)
    block(teal, faceX + 1.5, 3.12, doorZ + side * (home.doorHalf + 0.55), 0.16, 0.22, 0.42)
  }
  block(plasterWarm, faceX + 0.72, 3.22, doorZ, 1.5, 0.24, home.doorHalf * 2 + 1.7)
  block(teal, faceX + 1.44, 3.34, doorZ, 0.16, 0.2, home.doorHalf * 2 + 1.8)
  block(stone, faceX + 0.34, 0.09, doorZ, 0.7, 0.18, home.doorHalf * 2 + 1.3)
  block(stone, faceX + 0.62, 0.19, doorZ, 0.5, 0.16, home.doorHalf * 2 + 0.9)
  signs.push(gymSign(scene, geometry, 'VIỆN DƯỠNG LÃO', '#ffe6b8', faceX + 0.2, 3.92, doorZ, 6.2, 0.82, Math.PI / 2))
  signs.push(gymSign(scene, geometry, 'BÌNH MINH', '#cfe9c7', faceX + 0.2, 2.9, doorZ, 1.7, 0.34, Math.PI / 2))

  // Wheelchair ramp on the north side of the entrance, with a teal handrail.
  for (let step = 0; step < 7; step++) {
    const z = doorZ + home.doorHalf + 1.1 + step * 0.34
    const y = Math.max(0.06, 0.48 - step * 0.06)
    block('#cfc3b0', faceX + 0.6, y, z, 1.0, 0.12, 0.36)
  }
  for (const side of [0.25, 0.95]) {
    block(teal, faceX + 0.6 + side, 0.9, doorZ + home.doorHalf + 2.1, 0.05, 0.06, 2.5)
    for (let post = 0; post < 4; post++) {
      block(teal, faceX + 0.6 + side, 0.6, doorZ + home.doorHalf + 1.2 + post * 0.7, 0.05, 0.6, 0.05)
    }
  }
  // Potted plants flanking the door.
  for (const side of [-1, 1]) {
    const z = doorZ + side * (home.doorHalf + 1.35)
    block('#b06a4a', faceX + 0.95, 0.3, z, 0.46, 0.6, 0.46)
    block(leafDark, faceX + 0.95, 0.74, z, 0.7, 0.5, 0.7)
    block(leafLight, faceX + 0.95, 1.0, z, 0.44, 0.34, 0.44)
  }

  // Finish-line scoreboard, read on the way to the gate.
  {
    const board = cityProps.scoreboard
    const x = (board.x0 + board.x1) / 2
    const z = (board.z0 + board.z1) / 2
    block('#6b4b32', x, 0.7, z, board.x1 - board.x0, 1.4, 0.12)
    block('#f2e6cf', x, 0.92, z - 0.08, board.x1 - board.x0 - 0.14, 0.9, 0.02)
    signs.push(gymSign(scene, geometry, 'BẢNG ĐIỂM', '#d9efb0', x, 1.62, z - 0.09, 2.3, 0.34, Math.PI))
  }

  // --- Two residents already waiting for the race ---
  function staticWheelchair(x: number, z: number, jersey: string, yaw: number) {
    const root = new TransformNode('resident wheelchair', scene)
    const mat = (hex: string) => paint(`resident ${hex}`, hex)
    const at = (hex: string, px: number, py: number, pz: number, w: number, h: number, d: number) => {
      const mesh = geometry.box('resident part', px, py, pz, w, h, d, mat(hex))
      mesh.parent = root
      return mesh
    }
    at(charcoal, -0.36, 0.33, -0.02, 0.1, 0.66, 0.66)
    at(charcoal, 0.36, 0.33, -0.02, 0.1, 0.66, 0.66)
    at('#3c4148', -0.16, 0.12, 0.34, 0.08, 0.22, 0.22)
    at('#3c4148', 0.16, 0.12, 0.34, 0.08, 0.22, 0.22)
    at('#6d6a63', 0, 0.46, -0.1, 0.44, 0.08, 0.44)
    at('#4b5f7d', 0, 0.54, -0.02, 0.44, 0.10, 0.42)
    at('#4b5f7d', 0, 0.78, -0.24, 0.44, 0.46, 0.10)
    at(jersey, 0, 0.76, 0.06, 0.42, 0.36, 0.26)
    at('#f0c8a0', 0, 1.04, 0.1, 0.28, 0.28, 0.26)
    at('#eceae2', 0, 1.16, 0.1, 0.3, 0.12, 0.28)
    at('#f0c8a0', -0.32, 0.68, 0.0, 0.12, 0.38, 0.12)
    at('#f0c8a0', 0.32, 0.68, 0.0, 0.12, 0.38, 0.12)
    root.position.set(x, 0, z)
    root.rotation.y = yaw
    extra.push(...root.getChildMeshes() as Mesh[])
    return root
  }
  staticWheelchair(-61.1, 53, '#d97b5a', Math.PI / 2)
  staticWheelchair(-61.1, 55, '#5f8fc4', Math.PI / 2)
  staticWheelchair(-61, 57, '#b76f8a', Math.PI / 2)

  // A resident out for some sun in the square, waving.
  {
    const x = -66.6
    const z = 27
    block('#5a4a63', x, 0.34, z, 0.5, 0.68, 0.34)
    block('#b76f8a', x, 0.92, z, 0.58, 0.62, 0.4)
    block('#f0c8a0', x, 1.12, z, 0.16, 0.5, 0.16)
    block('#f0c8a0', x, 1.44, z, 0.4, 0.42, 0.38)
    block('#dcdcdc', x, 1.66, z, 0.44, 0.2, 0.42)
    block('#dcdcdc', x - 0.05, 1.55, z - 0.24, 0.3, 0.3, 0.24)
    meshBlock('#f0c8a0', x + 0.42, 1.12, z - 0.06, 0.16, 0.62, 0.16).rotation.z = -0.85
    block('#f0c8a0', x - 0.4, 0.95, z, 0.16, 0.5, 0.16)
    block('#7c5a3c', x - 0.46, 0.5, z + 0.06, 0.06, 1.0, 0.06)
    block('#5a4a63', x, 0.08, z + 0.4, 0.34, 0.12, 0.3)
  }

  // --- The kite field ---
  {
    const { x0, x1, z0, z1 } = cityKitePark
    const x = (x0 + x1) / 2
    const z = (z0 + z1) / 2
    block('#7fa862', x, 0.006, z, x1 - x0, 0.012, z1 - z0)
    block('#8fb872', x, 0.01, z, x1 - x0 - 0.4, 0.008, z1 - z0 - 0.4)
    for (let i = 0; i < 40; i++) {
      block(['#f2a7c3', '#ffe08a', '#f4efe3'][i % 3], x0 + 0.8 + ((i * i * 1.37 + i * 2.1) % (x1 - x0 - 1.6)), 0.1, z0 + 0.8 + ((i * 5.17) % (z1 - z0 - 1.6)), 0.16, 0.12, 0.16)
    }
  }

  // --- Oval race arena ---
  // A small oval bowl drawn close round the start/finish loop, on the plot
  // north of the shops. A stone
  // foundation carries a dark oval floor with painted rings and a lit rim,
  // three tier rings with crowd, a dome canopy over the west tiers on
  // columns, floodlights, an open sea-facing north stand, and a shoreline
  // esplanade behind it. The main gate stays square-on to the main street;
  // the final approach enters through the east gap and rejoins the grid.
  // The whole yard is the race stop.
  {
    const { x: arenaX, z: arenaZ, foundationRx: arenaRX, foundationRz: arenaRZ, floorRx: floorRX, floorRz: floorRZ } = ARENA
    const ellipseX = (th: number, rx: number) => arenaX + Math.cos(th) * rx
    const ellipseZ = (th: number, rz: number) => arenaZ + Math.sin(th) * rz
    const ellipseYaw = (th: number, rx: number, rz: number) => Math.atan2(-rz * Math.cos(th), -rx * Math.sin(th))
    const px = (cityPlayground.x0 + cityPlayground.x1) / 2
    const pz = (cityPlayground.z0 + cityPlayground.z1) / 2
    const pw = cityPlayground.x1 - cityPlayground.x0
    const pd = cityPlayground.z1 - cityPlayground.z0

    const foundation = CreateCylinder('arena foundation', { diameter: arenaRX * 2, height: 2.6, tessellation: 48 }, scene)
    foundation.scaling.z = arenaRZ / arenaRX
    foundation.position.set(arenaX, -1.35, arenaZ)
    foundation.material = paint('arena foundation', '#8f8375')
    foundation.isPickable = false
    const bowlFloor = CreateCylinder('arena floor', { diameter: floorRX * 2, height: 0.18, tessellation: 48 }, scene)
    bowlFloor.scaling.z = floorRZ / floorRX
    bowlFloor.position.set(arenaX, -0.07, arenaZ)
    bowlFloor.material = paint('arena floor', '#05090f')
    bowlFloor.isPickable = false

    // Painted rings on the oval floor: centre circle and an outer ring.
    for (const [ringRX, segLen] of [[2.2, 0.55], [6.9, 1.2]] as const) {
      const ringRZ = ringRX * (floorRZ / floorRX)
      for (let seg = 0; seg < 24; seg++) {
        const th = (seg / 24) * Math.PI * 2
        const tick = meshBlock('#2fd0e6', ellipseX(th, ringRX), 0.05, ellipseZ(th, ringRZ), segLen, 0.02, 0.18)
        tick.rotation.y = ellipseYaw(th, ringRX, ringRZ)
      }
    }

    // Low rim wall with a glowing light on every segment (skipped where
    // the race lines and the main gate pass through): east arrival gap,
    // north departure gap and the south gate.
    for (let seg = 0; seg < 36; seg++) {
      const deg = seg * 10
      if (arenaGap(deg)) continue
      const th = (deg * Math.PI) / 180
      const wx = ellipseX(th, floorRX + 0.4)
      const wz = ellipseZ(th, floorRZ + 0.4)
      const wall = meshBlock('#6d675e', wx, 0.3, wz, 1.4, 0.6, 0.3)
      wall.rotation.y = ellipseYaw(th, floorRX + 0.4, floorRZ + 0.4)
      block('#ffe3a8', wx, 0.7, wz, 0.3, 0.22, 0.3, windows)
    }

    // Three concentric oval tier rings with gaps for the race lines and gate.
    const tierRings = [
      { rx: floorRX + 0.8, rz: floorRZ + 0.8, h: 0.55 },
      { rx: floorRX + 1.6, rz: floorRZ + 1.6, h: 1.1 },
      { rx: floorRX + 2.4, rz: floorRZ + 2.4, h: 1.65 },
    ]
    for (const { rx, rz, h } of tierRings) {
      for (let seg = 0; seg < 36; seg++) {
        const deg = seg * 10
        if (arenaGap(deg)) continue
        const th0 = (deg * Math.PI) / 180
        const th1 = ((deg + 10) * Math.PI) / 180
        const segLen = Math.hypot(
          ellipseX(th1, rx) - ellipseX(th0, rx),
          ellipseZ(th1, rz) - ellipseZ(th0, rz),
        ) * 0.94
        const thm = ((deg + 5) * Math.PI) / 180
        const tier = meshBlock('#b8a888', ellipseX(thm, rx), h / 2, ellipseZ(thm, rz), segLen, h, 0.86)
        tier.rotation.y = ellipseYaw(thm, rx, rz)
      }
    }

    // Crowd on the tiers, facing the bowl centre.
    const crowdShirts = ['#d97b5a', '#5f8fc4', '#b76f8a', '#cbe86b', '#e8a7b8', '#8fd0c0', '#e6c08b', '#a8c9a0']
    for (let n = 0; n < 22; n++) {
      const deg = (n * 47) % 360
      if (arenaGap(deg)) continue
      const th = (deg * Math.PI) / 180
      const tier = tierRings[n % 3]
      const figure = person(ellipseX(th, tier.rx), ellipseZ(th, tier.rz),
        crowdShirts[n % crowdShirts.length], '#3c4148', Math.atan2(-Math.cos(th) * tier.rx, -Math.sin(th) * tier.rz))
      figure.position.y = tier.h
    }

    // Each four-panel bay lands on one of the five collision columns.
    const roofY = (i: number) => 5.6 + 0.7 * Math.sin(i * Math.PI / 16)
    cityProps.stadiumColumns.forEach((col, i) => {
      const cx = (col.x0 + col.x1) / 2
      const cz = (col.z0 + col.z1) / 2
      const top = roofY(i * 4)
      block('#8d9aa8', cx, top / 2, cz, 0.3, top, 0.3)
      block(teal, cx, top - 0.22, cz, 0.56, 0.32, 0.56)
    })
    for (let i = 0; i < 16; i++) {
      const a = (120 + i * 7.5) * Math.PI / 180
      const b = a + Math.PI / 24
      const panel = (color: string, rx: number, rz: number, drop: number, h: number, depth: number, lamp = false) => {
        const x = ellipseX(a, rx), z = ellipseZ(a, rz)
        const dx = ellipseX(b, rx) - x, dz = ellipseZ(b, rz) - z
        const dy = roofY(i + 1) - roofY(i)
        const mesh = meshBlock(color, x + dx / 2, roofY(i) + dy / 2 - drop, z + dz / 2,
          Math.hypot(dx, dy, dz) + depth * 0.17, h, depth, lamp ? windows : undefined, 'plain')
        mesh.rotation.set(0, Math.atan2(-dz, dx), Math.atan2(dy, Math.hypot(dx, dz)))
      }
      panel('#9fc6bd', arenaRX + 0.3, arenaRZ + 0.3, 0, 0.24, 2.7)
      panel(teal, arenaRX - 0.95, arenaRZ - 0.95, 0.18, 0.32, 0.3)
      if (i % 2 === 0) panel('#ffe3aa', arenaRX - 0.98, arenaRZ - 0.98, 0.39, 0.11, 0.2, true)
    }
    // Floodlight masts clear of the west canopy roof, on the west and
    // south-east aprons; the sea-facing north and the race exit stay open.
    for (const deg of [150, 210, 315]) {
      const th = (deg * Math.PI) / 180
      const lx = ellipseX(th, arenaRX + 2)
      const lz = ellipseZ(th, arenaRZ + 2)
      block('#6d675e', lx, 4, lz, 0.24, 8, 0.24)
      const nx = -Math.cos(th) * (arenaRX + 2)
      const nz = -Math.sin(th) * (arenaRZ + 2)
      const nl = Math.hypot(nx, nz)
      const ux = nx / nl
      const uz = nz / nl
      const aim = Math.atan2(nx, nz)
      const head = meshBlock('#3c4148', lx + ux * 0.16, 8.1, lz + uz * 0.16, 1.7, 0.75, 0.24)
      head.rotation.y = aim
      for (let lamp = 0; lamp < 4; lamp++) {
        const off = -0.58 + lamp * 0.39
        const bulb = meshBlock(lit, lx + ux * 0.16 - uz * off, 8.1, lz + uz * 0.16 + ux * off, 0.28, 0.45, 0.1, windows)
        bulb.rotation.y = aim
      }
    }

    // Main gate on the south side, square-on to the main street: a TRON
    // Legacy portal — angular white frame, cyan edge lights, a dark glossy
    // forecourt pad with glowing lane strips, portal kiosks either side and
    // a glowing light-cycle plinth. Everything decorative is non-solid, so
    // walkers still pass straight through the opening.
    const [gateA, gateB] = cityProps.playgroundGate
    const gateX = (gateA.x0 + gateB.x1) / 2
    const gateZ = (gateA.z0 + gateA.z1) / 2
    const tronWhite = paint('tron frame white', '#f2f7f9')
    tronWhite.specularColor = new Color3(0.32, 0.36, 0.38)
    tronWhite.specularPower = 40
    const tronDark = paint('tron frame dark', '#101920')
    const tronCyan = paint('tron edge light', '#7ef7ff', 1)
    const tronCyanDim = paint('tron edge light dim', '#3fd4ea', 0.9)
    const tronFloor = paint('tron floor', '#08131b')
    tronFloor.specularColor = new Color3(0.5, 0.8, 0.9)
    tronFloor.specularPower = 96
    const tronPortal = paint('tron portal glow', '#54e9ff', 1)
    tronPortal.alpha = 0.62
    // Every TRON part is batched by material and merged into one mesh per
    // material, so the whole portal costs a handful of draw calls instead of
    // ~45 tiny boxes.
    const tronGlow = new Set<StandardMaterial>([tronCyan, tronCyanDim, tronPortal])
    const tronBatches = new Map<StandardMaterial, Mesh[]>()
    const tronPush = (material: StandardMaterial, mesh: Mesh) => {
      const list = tronBatches.get(material)
      if (list) list.push(mesh)
      else tronBatches.set(material, [mesh])
      return mesh
    }
    const tronBox = (name: string, x: number, y: number, z: number, w: number, h: number, d: number, material: StandardMaterial) =>
      tronPush(material, geometry.box(name, x, y, z, w, h, d, material))
    const gateHalf = 2.6

    // Dark glossy forecourt pad running from the planter corridor under the gate.
    const padW = 6.4
    const padZ = gateZ - 2.15
    const padD = 7.0
    tronBox('tron forecourt floor', gateX, 0.02, padZ, padW, 0.03, padD, tronFloor)
    // Cyan outline and lane strips across the pad (the TRON floor grid).
    for (const side of [-1, 1]) {
      tronBox('tron pad edge', gateX + side * (padW / 2 - 0.06), 0.045, padZ, 0.07, 0.018, padD - 0.12, tronCyan)
      tronBox('tron pad edge', gateX, 0.045, padZ + side * (padD / 2 - 0.06), padW - 0.12, 0.018, 0.07, tronCyan)
    }
    for (let lane = 0; lane < 7; lane++) {
      const lz = padZ - 2.7 + lane * 0.9
      const half = lane % 2 === 0 ? padW / 2 - 0.55 : padW / 2 - 1.15
      tronBox('tron pad lane', gateX, 0.043, lz, half * 2, 0.014, 0.035, tronCyanDim)
    }

    // Angular white portal frame on each post, with cyan edge lights.
    for (const side of [-1, 1]) {
      const px = gateX + side * gateHalf
      tronBox('tron base', px, 0.18, gateZ, 0.96, 0.36, 0.96, tronDark)
      tronBox('tron pillar', px, 2.15, gateZ, 0.56, 3.7, 0.56, tronWhite)
      for (const face of [-1, 1]) {
        tronBox('tron pillar light', px - side * 0.2, 2.1, gateZ + face * 0.295, 0.075, 3.5, 0.035, tronCyan)
      }
      // Inward-leaning white blade sweeping up to the apex.
      const blade = tronPush(tronWhite, geometry.box('tron arch blade', 0, 0, 0, 0.26, 2.95, 0.46, tronWhite))
      blade.position.set(gateX + side * 1.575, 4.85, gateZ)
      blade.rotation.z = side * 0.773
      const bladeLight = tronPush(tronCyan, geometry.box('tron arch blade light', 0, 0, 0, 0.04, 2.6, 0.48, tronCyan))
      bladeLight.position.set(gateX + side * 1.575 - side * 0.08, 4.85 - 0.078, gateZ)
      bladeLight.rotation.z = side * 0.773
    }
    tronBox('tron keystone', gateX, 6.02, gateZ, 1.36, 0.34, 0.5, tronWhite)
    tronBox('tron keystone light', gateX, 5.82, gateZ, 0.72, 0.07, 0.46, tronCyan)
    // White lintel with a cyan under-light, carrying the race banner on both faces.
    tronBox('tron lintel', gateX, 4.44, gateZ, 6.0, 0.7, 0.46, tronWhite)
    tronBox('tron lintel light', gateX, 4.02, gateZ, 4.9, 0.08, 0.48, tronCyan)
    signs.push(gymSign(scene, geometry, 'ĐƯỜNG ĐUA XE LĂN', '#8ef7ff', gateX, 4.44, gateZ - 0.245, 4.6, 0.6, Math.PI))
    signs.push(gymSign(scene, geometry, 'ĐƯỜNG ĐUA XE LĂN', '#8ef7ff', gateX, 4.44, gateZ + 0.245, 4.6, 0.6, 0))

    // Portal kiosks flanking the frame: white surround, glowing cyan screen.
    for (const side of [-1, 1]) {
      const kx = gateX + side * 3.15
      const kz = gateZ - 0.25
      tronBox('tron kiosk post', kx - 0.335, 1.15, kz, 0.11, 2.3, 0.2, tronWhite)
      tronBox('tron kiosk post', kx + 0.335, 1.15, kz, 0.11, 2.3, 0.2, tronWhite)
      tronBox('tron kiosk bar', kx, 2.245, kz, 0.78, 0.11, 0.2, tronWhite)
      tronBox('tron kiosk bar', kx, 0.055, kz, 0.78, 0.11, 0.2, tronWhite)
      tronBox('tron kiosk screen', kx, 1.15, kz - 0.06, 0.56, 2.02, 0.05, tronPortal)
    }

    // Glowing light-cycle plinth parked beside the left post, clear of the
    // walking corridor between the planters and the portal opening.
    {
      const cx = gateX - 3.0
      const cz = padZ + 1.05
      const base = CreateCylinder('tron plinth', { diameter: 1.5, height: 0.22, tessellation: 6 }, scene)
      base.position.set(cx, 0.16, cz)
      tronPush(tronDark, base)
      const rim = CreateTorus('tron plinth rim', { diameter: 1.42, thickness: 0.05, tessellation: 6 }, scene)
      rim.position.set(cx, 0.275, cz)
      tronPush(tronCyan, rim)
      for (const wheelX of [-0.42, 0.42]) {
        const wheel = CreateTorus('tron cycle wheel', { diameter: 0.62, thickness: 0.055, tessellation: 16 }, scene)
        wheel.position.set(cx + wheelX, 0.6, cz)
        wheel.rotation.x = Math.PI / 2
        tronPush(tronCyan, wheel)
      }
      tronBox('tron cycle body', cx, 0.62, cz, 0.66, 0.1, 0.16, tronCyan)
      tronBox('tron cycle cowl', cx + 0.08, 0.86, cz, 0.46, 0.3, 0.2, tronWhite)
      tronBox('tron cycle tail', cx - 0.34, 0.78, cz, 0.14, 0.2, 0.14, tronWhite)
    }
    for (const [material, parts] of tronBatches) {
      const merged = parts.length === 1 ? parts[0] : Mesh.MergeMeshes(parts, true, true)!
      merged.name = `tron ${material.name}`
      merged.material = material
      merged.isPickable = false
      extra.push(merged)
      if (tronGlow.has(material)) raceLights.push(merged)
    }

    // Prize board by the scoreboard, on two posts with a little roof.
    {
      const bx = (cityProps.prizeBoard.x0 + cityProps.prizeBoard.x1) / 2
      const bz = (cityProps.prizeBoard.z0 + cityProps.prizeBoard.z1) / 2
      for (const side of [-1, 1]) block('#6b4b32', bx + side * 1.1, 0.95, bz, 0.16, 1.9, 0.16)
      block('#8a5a3b', bx, 1.35, bz, 2.6, 1.3, 0.1)
      signs.push(gymSign(scene, geometry, 'BẢNG GIẢI THƯỞNG GP', '#d3f65a', bx, 1.62, bz - 0.08, 2.4, 0.6, Math.PI))
      block(teal, bx, 2.12, bz, 2.9, 0.12, 0.5)
    }

  }

  // --- Street furniture ---
  for (const { x, z } of cityProps.lamps) {
    block(teal, x, 1.55, z, 0.14, 3.1, 0.14)
    block(teal, x, 3.06, z, 0.14, 0.14, 0.9)
    block(lit, x, 2.98, z + 0.44, 0.3, 0.3, 0.3, windows)
    block('#8c6b51', x, 0.05, z, 0.36, 0.1, 0.36)
  }
  for (const bench of cityProps.benches) {
    const x = (bench.x0 + bench.x1) / 2
    const z = (bench.z0 + bench.z1) / 2
    const hx = (bench.x1 - bench.x0) / 2
    block('#a9704a', x, 0.42, z, hx * 2, 0.13, 0.62)
    block('#a9704a', x, 0.78, z + 0.26, hx * 2, 0.44, 0.1)
    for (const side of [-1, 1]) block('#5d4029', x + side * (hx - 0.16), 0.2, z, 0.14, 0.4, 0.5)
  }
  for (const planter of cityProps.planters) {
    const x = (planter.x0 + planter.x1) / 2
    const z = (planter.z0 + planter.z1) / 2
    block('#b06a4a', x, 0.24, z, planter.x1 - planter.x0, 0.48, planter.z1 - planter.z0)
    block(leafDark, x, 0.56, z, (planter.x1 - planter.x0) * 0.8, 0.28, (planter.z1 - planter.z0) * 0.8)
    block(leafLight, x, 0.74, z, (planter.x1 - planter.x0) * 0.55, 0.2, (planter.z1 - planter.z0) * 0.55)
  }
  // Bus shelter with a bench and a route board.
  {
    const b = cityProps.busStop
    const x = (b.x0 + b.x1) / 2
    const z = (b.z0 + b.z1) / 2
    block(teal, x, 1.32, b.z1, 2.5, 0.14, 0.16)
    for (const side of [-1, 1]) block(teal, x + side * 1.2, 0.75, b.z1, 0.12, 1.5, 0.12)
    block('#dfe8e4', x, 1.02, b.z0 + 0.1, 2.3, 1.1, 0.05)
    block('#a9704a', x, 0.46, b.z0 + 0.5, 1.9, 0.1, 0.42)
  }
  // Parked scooter by the shops.
  {
    const s = cityProps.scooter
    const x = (s.x0 + s.x1) / 2
    const z = (s.z0 + s.z1) / 2
    for (const side of [-1, 1]) {
      block('#2b2f33', x + side * 0.66, 0.28, z, 0.2, 0.56, 0.56)
      block('#8e9499', x + side * 0.66, 0.28, z, 0.1, 0.34, 0.34)
    }
    block('#5c9a92', x, 0.5, z, 1.3, 0.34, 0.42)
    block('#40484c', x, 0.72, z, 0.7, 0.12, 0.44)
    block('#40484c', x - 0.62, 0.95, z, 0.1, 0.8, 0.1)
    block('#40484c', x - 0.62, 1.36, z - 0.26, 0.1, 0.1, 0.52)
  }
  block('#c6533f', cityProps.hydrant.x0 + 0.18, 0.28, cityProps.hydrant.z0 + 0.18, 0.26, 0.56, 0.26)
  block('#e07a5f', cityProps.hydrant.x0 + 0.18, 0.6, cityProps.hydrant.z0 + 0.18, 0.34, 0.14, 0.34)

  // Voxel trees along the kerb and in the square, each a trunk plus three leaf tiers.
  for (const tree of cityProps.trees) {
    const s = tree.size
    block('#6b4531', tree.x, 1.1 * s, tree.z, 0.3 * s, 2.2 * s, 0.3 * s, undefined, 'log')
    block(leafDark, tree.x, 2.35 * s, tree.z, 2.0 * s, 0.6 * s, 2.0 * s)
    block(leafMid, tree.x, 2.92 * s, tree.z, 1.65 * s, 0.66 * s, 1.65 * s)
    block(leafLight, tree.x, 3.45 * s, tree.z, 1.0 * s, 0.5 * s, 1.0 * s)
  }

  flush()

  const {
    racers, raceRoot, startRace, quitRace, setGlowHook, setRacePaused, boostRace, triggerRaceAction,
    useRaceItem, skipFlyover, setSteer, setBoost, setRaceEquippedParts, racerPose, stepRaceFrame,
    setCoinListener, setRaceAudioListener, raceHud, setUnderwaterQuality, setRaceFxEnabled,
    clearRaceFx, stepRaceFxIdle, setCityNeon, stepCityNeon,
  } = createCityRace({
    scene,
    geometry,
    extra,
    coinMeshes,
    gpStats,
    neonTrack,
    startLightsMesh,
    startWait,
    startGo,
    onSeaSurfaceAlpha,
    underwater: {
      uwPlants, uwAnemones, uwFish, uwCrabs, uwJellies,
      uwRay, uwTurtle, uwCausticTex, uwCausticMesh, uwSnellTex, uwSnellMesh, uwGodrayMat, uwGodrays,
    },
  })


  // The cemetery's per-frame life: the fog closes in and the gloom settles as
  // the visitor walks in, banks of mist hang over the walks ahead and melt away
  // as they come near, the oil lanterns gutter, and the stage plays whatever
  // was touched.
  let cemeteryFogAt = 0
  const cemeteryVeil = makeCemeteryVeil(scene)
  const cemeteryGloomSky = Color3.FromHexString('#232d47')
  // How solid the ring of cloud round the island can read from afar.
  const cemeteryShroudOpacity = 0.6
  let cemeteryShroudOn = false
  function liftCemetery() {
    cemeteryVeil.lift()
    cemeterySkyVeil?.setEnabled(false)
  }
  function animateCemetery(now: number, x: number, z: number, still: boolean) {
    const inZone = x >= cemeteryZone.x0 && x <= cemeteryZone.x1 && z >= cemeteryZone.z0 && z <= cemeteryZone.z1
    const dt = cemeteryFogAt ? Math.min(0.1, Math.max(0.001, (now - cemeteryFogAt) / 1000)) : 0.016
    cemeteryFogAt = now

    // The plot sags into a cold dusk as the visitor crosses the bridge, and
    // lifts again as they step off it back to the city.
    cemeteryVeil.step(dt, inZone, cemeteryGloom(x, z), still)
    const atmosphereActive = cemeteryVeil.held
    const gloomNow = cemeteryVeil.gloom

    // The overcast veil tinting the sky above the plot while the gloom holds.
    if (cemeterySkyVeil && cemeterySkyMat) {
      const veilOn = gloomNow > 0.002
      if (veilOn) {
        cemeterySkyMat.emissiveColor.copyFrom(cemeteryGloomSky)
        cemeterySkyMat.alpha = Math.min(0.82, gloomNow * 0.8)
        if (!cemeterySkyVeil.isEnabled()) cemeterySkyVeil.setEnabled(true)
      } else if (cemeterySkyVeil.isEnabled()) {
        cemeterySkyMat.alpha = 0
        cemeterySkyVeil.setEnabled(false)
      }
    }

    // The ring of cloud round the island: always drifting whenever the plot
    // can be seen from the city side, and parting cloud by cloud as the
    // visitor walks up to each puff, so the way onto the bridge and through
    // the gate never sits behind a wall of mist.
    const shroudInRange = x >= cemeteryIsland.x0 - 70 && x <= cemeteryIsland.x1 + 70
      && z >= cemeteryIsland.z0 - 50 && z <= cemeteryIsland.z1 + 80
    let shroudDrawn = false
    if (shroudInRange) {
      const st = now * 0.001
      for (let i = 0; i < cemeteryShroudMeshes.length; i++) {
        const base = cemeteryShroudBase[i]
        const mesh = cemeteryShroudMeshes[i]
        const phase = base[4]
        const cx = base[0] + (still ? 0 : Math.sin(st * 0.11 + phase) * 1.5)
        const cz = base[1] + (still ? 0 : Math.cos(st * 0.09 + phase * 1.3) * 0.9)
        mesh.position.set(cx, base[2] + (still ? 0 : Math.sin(st * 0.24 + phase) * 0.26), cz)
        const alpha = base[3] * cemeteryShroudOpacity * cemeteryShroudAlpha(Math.hypot(x - cx, z - cz))
        mesh.visibility = alpha
        const on = alpha > 0.004
        if (on !== mesh.isEnabled()) mesh.setEnabled(on)
        if (on) shroudDrawn = true
      }
    } else if (cemeteryShroudOn) {
      for (const mesh of cemeteryShroudMeshes) mesh.setEnabled(false)
    }
    cemeteryShroudOn = shroudDrawn

    const visible = x >= cemeteryIsland.x0 - 10 && x <= cemeteryIsland.x1 + 10
      && z >= cemeteryIsland.z0 - 10 && z <= cemeteryIsland.z1 + 10
    const haunting = cemeteryStage.animate(now, x, z, visible)
    if (!visible) {
      // Park every animated cemetery mesh once the visitor is well clear, so
      // the transparent mist and smoke cost nothing from across the channel.
      if (cemeteryActive) {
        for (const mesh of [...cemeteryMistMeshes, ...cemeteryPoolMeshes]) mesh.setEnabled(false)
        cemeteryLight?.setEnabled(false)
        cemeteryActive = false
      }
      return atmosphereActive || haunting || (shroudDrawn && !still)
    }
    const shroudMoving = shroudDrawn && !still
    if (now - cemeteryFrameAt < 33) return atmosphereActive || haunting || shroudMoving
    cemeteryFrameAt = now
    cemeteryActive = true
    const t = now * 0.001

    // Banks of mist: each puff fills the view from far off and dissolves as
    // the visitor closes within cemeteryMistNear metres, with the wind sliding
    // the whole bank slowly across the walk.
    for (let i = 0; i < cemeteryMistMeshes.length; i++) {
      const base = cemeteryMistBase[i]
      const drift = still ? 0 : Math.sin(t * 0.18 + i * 0.9) * 0.5
      const mx = base[0] + drift
      const mz = base[1] + (still ? 0 : Math.cos(t * 0.14 + i * 1.4) * 0.3)
      const mesh = cemeteryMistMeshes[i]
      mesh.position.set(mx, base[2] + (still ? 0 : Math.sin(t * 0.4 + i) * 0.08), mz)
      const alpha = base[3] * cemeteryMistAlpha(Math.hypot(x - mx, z - mz))
      mesh.visibility = alpha
      mesh.setEnabled(alpha > 0.004)
    }
    // Low pools of ground mist over the lawns, sliding with the wind.
    for (let i = 0; i < cemeteryPoolMeshes.length; i++) {
      const base = cemeteryPoolBase[i]
      const mesh = cemeteryPoolMeshes[i]
      mesh.position.x = base[0] + (still ? 0 : Math.sin(t * 0.21 + i * 0.7) * 0.42)
      mesh.position.z = base[1] + (still ? 0 : Math.cos(t * 0.17 + i * 1.3) * 0.34)
      const alpha = 0.12 * cemeteryMistAlpha(Math.hypot(x - mesh.position.x, z - mesh.position.z), 3.5, 12)
      mesh.visibility = alpha
      mesh.setEnabled(alpha > 0.004)
    }
    // A warm lantern light that follows the visitor along the walks.
    if (cemeteryLight) {
      cemeteryLight.setEnabled(visible)
      if (visible) {
        cemeteryLight.position.set(x, 3.1, z)
        cemeteryLight.intensity = (still ? 0.62 : 0.6 + 0.16 * Math.sin(now / 80) + 0.07 * Math.sin(now / 23))
      }
    }
    return visible || atmosphereActive || haunting || shroudMoving
  }

  return { ground, windows, signs, extra, raceTrim, raceLights, coinMeshes, racers, raceRoot, landing: cityLanding, startRace, quitRace, setGlowHook, setRacePaused, boostRace, triggerRaceAction, useRaceItem, skipFlyover, setSteer, setBoost, setRaceEquippedParts, racerPose, stepRaceFrame, setCoinListener, setRaceAudioListener, raceHud, setUnderwaterQuality, setRaceFxEnabled, clearRaceFx, stepRaceFxIdle, setCityNeon, stepCityNeon, animateCemetery, rebaseCemeteryFog: cemeteryVeil.rebase, liftCemetery, cemetery: cemeteryStage, grandPrix: gpStats }
}
