import { block as bodyPart, cuts } from './blockShapes'
import { phoViewLayer } from './phoView.hot'
import { nextPhoTarget, phoCashier, phoCashierCounter, phoKitchen, phoQueueSlots, phoRoom, phoTableApproach, phoTables, phoTrash, phoCanDiscard, type PhoShift, type PhoTarget } from './phoShift'
import { posePhoCustomer, resetPhoHost, stepPhoCheckoutEffect, stepPhoKitchen, stepPhoServiceEffect } from './phoScene.hot'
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
import { blockPattern, isLeafClump, patternIndex, type BlockPattern } from './blockStyle'
import { computeKiteSegment, isInKiteFlightGap, kiteFlightLift } from './games/wheelchair-race/gameplay/raceKite'
import { neonRaceViewLayer } from './games/wheelchair-race/rendering/neon/raceNeon'
import { gymSign } from './games/badminton/rendering/court/gym'
import { cemeteryGloom, cemeteryMistAlpha, cemeteryShroudAlpha } from './games/cemetery/gameplay/cemetery'
import { makeCemeteryVeil } from './games/cemetery/rendering/cemeteryVeil'
import { makeCemeteryStage } from './games/cemetery/rendering/cemeteryStage'
import { gateDeckParts } from './farGate'
import { makeParkGarden } from './parkGarden'
import { onParkPath } from './parkLayout'
import { deckColors, makePlazaPaverTexture, makeStreetTexture, plazaPaverUv } from './sunsetSky'
import { cityAvenues, cityBeach, cityLanes, cityLots, cityRoundabout, clubLink, clubSpine } from './cityPlan'
import {
  ARENA, BEACH_RAMP, SEABED_RECT, SEABED_TOP, beachRampY,
  grandPrixPath, pitchAt, pointAt, rockObstacles, rollAt, SEA_Y,
  sectorAt, startBeaconOffset, streetHalfWidth, trackCuts, trackLength, turnDelta, validateTrackPath,
  type TrackSample,
} from './games/wheelchair-race/track/grandPrix'
import { attachFlatTone } from './flatTone'
import { easedBoxData, squareBlock, type FigurePart, type makeGeometry } from './geometry'
import { leafClumpData } from './softShapes'
import { armPieces, eyeSpot, hairStyleAt, headHeight, headPieces, legPieces, movedPieces, personPieces, shoulder, shade, torsoPieces, type PersonLook, type Piece } from './peopleShapes'
import * as items from './itemShapes'
import * as build from './buildingShapes'
import * as street from './cityShapes'
import { awning, pile, railing } from './clubShapes'
import { conifer, flower, hipRoof, roundTree, slenderTree, tuft } from './sceneryShapes'
import { move } from './itemShapes'
import { flagstone, forTheWorld, loftData, placed, ringData, roundBlockData, roundedRect, roundKind, slabData, turnedData } from './roundShapes'
import { sheetData } from './sceneryShapes'
import {
  cityBridge, cityBuildings, cityEnterables, cityGate,
  parkPlan, cityLand, cityLanding, cityNorthLand, cityPlayground, cityProps, cityStreet, cityWestLand, parkSouth,
  arenaGap, cityKitePark, cemeteryFogPools, cemeteryGateX, cemeteryIsland, cemeteryMistBanks, cemeteryShroudClouds, cemeteryZone, houseSolids, nursingHome, parkLake, pierDeck, pierRails, trackTerrain, wallThickness, walkSurfaceY,
  binPatrol,
} from './walkmap'

type Block = (hex: string, x: number, y: number, z: number, w: number, h: number, d: number, into?: Mesh[], pat?: BlockPattern) => Mesh

type Put = (pieces: readonly Piece[], x: number, y: number, z: number, yaw?: number) => void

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
  const template = squareBlock(block('#ffffff', 0, 0, 0, 1, 1, 1, [], 'plain'), 1, 1, 1)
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

function staticCityBlocks(scene: Scene, create: Block, into?: Mesh[], place?: Put) {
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
    const kind = roundKind(w, h, d)
    const { positions: p, normals: n, uvs: uv, indices } = !pat && isLeafClump(hex, w, h, d)
      ? leafClumpData(w, h, d) : kind ? roundBlockData(kind, w, h, d) : easedBoxData(w, h, d)
    for (let i = 0; i < p.length; i += 3) {
      data.positions.push(p[i] + Math.fround(x), p[i + 1] + Math.fround(y), p[i + 2] + Math.fround(z))
      normals.push(n[i], n[i + 1], n[i + 2])
      data.colors.push(color.r, color.g, color.b, 1)
      data.uv2.push(pattern, 0)
    }
    for (let i = 0; i < uv.length; i++) data.uvs.push(uv[i])
    for (let i = 0; i < indices.length; i++) data.indices.push(base + indices[i])
    data.parts++
  }
  // Things with a shape of their own join the same batch as the blocks.
  function put(pieces: readonly Piece[], x: number, y: number, z: number, yaw = 0, size = 1): void {
    if (!into) {
      place?.(size === 1 ? pieces : move(pieces, 0, 0, 0, 0, size), x, y, z, yaw)
      return
    }
    for (const { hex, shape } of yaw || size !== 1 ? move(pieces, 0, 0, 0, yaw, size) : pieces) {
      const { r, g, b } = Color3.FromHexString(hex), base = data.positions.length / 3, { positions: p, normals: n } = shape
      for (let i = 0; i < p.length; i += 3) {
        data.positions.push(p[i] + x, p[i + 1] + y, p[i + 2] + z)
        normals.push(n[i], n[i + 1], n[i + 2])
        data.colors.push(r, g, b, 1)
        data.uv2.push(0, 0)
        data.uvs.push(0, 0)
      }
      for (const index of shape.indices) data.indices.push(base + index)
      data.parts++
    }
  }
  return { block, meshBlock, put, flush }
}

type Rest<F extends (...args: never[]) => unknown> = Parameters<F> extends [unknown, unknown, ...infer R] ? R : never
type Rest3<F extends (...args: never[]) => unknown> = Parameters<F> extends [unknown, unknown, unknown, ...infer R] ? R : never

export function makeCity(scene: Scene, geometry: ReturnType<typeof makeGeometry>, createBlock: Block,
  // Sets the opacity of the ocean surface plane (built in walkway.ts).
  onSeaSurfaceAlpha?: (alpha: number) => void,
  // The batch `block` appends to when no destination is given: the ribbon
  // pushes its prebuilt vertex batches there instead of thousands of boxes.
  blockBatch?: Mesh[],
  // Puts a thing of pieces in the same batch when there is no prebuilt one.
  createItem?: Put,
  // Neon Circuit skin: the neon track layer draws the deck markings, edge
  // lines, kerbs and rail lights itself, so the legacy blocky ones are left
  // out (they sat at almost the same height and bled through the dark deck).
  neonTrack = false) {
  const { block, meshBlock, put, flush } = staticCityBlocks(scene, createBlock, blockBatch, createItem)
  const { paint } = geometry
  // Declared before the first person() call below: the interiors block that defines it
  // runs later, and a const there hit the temporal dead zone.
  const residentMat = (hex: string) => paint(`resident ${hex}`, hex)
  // Whole people carry their colours in their corners and share this one.
  const residents = residentMat('#ffffff')
  // Residents the zombies can bite (cityFolk.ts lists them).
  const kept: Record<string, TransformNode> = {}
  const signs: Mesh[] = []
  const windows: Mesh[] = []
  const extra: Mesh[] = []
  const lit = '#ffe3a8'
  // Glass and water that glow are drawn apart from the solid things.
  const shine = (pieces: readonly Piece[], x: number, y: number, z: number, yaw = 0) => windows.push(geometry.item('city glow', yaw ? move(pieces, 0, 0, 0, yaw) : pieces, x, y, z, residents))

  // Pavement plate for the district, with a stone quay edge dropping into the sea.
  const landWidth = cityLand.x1 - cityLand.x0
  const landDepth = cityLand.z1 - cityLand.z0
  const landX = (cityLand.x0 + cityLand.x1) / 2
  const landZ = (cityLand.z0 + cityLand.z1) / 2
  // One paving for the whole city, the club plaza's own: same tint, same slab
  // size, laid out in world space so it runs unbroken from plate to plate.
  const groundMat = attachFlatTone(paint('city pavement', '#ffffff'))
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
  for (const rect of [cityWestLand, parkSouth, cityNorthLand, cemeteryIsland]) {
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
    const streetMat = attachFlatTone(paint('city street', '#d5dade'))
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
      put(items.parasol(1.25, 2.4, hex), x, 0, z)
      put(items.sunBed(), x + 1.1, 0, z)
    }
  }

  // P3b: the lake on lot 6 with ducks and picnic, plus the small pier and its boat.
  {
    const lakeX = (parkLake.x0 + parkLake.x1) / 2
    const lakeZ = (parkLake.z0 + parkLake.z1) / 2
    const lakeW = parkLake.x1 - parkLake.x0
    const lakeD = parkLake.z1 - parkLake.z0
    // Round corners, and a worn stone rim that runs all the way round.
    put([build.layer('#3f7f8a', roundedRect(lakeW, lakeD, 2.4, 10), 0, 0.02, 0, 0.03)], lakeX, 0, lakeZ)
    const rim = roundedRect(lakeW, lakeD, 2.4, 10)
    put([items.bar('#b9b0a0', [...rim, rim[0]].map(([x, z]) => [x, 0.05, z, 0.17, 0.08]), { sides: 10, square: 3, ends: 0 })], lakeX, 0, lakeZ)
    for (const [dx, dz] of [[-2.4, 2.6], [2.9, -2.4]] as const) {
      put(items.lakeDuck(), lakeX + dx, 0.035, lakeZ + dz, dx > 0 ? 2.4 : 0.6)
    }
    for (const [bx, bz] of [[-75.3, 38.6], [-75.3, 43.6]] as const) {
      put(street.parkBench(1.6, '#8a5a3b'), bx, 0, bz + 0.05, Math.PI)
    }
    put(street.picnic(), -84.6, 0, 48.3)
    const px = (pierDeck.x0 + pierDeck.x1) / 2
    const pz = (pierDeck.z0 + pierDeck.z1) / 2
    block('#b78351', px, 0.04, pz, pierDeck.x1 - pierDeck.x0, 0.08, pierDeck.z1 - pierDeck.z0)
    for (let x = pierDeck.x0; x <= pierDeck.x1; x += 1.6) {
      for (const z of [pierDeck.z0 + 0.3, pierDeck.z1 - 0.3]) put([items.spun('#5d4029', [[0, 0], [0.11, 0], [0.1, 1.2], [0.07, 1.26], [0, 1.27]])], x, -0.85, z)
    }
    for (const rail of pierRails) {
      put([items.bar('#8a5a3b', [[(rail.x0 - rail.x1) / 2, 0.5, 0, 0.055, 0.042], [0, 0.49, 0, 0.055, 0.042], [(rail.x1 - rail.x0) / 2, 0.5, 0, 0.055, 0.042]], { sides: 10 })], (rail.x0 + rail.x1) / 2, 0, (rail.z0 + rail.z1) / 2)
    }
    put(items.rowBoat(1.8, 4.2, 0.62, '#d3a166', '#8a5a3b', '#b78351'), -175, -0.12, 45.5, Math.PI / 2)
    put([items.bar('#6d6a63', [[0, 0, 0, 0.07], [0, 1.9, 0, 0.05]]), items.bar('#fff8e8', [[0.06, 0.55, 0, 0.02, 0.02], [0.42, 0.62, 0.05, 0.42, 0.03], [0.3, 1.2, 0.07, 0.27, 0.03], [0.08, 1.8, 0, 0.03, 0.02]], { sides: 12, ends: 0.1 })], -175, 0.1, 45.5)
    put(street.parkBench(1.4, '#8a5a3b'), -176, 0, 39)
    signs.push(gymSign(scene, geometry, 'BẾN TÀU NHỎ', '#7ee08a', -172, 2.2, 41, 2.4, 0.6, Math.PI / 2))
  }

  // P4b: residential lane houses.
  {
    const plaster = ['#e8d9b8', '#d9c3a0', '#cfd9c2']
    for (const [index, rect] of houseSolids.entries()) {
      const cx = (rect.x0 + rect.x1) / 2
      const cz = (rect.z0 + rect.z1) / 2
      put(street.cottage(5, 4.5, plaster[index % plaster.length]), cx, 0, cz)
      put(street.mailbox(), cx - 2.6, 0, cz - 2.6)
    }
    kept['co-lan'] = person(-116.2, 39.4, '#d9a27c', '#4b5f7d', Math.PI)
    kept['chu-bay'] = person(-123.4, 39.4, '#e6c08b', '#3c4148', Math.PI)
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
      put(railing(spanW, railMetal), spanX, 0.05, z)
    }
    for (let x = spanX0 + 1.6; x < spanX1; x += 4.2) {
      for (const z of [cityBridge.z0 + 0.35, cityBridge.z1 - 0.35]) {
        put(pile(deckColors.post, 1.15, 0.15), x, 0.05, z)
      }
    }
  }
  // Warm bridge lamps on alternating sides, outside the walking width.
  for (const [x, z] of [[-33.2, cityBridge.z0 - 0.12], [-17.2, cityBridge.z1 + 0.12]] as const) {
    put([items.spun(teal, [[0, 0.98], [0.075, 0.98], [0.05, 1.1], [0.045, 1.95], [0.1, 2.02], [0.13, 2.05], [0, 2.05]]), items.spun(teal, [[0.17, 2.3], [0.15, 2.36], [0.05, 2.44], [0.02, 2.5], [0, 2.5], [0, 2.3]])], x, 0, z)
    shine([items.spun(lit, [[0, 2.04], [0.1, 2.05], [0.135, 2.16], [0.13, 2.27], [0, 2.31]])], x, 0, z)
  }

  // The planks, ropes and lamps of the old gate's bridge.
  forTheWorld(() => gateDeckParts(put))

  // --- Shops along the street ---
  const palette: Record<string, { body: string; trim: string; sign: string; accent: string }> = {
    grocery: { body: '#a8c9a0', trim: teal, sign: 'TẠP HOÁ', accent: '#d9efb0' },
    pho: { body: '#d9a27c', trim: '#7c3f2c', sign: 'QUÁN PHỞ CÔ MIKE', accent: '#ffe1b3' },
  }
  const phoFurniture: Mesh[] = []
  const phoCutaway = new TransformNode('pho cutaway walls', scene)
  const phoCutawayParts: Mesh[] = []
  function phoFixture(name: string, pieces: readonly Piece[], x: number, y: number, z: number, target = phoFurniture) {
    const mesh = geometry.item(name, pieces, x, y, z, residents)
    mesh.layerMask = phoViewLayer
    target.push(mesh)
    return mesh
  }
  function phoPanel(hex: string, x: number, y: number, z: number, w: number, h: number, d: number, target = phoFurniture) {
    return phoFixture('pho fixture', [build.layer(hex, roundedRect(w, d, Math.min(w, d) * 0.13, 4), 0, 0, 0, h)], x, y, z, target)
  }
  for (const building of cityBuildings) {
    const style = palette[building.id]
    const isPho = building.id === 'pho'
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
      block('#d8c8a8', cx, -0.03, cz, width - 0.2, 0.1, depth - 0.2)
      block(style.body, cx, building.height - 0.14, cz, width, 0.28, depth)
      if (isPho) phoPanel('#d8c8a8', cx, 0.04, cz, width - 0.2, 0.08, depth - 0.2)
      for (const wall of shell.walls) {
        block(style.body, (wall.x0 + wall.x1) / 2, building.height / 2, (wall.z0 + wall.z1) / 2,
          wall.x1 - wall.x0, building.height, wall.z1 - wall.z0)
        block(style.trim, (wall.x0 + wall.x1) / 2, 0.32, (wall.z0 + wall.z1) / 2,
          wall.x1 - wall.x0 + 0.02, 0.64, wall.z1 - wall.z0 + 0.02)
      }
      // Lintel above the open door and a welcome mat inside it.
      const door = shell.door
      const doorX = door.at
      const doorZ = faceZ - front * (0.02 + wallThickness / 2)
      block(style.trim, doorX, 2.72, doorZ, door.width + 0.02, 0.36, wallThickness)
      // One wall goes on above it from corner to corner, up to the ceiling.
      block(style.body, cx, (2.88 + building.height) / 2, doorZ, width + 0.02, building.height - 2.88, wallThickness + 0.02)
      put([build.layer('#8a6b4f', roundedRect(door.width - 0.3, 0.9, 0.12, 4), 0, 0.03, 0, 0.03), build.layer('#b98f66', roundedRect(door.width - 0.5, 0.7, 0.08, 4), 0, 0.04, 0, 0.02)], doorX, 0, doorZ - front * 0.75)
    } else {
      block(style.body, cx, building.height / 2, cz, width, building.height, depth)
      block(style.trim, cx, 0.32, cz, width + 0.08, 0.64, depth + 0.08)
    }
    // A parapet with a rounded coping round a flat roof, over a moulded band.
    block('#6d675e', cx, building.height + 0.03, cz, width + 0.2, 0.1, depth + 0.2)
    for (const side of [-1, 1]) {
      put([build.cornice(width + 0.44, '#6d675e', 0.17, 0.26)], cx, building.height + 0.12, cz + side * (depth / 2 + 0.04))
      put([build.cornice(depth + 0.44, '#6d675e', 0.17, 0.26)], cx + side * (width / 2 + 0.04), building.height + 0.12, cz, Math.PI / 2)
      put([build.cornice(width + 0.12, style.trim, 0.07, 0.16)], cx, building.height - 0.5, cz + side * depth / 2)
      put([build.cornice(depth + 0.12, style.trim, 0.07, 0.16)], cx + side * width / 2, building.height - 0.5, cz, Math.PI / 2)
      // Shuttered windows down both sides, and a rain pipe at the back corner.
      for (const along of [-0.3, 0.02, 0.34]) put(build.shutters('#f2e6cf', style.trim, shade(style.trim, 0.75), 1.1, 1.3), cx + side * (width / 2 + 0.03), 2.05, cz + along * depth, side * Math.PI / 2)
      put(build.downpipe(building.height - 0.6, '#6d675e'), cx + side * (width / 2), 0, cz - front * (depth / 2 - 0.35), side * Math.PI / 2)
    }
    for (const x of [-0.27, 0.27]) put(build.shutters('#f2e6cf', style.trim, shade(style.trim, 0.75), 1.1, 1.3), cx + x * width, 2.05, cz - front * (depth / 2 + 0.03), front > 0 ? Math.PI : 0)
    // Shopfront: a moulded doorway, a glazed window on either side, a cloth awning and a sign.
    const doorHalf = shell ? shell.door.width / 2 : 0.75, facing = front > 0 ? 0 : Math.PI
    for (const side of [-1, 1]) put([items.bar('#33403f', [[0, 0, 0, 0.11, 0.09], [0, 0.18, 0, 0.11, 0.09], [0, 0.24, 0, 0.085, 0.07], [0, 2.5, 0, 0.085, 0.07]], { sides: 10, square: 4, smooth: 1, ends: 0 })], cx + side * (doorHalf + 0.1), 0, faceZ + front * 0.05)
    put([items.bar('#33403f', [[-doorHalf - 0.24, 2.5, 0, 0.1, 0.11], [doorHalf + 0.24, 2.5, 0, 0.1, 0.11]], { sides: 10, square: 4, ends: 0.2 })], cx, 0, faceZ + front * 0.05)
    if (!shell) for (const side of [-1, 1] as const) put(build.doorLeaf(0.72, 2.4, '#8a6b4f', '#caa06a', side === 1 ? -1 : 1), cx + side * 0.37, 0, faceZ + front * 0.03, facing)
    const glazed = (width - doorHalf * 2) / 2 - 0.9
    if (glazed > 0.5) for (const side of [-1, 1]) {
      const x = cx + side * (doorHalf + (width / 2 - doorHalf) / 2 + 0.05)
      put([...build.sash(glazed, 1.15, '#33403f', '#f2e6cf', 3), build.pane('#cfe2f3', glazed, 1.15)], x, 1.5, faceZ, facing)
    }
    put(awning(width * 0.9, 2.86, 0, 1.0, 0.36, [style.trim, '#f2e6cf'], Math.floor(width * 0.9 / 0.52) | 1, 0.17), cx, 0, faceZ, facing)
    for (const side of [-1, 1]) put([items.bar('#33403f', [[side * width * 0.43, 2.0, 0.02, 0.02], [side * width * 0.43, 2.48, 0.86, 0.018]], { sides: 7 })], cx, 0, faceZ, facing)
    signs.push(gymSign(scene, geometry, style.sign, style.accent, cx, 3.34, faceZ + front * 0.33, width * 0.72, 0.66, north ? 0 : Math.PI))
    // Rooftop water tank / plant for a lived-in skyline.
    put([items.spun('#9a8b76', [[0, 0.3], [0.44, 0.3], [0.45, 0.5], [0.43, 0.54], [0.45, 0.58], [0.45, 0.8], [0.43, 0.84], [0.45, 0.88], [0.45, 1.14], [0, 1.14]], 0, 0, 0, 24), items.spun('#b05a45', [[0, 1.12], [0.5, 1.12], [0.48, 1.18], [0.12, 1.38], [0.05, 1.46], [0, 1.46]], 0, 0, 0, 24),
      ...[0.785, 2.356, 3.927, 5.498].map((a) => items.bar('#6d675e', [[Math.cos(a) * 0.36, 0, Math.sin(a) * 0.36, 0.035], [Math.cos(a) * 0.36, 0.34, Math.sin(a) * 0.36, 0.035]], { sides: 7 }))], cx - width * 0.3, building.height + 0.1, cz)
  }

  for (const wall of cityEnterables.find((entry) => entry.id === 'pho')!.walls) {
    const back = wall.x1 <= phoRoom.x0 + 0.31 || wall.z1 <= phoRoom.z0 + 0.31
    const height = back ? 2.05 : 0.25
    const x = (wall.x0 + wall.x1) / 2
    const z = (wall.z0 + wall.z1) / 2
    phoPanel(back ? '#e6b28c' : '#8d473d', x, height / 2, z, wall.x1 - wall.x0, height, wall.z1 - wall.z0, phoCutawayParts)
    if (back) phoPanel('#9d5144', x, 0.29, z, wall.x1 - wall.x0 + 0.01, 0.55, wall.z1 - wall.z0 + 0.01, phoCutawayParts)
  }
  const menuBoard = gymSign(scene, geometry, 'PHỞ TÁI · PHỞ NẠM · PHỞ TÁI NẠM', '#ffe6b8', -41.47, 1.66, 13.32, 4.7, 0.47)
  menuBoard.layerMask = phoViewLayer
  menuBoard.parent = phoCutaway
  signs.push(menuBoard)
  const cutawayMesh = Mesh.MergeMeshes(phoCutawayParts, true)
  if (cutawayMesh) {
    cutawayMesh.layerMask = phoViewLayer
    cutawayMesh.parent = phoCutaway
    cutawayMesh.isPickable = false
    extra.push(cutawayMesh)
  }
  phoCutaway.setEnabled(false)

  function setPhoRoomActive(active: boolean) {
    phoCutaway.setEnabled(active)
  }

  // --- Interiors: the shops and the nursing-home lobby, with people living in them ---
  const interiorOf = (id: (typeof cityEnterables)[number]['id']) => cityEnterables.find((entry) => entry.id === id)!.interior
  const walkers: { root: TransformNode; x0: number; x1: number; z0: number; z1: number; speed: number; phase: number }[] = []
  function person(x: number, z: number, shirt: string, pants: string, yaw = 0, skinTone = '#e8b98f', hairTone = '#3a2a22') {
    const root = new TransformNode('city resident', scene)
    geometry.figure('resident part', personPieces({
      shirt, pants, skin: skinTone, hair: hairTone, style: hairStyleAt(x, z),
    }), residents).parent = root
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
    const part = (into: TransformNode, parts: readonly (FigurePart | Piece)[]) => {
      const mesh = geometry.figure('elder part', parts, residents)
      mesh.parent = into
      extra.push(mesh)
    }
    const look: PersonLook = { shirt, pants, skin: skinTone, hair: hairTone, style: hairStyleAt(x, z) === 'short' ? 'thin' : 'bun' }
    part(root, [...legPieces(look), ...torsoPieces(look, 0.035)])
    const head = new TransformNode('elder head', scene)
    head.parent = root
    head.position.set(0, headHeight - 0.02, 0.05)
    // Round glasses, and a hairpin for whoever wears a bun.
    part(head, [
      ...headPieces(look),
      ...[-1, 1].flatMap((side): Piece[] => [
        { hex: '#5a4a3a', shape: placed(ringData(0.062, 0.007), side * eyeSpot.x, eyeSpot.y, eyeSpot.z + 0.006, [Math.PI / 2, 0, 0]) },
        { hex: '#5a4a3a', shape: loftData([[side * 0.16, 0.012, eyeSpot.z + 0.006, 0.007], [side * 0.252, 0.012, eyeSpot.z - 0.004, 0.007], [side * 0.256, 0.012, 0.02, 0.007]], { sides: 6 }) },
      ]),
      { hex: '#5a4a3a', shape: loftData([[-0.036, 0.012, eyeSpot.z + 0.006, 0.007], [0.036, 0.012, eyeSpot.z + 0.006, 0.007]], { sides: 6 }) },
      ...(look.style === 'bun' ? [{ hex: '#c98a55', shape: loftData([[-0.15, 0.33, -0.075, 0.011], [0.16, 0.37, -0.075, 0.015]], { sides: 6 }) }] : []),
    ])
    const arm = (side: 1 | -1) => {
      const node = new TransformNode('elder arm', scene)
      node.parent = root
      node.position.set(side * shoulder.x, shoulder.y, 0.02)
      part(node, armPieces(look, side, 0.14, 0.3))
      return node
    }
    const armL = arm(-1)
    const armR = arm(1)
    root.position.set(x, 0, z)
    root.rotation.y = yaw
    elders.push({ root, armL, armR, head, kind, yaw, phase, speed })
    return root
  }
  const lamp = (x: number, z: number, y = 3.4) => {
    put([items.spun('#f2e6cf', [[0, 0.3], [0.03, 0.3], [0.03, 0.14], [0.08, 0.12], [0.24, 0], [0.22, -0.01], [0, 0.05]], 0, 0, 0, 18)], x, y, z)
    shine([items.pebble(lit, 0, -0.01, 0, 0.2, 0.17, 0.2)], x, y, z)
  }

  // Tạp hoá: shelves of goods, crates and a shopkeeper behind the counter.
  {
    const room = interiorOf('grocery')
    for (let shelf = 0; shelf < 3; shelf++) {
      const y = 0.62 + shelf * 0.66
      for (const side of [0, 1]) {
        const z = room.z0 + 1.1 + side * 1.6
        put([items.bar(timber, [[-1.5, 0, 0, 0.21, 0.045], [1.5, 0, 0, 0.21, 0.045]], { sides: 10, square: 5, ends: 0.1 })], room.x0 + 1.8, y, z)
        if (!shelf) for (const post of [-1.42, 0, 1.42]) put([items.bar('#5d4029', [[0, 0, 0, 0.04], [0, 2.3, 0, 0.035]], { sides: 8, ends: 0.4 })], room.x0 + 1.8 + post, 0, z - 0.19)
        for (let item = 0; item < 8; item++) {
          put(items.goods(item * 3 + shelf, ['#d9efb0', '#f2a7c3', '#ffe08a', '#cfe2f3'][(item + shelf) % 4]), room.x0 + 0.5 + item * 0.38, y + 0.05, z, side ? 0 : Math.PI)
        }
      }
    }
    for (let crate = 0; crate < 4; crate++) {
      const [y, z] = [(crate % 2) * 0.42, room.z1 - 1.4 - Math.floor(crate / 2) * 0.7]
      put(street.crate(0.6, 0.4), room.x0 + 0.45, y, z)
      for (let k = 0; k < 9; k++) put([items.pebble(crate % 2 ? '#e8913f' : '#7fae4a', 0, 0, 0, 0.17, 0.16, 0.17, undefined, 8)], room.x0 + 0.27 + (k % 3) * 0.18, y + 0.36 + (k === 4 ? 0.06 : 0), z - 0.18 + Math.floor(k / 3) * 0.18)
    }
    person(-50.6, 19.9, '#a8c9a0', '#3c4148', Math.PI)
    put(build.counter(2.5, 1.12, 0.68, '#8a5a3b', timber), -50.6, 0, 20.8)
    // A till, a pad to write on and a jar of sweets.
    put(build.till('#3c4148', '#cfe2f3'), -51.0, 1.12, 20.8, Math.PI)
    put([build.layer('#f2e6cf', roundedRect(0.34, 0.24, 0.02, 2), 0, 0.02, 0, 0.03), items.bar('#b8503f', [[-0.1, 0.045, 0.05, 0.008], [0.08, 0.045, -0.02, 0.005]], { sides: 5 })], -50.35, 1.12, 20.78, 0.2)
    put([items.spun('#cfe2f3', [[0, 0], [0.09, 0], [0.11, 0.04], [0.11, 0.17], [0.075, 0.21], [0, 0.21]], 0, 0, 0, 16), items.spun('#b8503f', [[0, 0.2], [0.085, 0.2], [0.085, 0.24], [0.02, 0.27], [0, 0.28]], 0, 0, 0, 16)], -49.85, 1.12, 20.8)
    lamp(-48.8, 20.2)
    lamp(-50.6, 23.2)
    walker(-47.2, 18.2, 23.2, '#e8d27a', '#4b5f7d', 0.5, 1.2)
  }

  // Quán phở: tables, stools, a steaming pot and the cook.
  {
    for (const [x, z] of [[-43.6, 19.5], [-39.7, 19.5], [-43.6, 23.0]] as const) {
      put(build.tableTop(1.0, 0.8, 0.63, '#a9704a', 0.2), x, 0, z)
      put([items.spun('#8a5a3b', [[0, 0], [0.26, 0], [0.24, 0.05], [0.08, 0.1], [0.07, 0.5], [0.16, 0.6], [0, 0.62]])], x, 0, z)
      for (const side of [-1, 1]) {
        put(items.stool(0.17, 0.5), x + side * 0.72, 0, z)
        put(items.stool(0.17, 0.5), x, 0, z + side * 0.62)
        put(items.phoBowl(0.14), x + side * 0.26, 0.67, z, side)
        for (const gap of [0, 0.03]) put([items.bar('#5d4029', [[-0.12, 0.006, 0, 0.006], [0.12, 0.006, 0, 0.004]], { sides: 5 })], x + side * 0.26, 0.67, z + 0.2 + gap)
      }
      put(items.bottle(0.035, 0.2, '#b8503f'), x, 0.67, z - 0.24)
      put(items.cup(0.04), x + 0.07, 0.67, z - 0.2)
    }
    put(build.counter(2.72, 1.07, 0.6, '#6d675e', '#8a5a3b'), -43.5, 0, 20.8)
    put(items.pot(0.37, 0.5, '#9aa3a0', true), -42.6, 1.07, 20.8)
    put(items.pot(0.22, 0.26), -44.4, 1.07, 20.8)
    const steamMat = paint('pot steam', '#ffffff', 0.55)
    steamMat.alpha = 0.6
    const vapour = geometry.figure('pot steam', items.steam('#f4efe3', 0.75), steamMat)
    vapour.position.set(-42.6, 1.55, 20.8)
    extra.push(vapour)
    for (const i of [0, 1, 2]) put(items.bowl(0.12), -43.75, 1.07 + i * 0.045, 20.8)
    person(-43.5, 19.9, '#d9a27c', '#f2e6cf', Math.PI)
    lamp(-41.5, 20.4)
    lamp(-43.4, 22.6)
    walker(-39.9, 18.6, 22.6, '#cfe2f3', '#3c4148', 0.42, 2.4)
  }
  function phoPerson(x: number, z: number, shirt: string, pants: string, yaw = 0, skinTone = '#e8b98f', hairTone = '#3a2a22') {
    const root = new TransformNode('city resident', scene)
    const part = (hex: string, px: number, py: number, pz: number, w: number, h: number, d: number, name = 'resident part') => {
      const mesh = geometry.figure(name, [bodyPart(hex, cuts.block, [0, 0, 0], [w, h, d])], residents)
      mesh.position.set(px, py, pz)
      mesh.parent = root
      mesh.layerMask = phoViewLayer
      return mesh
    }
    part(pants, -0.14, 0.38, 0, 0.22, 0.76, 0.28, 'resident left leg')
    part(pants, 0.14, 0.38, 0, 0.22, 0.76, 0.28, 'resident right leg')
    part('#3c4148', -0.14, 0.07, 0.06, 0.24, 0.14, 0.36, 'resident left shoe')
    part('#3c4148', 0.14, 0.07, 0.06, 0.24, 0.14, 0.36, 'resident right shoe')
    part(shirt, 0, 1.02, 0, 0.56, 0.56, 0.32)
    part(skinTone, -0.35, 0.96, 0, 0.16, 0.5, 0.18)
    part(skinTone, 0.35, 0.96, 0, 0.16, 0.5, 0.18, 'resident right arm')
    part(skinTone, 0, 1.48, 0, 0.4, 0.4, 0.36)
    part(hairTone, 0, 1.68, -0.02, 0.42, 0.12, 0.38)
    root.position.set(x, 0, z)
    root.rotation.y = yaw
    extra.push(...root.getChildMeshes() as Mesh[])
    return root
  }
  // Reuse the shop's voxel pots, counter and bowls for both sides of service.
  const phoIvory = residentMat('#fff0d4')
  const phoSteel = residentMat('#a5babb')
  const phoDarkSteel = residentMat('#657778')
  const phoSoup = residentMat('#bb8150')
  const phoNoodle = residentMat('#f7dca0')
  const phoBeef = residentMat('#c47767')
  const phoScallion = residentMat('#789e44')
  const steamMat = paint('pho steam', '#ecf8eb', 0.35)
  const bubbleMat = paint('pho boiling water', '#b6dddc', 0.2)
  const coinMat = paint('pho service Xu', '#ffc455', 0.58)
  const serveMat = paint('pho service reaction', '#a6d285', 0.42)
  const retryMat = paint('pho disappointed reaction', '#e69c64', 0.42)
  const guideMat = paint('pho station floor cue', '#ffcc6e', 0.62)
  function phoPart(name: string, x: number, y: number, z: number, w: number, h: number, d: number, material: typeof phoIvory, parent?: TransformNode) {
    const shape = slabData(roundedRect(w, d, Math.min(w, d) * 0.24, 5), h)
    const mesh = geometry.shaped(name, x, y, z, shape, material)
    if (parent) mesh.parent = parent
    mesh.isPickable = false
    mesh.layerMask = phoViewLayer
    return mesh
  }
  function phoLamp(x: number, z: number) {
    phoPanel('#f2e6cf', x, 3.5, z, 0.42, 0.14, 0.42)
    phoPart('pho ceiling light', x, 3.4, z, 0.28, 0.12, 0.28, coinMat)
  }
  function phoBowl() {
    const root = new TransformNode('pho dinnerware', scene)
    phoPart('pho bowl base', 0, 0.045, 0, 0.25, 0.09, 0.25, phoIvory, root)
    phoPart('pho bowl rim', 0, 0.11, 0, 0.38, 0.07, 0.38, phoIvory, root)
    const soup = phoPart('pho bowl broth', 0, 0.15, 0, 0.31, 0.025, 0.31, phoSoup, root)
    phoPart('pho noodles', 0, 0.165, 0, 0.21, 0.035, 0.20, phoNoodle, root)
    const beef = phoPart('pho sliced beef', 0.068, 0.194, -0.016, 0.13, 0.021, 0.11, phoBeef, root)
    const scallions = phoPart('pho scallions', -0.062, 0.196, 0.044, 0.1, 0.022, 0.045, phoScallion, root)
    root.setEnabled(false)
    return { root, soup, beef, scallions }
  }
  const carry = phoBowl()
  carry.root.scaling.setAll(1.33)
  const phoCarry = carry.root
  const phoResidents = phoTables.map(({ x, z }, i) => {
    phoFixture('pho table top', build.tableTop(1, 0.86, 0.74, '#bbcac5', 0.13), x, 0, z)
    for (const dx of [-0.38, 0.38]) {
      for (const dz of [-0.31, 0.31]) phoPanel('#677b7c', x + dx, 0.34, z + dz, 0.085, 0.68, 0.085)
    }
    for (const [dx, dz] of [[-0.75, 0], [0, 0.65]]) {
      phoPanel('#c84639', x + dx, 0.46, z + dz, 0.42, 0.08, 0.43)
      for (const leg of [-0.14, 0.14]) {
        phoPanel('#a6332e', x + dx + leg, 0.22, z + dz, 0.075, 0.44, 0.29)
      }
    }
    phoPanel('#efe3cb', x + 0.15, 0.785, z - 0.19, 0.51, 0.035, 0.28)
    phoPanel('#ab4936', x + 0.28, 0.91, z - 0.19, 0.115, 0.23, 0.12)
    phoPanel('#744536', x + 0.42, 0.9, z - 0.19, 0.105, 0.21, 0.12)
    phoPanel('#e9c682', x - 0.02, 0.86, z - 0.20, 0.14, 0.14, 0.12)
    const number = gymSign(scene, geometry, String(i + 1), '#ffe1b3', x + 0.15, 1.00, z + 0.25, 0.36, 0.30, 0.43)
    number.layerMask = phoViewLayer
    signs.push(number)
    const meal = phoBowl()
    meal.root.position.set(x - 0.24, 0.77, z)
    const reaction = phoPart('customer reaction', x, 2.0, z, 0.18, 0.18, 0.08, serveMat)
    const guide = phoPart('table service spot', x - 1.22, 0.09, z, 0.78, 0.015, 0.78, guideMat)
    guide.visibility = 0.65
    return { meal, reaction, guide }
  })
  const steam = phoKitchen.filter(({ id }) => id !== 'assembly').map(({ x, z }) => ({
    x, z, wisps: Array.from({ length: 5 }, () => phoPart('kitchen steam', x, 1.61, z, 0.13, 0.13, 0.13, steamMat)),
  }))
  const cookingPot = phoKitchen[0]
  const phoBubbles = Array.from({ length: 4 }, () => phoPart('boiling water bubble', cookingPot.x, 1.49,
    cookingPot.z, 0.085, 0.085, 0.085, bubbleMat))
  const strainer = new TransformNode('voxel noodle strainer', scene)
  phoPart('strainer basket', 0, 0, 0, 0.37, 0.11, 0.34, phoDarkSteel, strainer)
  phoPart('strainer mesh', 0, 0.058, 0, 0.29, 0.025, 0.26, phoSteel, strainer)
  phoPart('noodle strainer handle', 0.30, 0.10, 0, 0.45, 0.055, 0.07, phoIvory, strainer)
  const guides = phoKitchen.map(({ id, x, z }) => {
    const guide = phoPart('kitchen station spot', x + 1.07, 0.09, z, 0.75, 0.015, 0.75, guideMat)
    guide.visibility = 0.65
    phoFixture('pho kitchen counter', build.counter(1.34, 1.05, 0.88, '#6c807e', '#b4c3c1'), x, 0, z).rotation.y = Math.PI / 2
    if (id === 'assembly') {
      for (const [offset, tint] of [[-0.46, '#cf846b'], [-0.15, '#9f5d49'], [0.15, '#7f9453'], [0.46, '#f4dfae']] as const) {
        phoPanel('#e8e2d2', x, 1.12, z + offset, 0.68, 0.10, 0.28)
        for (const dx of [-0.18, 0, 0.18]) phoPanel(tint, x + dx, 1.18, z + offset, 0.15, 0.06, 0.21)
      }
    } else {
      phoFixture('pho cooking pot', items.pot(0.38, 0.49, '#a5babb', true), x, 1.06, z)
      phoPanel(id === 'broth' ? '#b47943' : '#739f9c', x, 1.558, z, 0.59, 0.016, 0.61)
      for (const side of [-1, 1]) phoPanel('#657778', x, 1.36, z + side * 0.4, 0.31, 0.09, 0.18)
      if (id === 'broth') phoPanel('#e2e1c7', x - 0.14, 1.64, z + 0.13, 0.07, 0.07, 0.61).rotation.y = 0.6
    }
    phoLamp(x + 0.8, z)
    return guide
  })
  function residentPose(root: TransformNode) {
    const parts = root.getChildMeshes()
    return { root, legs: parts.filter((mesh) => mesh.name.endsWith(' leg')),
      shoes: parts.filter((mesh) => mesh.name.endsWith(' shoe')),
      arm: parts.find((mesh) => mesh.name === 'resident right arm')! }
  }

  const hues = ['#9ec5ca', '#d8a777', '#a5b88c', '#d199a3', '#a7a4d2', '#bba682', '#7eaaa2', '#e0ae67']
  const phoGuests = hues.map((shirt) => residentPose(phoPerson(phoCashier.x, phoCashier.z, shirt, '#3c4148')))
  const coins = Array.from({ length: 3 }, () => phoPart('floating service Xu', phoCashier.x, 2, phoCashier.z, 0.18, 0.23, 0.06, coinMat))
  const phoHost = phoPerson(-39.49, 24.28, '#d9a27c', '#f2e6cf', Math.PI * -0.75)
  const hostApron = paint('Cô Mike apron', '#7f3934')
  phoPart('Cô Mike apron', 0, 0.83, 0.179, 0.46, 0.62, 0.04, hostApron, phoHost)
  const { x: cashierX, z: cashierZ } = phoCashierCounter
  phoPanel('#844c3c', cashierX, 0.52, cashierZ, 0.64, 1.04, 0.79)
  phoPanel('#e5bed0', cashierX, 1.08, cashierZ, 0.73, 0.11, 0.88)
  phoPanel('#535555', cashierX + 0.07, 1.23, cashierZ - 0.17, 0.37, 0.24, 0.31)
  phoPanel('#a5b88c', cashierX - 0.056, 1.29, cashierZ - 0.17, 0.17, 0.095, 0.22)
  phoPanel('#ffe2ad', cashierX - 0.11, 1.16, cashierZ + 0.21, 0.22, 0.055, 0.18)
  for (const slot of phoQueueSlots) phoPanel('#b88765', slot.x, 0.092, slot.z, 0.45, 0.016, 0.41)
  phoLamp(-41.5, 22.6)
  phoPanel('#7d4539', -43.48, 0.32, 14.05, 0.53, 0.64, 0.79)
  phoPanel('#e9dec7', -43.48, 0.67, 14.05, 0.56, 0.08, 0.82)

  const { x: binX, z: binZ, halfWidth: binW, halfDepth: binD, height: binH } = phoTrash
  phoPart('pho trash bin', binX, 0.39, binZ, binW * 1.8, 0.72, binD * 1.8, phoDarkSteel)
  phoPart('pho trash lid', binX, binH - 0.045, binZ, binW * 2, 0.09, binD * 2, phoSteel)
  phoPart('pho trash opening', binX, binH, binZ, 0.36, 0.012, 0.24, residentMat('#29353b'))
  phoPart('pho trash marking', binX, 0.44, binZ + binD * 0.92, 0.17, 0.12, 0.014, retryMat)
  const binGuide = phoPart('pho discard spot', binX + phoTableApproach, 0.09, binZ, 0.74, 0.015, 0.74, retryMat)
  binGuide.visibility = 0.55

  const phoFurnitureMesh = Mesh.MergeMeshes(phoFurniture, true)
  if (phoFurnitureMesh) {
    phoFurnitureMesh.name = 'pho floor and furniture'
    phoFurnitureMesh.layerMask = phoViewLayer
    phoFurnitureMesh.isPickable = false
    phoFurnitureMesh.freezeWorldMatrix()
    extra.push(phoFurnitureMesh)
  }

  const hostPose = residentPose(phoHost)

  function showPhoShift(shift: PhoShift | null, reduced = false, near: PhoTarget | null = null) {
    const bowl = shift?.bowl
    const assembled = bowl?.stage === 'assembled' || bowl?.stage === 'ready'
    phoCarry.setEnabled(bowl?.stage === 'noodles' || assembled)
    carry.soup.setEnabled(bowl?.stage === 'ready')
    carry.beef.setEnabled(assembled)
    carry.scallions.setEnabled(assembled && bowl.toppings.onions)
    const next = shift ? nextPhoTarget(shift) : null
    for (let i = 0; i < guides.length; i++) {
      const target = phoKitchen[i].id
      guides[i].setEnabled(target === (near ?? next))
      guides[i].visibility = target === near ? 0.92 : 0.45
    }
    binGuide.setEnabled(shift !== null && phoCanDiscard(shift))
    stepPhoKitchen(steam, phoBubbles, strainer, shift, reduced)
    for (let i = 0; i < phoGuests.length; i++) {
      const guest = shift?.customers.find((guest) => guest?.slot === i)
        ?? shift?.queue.find((guest) => guest.slot === i)
        ?? (shift?.departing?.slot === i ? shift.departing : null)
      const actor = phoGuests[i]
      actor.root.setEnabled(!!guest && !shift?.tutorial)
      if (guest && shift && !shift.tutorial) posePhoCustomer(actor, guest, shift.elapsed, reduced)
    }
    for (let i = 0; i < phoResidents.length; i++) {
      const resident = phoResidents[i]
      const data = shift?.customers[i] ?? null
      resident.guide.setEnabled((near ?? next) === i || (near === null && next === null && bowl?.stage === 'ready' && data?.phase === 'waiting'))
      resident.guide.visibility = near === i ? 0.92 : 0.45
      resident.meal.root.setEnabled(data?.phase === 'eating')
      stepPhoServiceEffect(resident.reaction, phoTables[i], shift, i, reduced)
      const rejected = shift?.lastRejection?.table === i
      resident.reaction.material = rejected || (shift?.lastServe && shift.lastServe.score < 72) ? retryMat : serveMat
    }
    stepPhoCheckoutEffect(coins, shift, reduced)
    const practiceGuest = shift?.tutorial ? shift.customers[0] : null
    if (practiceGuest && shift) posePhoCustomer(hostPose, practiceGuest, shift.elapsed, reduced)
    else resetPhoHost(hostPose)
  }
  showPhoShift(null)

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
      put: (pieces: readonly Piece[], x: number, y: number, z: number, yaw?: number) => put(pieces, x + dx, y, z + dz, yaw),
      lamp: (x: number, z: number, y?: number) => lamp(x + dx, z + dz, y),
      person: (x: number, z: number, ...look: Rest<typeof person>) => person(x + dx, z + dz, ...look),
      elder: (x: number, z: number, ...look: Rest<typeof elder>) => elder(x + dx, z + dz, ...look),
      walker: (x: number, z0: number, z1: number, ...look: Rest3<typeof walker>) => walker(x + dx, z0 + dz, z1 + dz, ...look),
    }
    // Reception desk by the door: clipboard, phone and a reading poster.
    room.put(build.counter(4, 1.1, 0.62, '#8a5a3b', timber), -69.7, 0, 28.9, Math.PI / 2)
    room.put([build.layer('#c98a55', roundedRect(0.3, 0.42, 0.04), 0, 0.02, 0, 0.03), build.layer('#f2e6cf', roundedRect(0.25, 0.35, 0.02, 2), 0, 0.04, 0.02, 0.015), items.bar('#8d9aa8', [[-0.05, 0.055, -0.17, 0.018], [0.05, 0.055, -0.17, 0.018]], { sides: 7 })], -69.62, 1.1, 28.7, 1.3)
    // The desk telephone: a sloped body, a dial and a handset across the top.
    room.put([items.bar('#cfe2f3', [[0, 0, 0, 0.13, 0.12], [0, 0.07, -0.02, 0.1, 0.08], [0, 0.11, -0.04, 0.08, 0.05]], { sides: 14, square: 3, ends: 0.1 }), items.bar('#cfe2f3', [[-0.16, 0.13, -0.04, 0.045], [-0.1, 0.17, -0.04, 0.025], [0.1, 0.17, -0.04, 0.025], [0.16, 0.13, -0.04, 0.045]], { sides: 9, smooth: 3 }), items.pebble('#3c4148', 0, 0.075, 0.075, 0.12, 0.1, 0.05, [-0.6, 0, 0], 12)], -69.62, 1.1, 27.6, Math.PI / 2)
    room.put(build.noticeBoard(1.6, 1.2, '#c98a55', '#f2e6cf', ['#d9efb0', '#ffe3a8', '#cfe2f3'], 0.36, 0.5), -63.38, 1.6, 25.4, -Math.PI / 2)
    room.lamp(-68.2, 26.4, 3.1)
    room.lamp(-68.2, 30.8, 3.1)
    room.lamp(-75.6, 28.6, 3.1)

    // Dining hall (south-west): one long table, two benches, bowls, chopsticks
    // and a steaming pot of soup.
    room.put(build.tableTop(4.6, 1.3, 1.02, timber, 0.3), -76.6, 0, 23.2)
    for (const side of [-1, 1]) for (const across of [-0.42, 0.42]) room.put([build.turnedLeg('#5d4029', 0.96)], -76.6 + side * 1.95, 0, 23.2 + across)
    for (const z of [22.68, 23.72]) room.put(build.plankBench(4.4, 0.48, 0.36, '#8a5a3b', '#5d4029'), -76.6, 0, z)
    for (const [x, z, hex] of [[-78.0, 23.15, '#f4efe3'], [-77.3, 23.3, '#f2e6cf'], [-76.5, 23.1, '#f4efe3'],
      [-75.7, 23.3, '#f2e6cf'], [-75.0, 23.15, '#f4efe3']] as const) {
      room.put([...items.phoBowl(0.14), ...items.move([items.bar('#3c4148', [[0, 0.01, -0.13, 0.006], [0, 0.01, 0.13, 0.004]], { sides: 5 })], 0.22, 0, 0)], x, 1.06, z, hex === '#f4efe3' ? 0.4 : 2)
    }
    room.put(items.platter(0.3), -76.4, 1.06, 22.92, Math.PI / 2)
    room.put(items.pot(0.25, 0.32), -78.45, 1.06, 23.2)
    room.put(items.cup(0.05), -77.65, 1.06, 23.45)
    room.put(items.cup(0.05), -75.35, 1.06, 22.95)

    // Tai chi mat (north-west): painted mat, a chalkboard of poses, little
    // dumbbells and a boombox on a stool playing the tai-chi tape.
    room.put([build.layer('#7fb8a8', roundedRect(5.2, 3.6, 0.5, 5), 0, 0.025, 0, 0.03), build.layer('#e2d4b8', roundedRect(4.8, 3.2, 0.4, 5), 0, 0.032, 0, 0.02), build.layer('#7fb8a8', build.coin(0.95, 36), 0, 0.044, 0, 0.012), build.layer('#e2d4b8', build.coin(0.8, 36), 0, 0.052, 0, 0.012)], -77.5, 0, 30.3)
    // The board of poses on its easel.
    room.put([...items.move(build.noticeBoard(0.66, 0.52, '#c98a55', '#3c4148', ['#f2e6cf'], 0.4, 0.3), 0, 1.24, 0), ...[-1, 1].map((s) => items.bar('#c98a55', [[s * 0.1, 1.45, -0.05, 0.022], [s * 0.3, 0, 0.12, 0.024]], { sides: 7 })), items.bar('#c98a55', [[0, 1.4, -0.06, 0.02], [0, 0, -0.35, 0.022]], { sides: 7 })], -80.4, 0, 28.6)
    for (const z of [29.4, 31.2]) room.put(items.dumbbell(), -74.9, 0, z, z)
    room.put(items.stool(0.24, 0.45), -80.6, 0, 31.8)
    room.put(street.stereo('#2f3a44', '#d3f65a'), -80.6, 0.45, 31.8)

    // Tea and gossip corner (north-east): low table, four stools, a teapot, tiny
    // cups and a little radio.
    room.put(build.tableTop(1.7, 1.2, 0.63, '#a9704a', 0.55), -66.3, 0, 31.6)
    room.put([items.spun('#8a5a3b', [[0, 0], [0.3, 0], [0.28, 0.05], [0.09, 0.1], [0.08, 0.46], [0.2, 0.58], [0, 0.6]])], -66.3, 0, 31.6)
    for (const [x, z] of [[-66.3, 30.72], [-66.3, 32.48], [-67.32, 31.6], [-65.28, 31.6]] as const) {
      room.put(items.stool(0.18, 0.5), x, 0, z)
    }
    room.put(items.teapot(0.13), -66.9, 0.67, 31.6, 0.5)
    for (const [x, z] of [[-66.1, 31.4], [-66.1, 31.84], [-65.72, 31.58]] as const) room.put(items.cup(0.055), x, 0.67, z)
    room.put(move(street.stereo('#6d675e', '#2f3a44'), 0, 0, 0, 0, 0.66), -66.3, 0.5, 32.5)

    // Bà Sáu's bench in the south-east corner: where the bánh mì arrives.
    room.put(street.parkBench(2.2), -66.4, 0, 24.2)

    // Potted plants and the bookshelf along the walls.
    for (const [x, z] of [[-70.4, 22.0], [-64.0, 32.2], [-68.8, 32.6]] as const) {
      room.put(items.pottedPlant(0.27, 0.46), x, 0, z, x)
    }
    room.put(build.bookcase(4, 2.2, 0.4, '#8a5a3b', '#a9704a', ['#d9efb0', '#f2a7c3', '#ffe08a', '#cfe2f3']), -81.55, 0, 28.0, Math.PI / 2)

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
    const frame = geometry.figure('zimmer frame', street.walkingFrame(), residents)
    frame.parent = zimmer
    extra.push(frame)
    room.walker(-68.0, 22.6, 31.8, '#cbe86b', '#3c4148', 0.34, 0.9)
    room.walker(-64.3, 23.0, 31.4, '#cfe2f3', '#5a4a63', 0.28, 2.7)
    room.walker(-70.6, 23.2, 28.2, '#f2c6a0', '#3c4148', 0.32, 1.4)
  }

  // Chị bán chè pushes her cart along the street; Bin runs about on the kite field.
  {
    const che = kept.che = pathWalker(-38, 29, -52, 29, '#e8a7b8', '#5d4029', 0.35, 0.8)
    const cart = geometry.figure('che cart', street.cheCart(), residents)
    cart.parent = che
    extra.push(cart)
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
  let uwNeonFloor: Mesh | undefined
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
    const kiteGap = neonTrack ? computeKiteSegment() : null
    const cuts = trackCuts(length)
    let index = 0
    for (let s = 0; index < cuts.length - 1; index++) {
      const step = cuts[index + 1] - s
      // Leave a real open-air gap under the Diều Én flight arc in Neon Circuit (legacy walkway stays exact).
      if (kiteGap && isInKiteFlightGap(s + step * 0.5, kiteGap)) {
        s += step
        continue
      }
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
        const mesh = squareBlock(meshBlock(hex, 0, 0, 0, w, h, d, hex === '#d3f65a' ? raceTrim : undefined, 'plain'), w, h, d)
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
        // A hair longer than its slab, so no dark line shows between two of them.
        part('#526070', 0, 0.095, streetHalfWidth * 2 - 0.4, 0.012, step + 0.04)
        for (const side of [-(streetHalfWidth - 0.18), streetHalfWidth - 0.18]) part('#fff4da', side, 0.1, 0.14, 0.012, step + 0.04)
      }
      const dash = Math.min(step, 1.45 - s % 4)
      if (!neonTrack && dash > 0) part('#ffd478', 0, 0.11, 0.11, 0.012, dash, (dash - step) / 2)
      // Kerbs only where the street bends sharply: alternating lime and cream
      // blocks at both edges, so a corner reads before the chair reaches it
      // instead of every slab carrying the detail.
      const bend = Math.abs(turnDelta(a.yaw, b.yaw))
      if (!neonTrack && bend / step > 0.08 && !rollAt(s) && !rollAt(s + step)) {
        const kerbCount = Math.max(1, Math.round(step / 0.5))
        const kerbStep = step / kerbCount
        for (let k = 0; k < kerbCount; k++) {
          const along = -step / 2 + (k + 0.5) * kerbStep
          const hex = Math.floor((s + (k + 0.5) * kerbStep) * 2) % 2 === 0 ? '#d3f65a' : '#f4efe3'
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
        geometry.shaped(`gp ${name} post`, x, at.y, z, turnedData([[0, 0], [0.24, 0], [0.24, 0.12], [0.2, 0.2], [0.1, 0.26], [0.085, 0.84], [0.13, 0.9], [0, 0.92]], 18), dark)
        lit.push(geometry.shaped(`gp ${name} band`, x, at.y, z, turnedData([[0.09, 0.47], [0.118, 0.49], [0.118, 0.61], [0.09, 0.63]], 18), glow))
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
    // crossbeam well above the chase camera, cloth flags and a chequered board.
    // It all joins `fillers` (no extra draw calls).
    {
      const at = pointAt(0)
      const gantryHalf = streetHalfWidth + 0.85
      const gantry = (pieces: Piece[]) => put(pieces, at.x, at.y, at.z, at.yaw)
      const beam = (hex: string, y: number, r: number, deep: number) => items.bar(hex, [[-gantryHalf - 0.16, y, 0, deep, r], [gantryHalf + 0.16, y, 0, deep, r]], { sides: 16, square: 4, ends: 0.4 })
      gantry([
        ...[-gantryHalf, gantryHalf].flatMap((side) => [items.spun('#26343a', [[0, 0], [0.24, 0], [0.24, 0.08], [0.17, 0.14], [0.12, 0.3], [0.105, 4.6], [0.15, 4.78], [0, 4.8]], side, 0, 0, 18),
          items.spun('#26343a', [[0, 5], [0.05, 5], [0.036, 6.2], [0.07, 6.24], [0.05, 6.32], [0, 6.35]], side, 0, 0, 12)]),
        beam('#26343a', 4.9, 0.12, 0.13),
      ])
      raceTrim.push(geometry.item('race gantry trim', move([
        ...[-gantryHalf, gantryHalf].flatMap((side) => [0.36, 2.45].map((y) => items.spun('#ff6f8f', [[0.1, y - 0.09], [0.145, y - 0.07], [0.155, y], [0.145, y + 0.07], [0.1, y + 0.09]], side, 0, 0, 18))),
        beam('#ff6f8f', 5.06, 0.035, 0.14),
      ], 0, 0, 0, at.yaw), at.x, at.y, at.z, residents))
      // Two cloth flags fly outward, so the view through the gate stays clear.
      const cells: Piece[] = []
      for (const side of [-1, 1]) for (let row = 0; row < 3; row++) for (let col = 0; col < 5; col++) {
        cells.push({ hex: (row + col) % 2 ? '#13252a' : '#fff4da', shape: sheetData((u, v) => {
          const out = (col + u) / 5, down = (row + v) / 3
          return [side * (gantryHalf + 0.04 + out * 1.3), 6.2 - down * 0.78 - out * out * 0.12, Math.sin(out * 6.5 + down * 0.7) * 0.11 * out]
        }, 4, 2, 0.02) })
      }
      // The chequered board hangs from the beam on two hooks, 6 x 2 cells, kept well above the
      // chase camera (which rides ~3.4 m over the deck) so driving under it never fills the view.
      cells.push(build.panel('#13252a', roundedRect(2.34, 0.88, 0.12, 5), 0, 4.4, -0.035, 0.05), build.panel('#13252a', roundedRect(2.34, 0.88, 0.12, 5), 0, 4.4, 0.035, 0.05, [0, Math.PI, 0]))
      for (const face of [0, Math.PI]) for (let row = 0; row < 2; row++) for (let col = 0; col < 6; col++) {
        if ((row + col) % 2) cells.push(build.panel('#f4efe3', roundedRect(0.35, 0.35, 0.03, 2), (col - 2.5) * 0.36, 4.58 - row * 0.36, face ? -0.065 : 0.065, 0.03, [0, face, 0]))
      }
      gantry(cells)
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
      coinMat.emissiveColor = Color3.FromHexString('#FFE49A').scale(0.83)
      coinMat.disableLighting = true
      coinMat.specularColor = Color3.Black()
      const ring = CreateTorus('xu ring', { diameter: 0.88, thickness: 0.074, tessellation: 24 }, scene)
      ring.rotation.set(-0.32, 0, 0.24)
      const core = CreateSphere('xu core', { diameter: 0.45, segments: 10 }, scene)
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
      const disc = CreateCylinder('xu face', { diameter: 0.42, height: 0.075, tessellation: 32 }, scene)
      const rim = CreateTorus('xu rim', { diameter: 0.39, thickness: 0.048, tessellation: 32 }, scene)
      const stamp = CreateTorus('xu stamp', { diameter: 0.2, thickness: 0.038, tessellation: 32 }, scene)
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
    const kiteSeg = computeKiteSegment()
    for (let i = 0; i < coinCount; i++) {
      const s = (length * i) / coinCount
      const p = pointAt(s)
      const inGap = neonTrack && isInKiteFlightGap(s, kiteSeg)
      const orientation = deckQuat(p.yaw, pitchAt(s), inGap ? 0 : rollAt(s))
      const airLift = inGap ? kiteFlightLift(s, kiteSeg) + 0.15 : 0
      const lift = new Vector3(0, coinHeight, 0).applyRotationQuaternion(orientation)
      const coin = i === 0 ? template : template.clone('gp coin')
      coin.position.set(p.x + lift.x, p.y + lift.y + airLift, p.z + lift.z)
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
    // The beach runs from the seabed's toe up to the quay (y = 0 at the land edge), the corridor
    // the climb-out deck follows. Soft ripples across it make the slope read at speed.
    put([{ hex: '#c9b183', shape: sheetData((u, v) => { const x = BEACH_RAMP.x0 + u * (BEACH_RAMP.x1 - BEACH_RAMP.x0); return [x, beachRampY(x) - 0.15 + Math.sin(x * 3.1 + Math.sin(v * 9) * 0.8) * 0.02, BEACH_RAMP.z1 - v * (BEACH_RAMP.z1 - BEACH_RAMP.z0)] }, Math.round((BEACH_RAMP.x1 - BEACH_RAMP.x0) * 3), 10, 0.3) },
      ...Array.from({ length: Math.floor((BEACH_RAMP.x1 - BEACH_RAMP.x0) / 2) }, (_, i) => ({ hex: '#bfa677', shape: sheetData((u, v) => { const x = BEACH_RAMP.x0 + 0.6 + i * 2 + u * 0.7 * Math.sin(Math.PI * (0.08 + v * 0.84)) + Math.sin(v * 9 + i) * 0.18; return [x, beachRampY(x) + 0.012, BEACH_RAMP.z1 - 0.4 - v * (BEACH_RAMP.z1 - BEACH_RAMP.z0 - 0.8)] }, 3, 14, 0.02) }))], 0, 0, 0)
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
      put(items.boulder(0.5 + scatterRnd(i, 3) * 0.7, 0.35 + scatterRnd(i, 4) * 0.4, 0.5 + scatterRnd(i, 5) * 0.7, i % 3 ? '#8a8378' : '#6f6a61', i), x, sandTop, z, scatterRnd(i, 6) * Math.PI)
    }
    for (let i = 0; i < 14; i++) {
      const x = SEABED_RECT.x0 + 3 + scatterRnd(i + 40, 1) * (bedW - 6)
      const z = SEABED_RECT.z0 + 3 + scatterRnd(i + 40, 2) * (bedD - 6)
      if (!clearOfTrack(x, z, streetHalfWidth + 1.6)) continue
      put(items.shell(0.15, i % 2 ? '#f4efe3' : '#f2c4ce'), x, sandTop, z, scatterRnd(i + 40, 3) * Math.PI)
    }
    for (let i = 0; i < 6; i++) {
      const x = SEABED_RECT.x0 + 6 + scatterRnd(i + 80, 1) * (bedW - 12)
      const z = SEABED_RECT.z0 + 5 + scatterRnd(i + 80, 2) * (bedD - 10)
      if (!clearOfTrack(x, z, streetHalfWidth + 1.8)) continue
      put(items.starfish(0.42), x, sandTop, z, scatterRnd(i + 80, 3) * 6)
    }
    // Animated plant/anemone builders: pivot nodes at the sand so the
    // sway/pulse rotations bend from the base instead of spinning.
    const plantMats = new Map<string, StandardMaterial>()
    const plantMat = (hex: string) => {
      let m = plantMats.get(hex)
      if (!m) { m = paint(`uw ${hex}`, hex); plantMats.set(hex, m) }
      return m
    }
    // One mesh for each creature or moving part of one.
    const seaMat = plantMat('#ffffff')
    const sea = (pieces: readonly Piece[], parent: TransformNode, name: string) => {
      const mesh = geometry.figure(name, pieces, seaMat)
      mesh.parent = parent
      return mesh
    }
    const makePlant = (x: number, z: number, height: number, hex: string, phase: number) => {
      const node = new TransformNode('uw plant', scene)
      node.position.set(x, sandTop, z)
      sea(items.kelp(height, hex, phase % 6), node, 'uw plant part')
      uwPlants.push({ node, phase, amp: 0.05 + scatterRnd(Math.round(x), 8) * 0.05 })
    }
    const makeAnemone = (x: number, z: number, hex: string, phase: number) => {
      const node = new TransformNode('uw anemone', scene)
      node.position.set(x, sandTop, z)
      sea(items.anemone(hex), node, 'uw anemone')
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
      // Branching coral, brain coral and tube sponges take turns on the sand.
      const tint = coralTints[Math.floor(s / 6) % coralTints.length]
      const kind = Math.floor(s / 6) % 3, paler = coralTints[(Math.floor(s / 6) + 2) % coralTints.length]
      put(kind === 0 ? items.branchCoral(tint, s) : kind === 1 ? items.domeCoral(0.5, tint) : items.tubeSponge(1.05, tint), cx, floorY, cz, s, 1.2)
      put(kind === 1 ? items.branchCoral(paler, s + 2) : items.domeCoral(0.3, paler), cx + 0.62, floorY, cz - 0.3, s * 2, 0.8)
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
      node.setEnabled(false)
      sea(move(items.fishBody(hex), 0, 0, 0, 0, 1.15), node, 'uw fish body')
      const tail = sea(move(items.fishTail(shade(hex, 0.8)), 0, 0, 0, 0, 1.15), node, 'uw fish tail')
      tail.position.z = -0.4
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
      sea(items.rayBody(), node, 'uw ray body')
      const wingL = sea(items.mirrored(items.rayWing()), node, 'uw ray wing')
      wingL.position.x = -0.4
      const wingR = sea(items.rayWing(), node, 'uw ray wing')
      wingR.position.x = 0.4
      uwRay = { node, wingL, wingR }
    }
    // A slow turtle circling south of the exit run.
    {
      const node = new TransformNode('uw turtle', scene)
      sea(items.turtle(), node, 'uw turtle')
      uwTurtle = node
    }
    // Pulsing jellyfish drifting off the ribbon.
    for (const [jx, jy, jz, phase] of [[12, -3.6, 58, 0], [-26, -3.8, 60, 2.1], [-30, -3.8, 47, 4.2]] as const) {
      const node = new TransformNode('uw jellyfish', scene)
      sea(items.jellyfish(), node, 'uw jellyfish')
      node.position.set(jx, jy, jz)
      uwJellies.push({ node, cx: jx, cy: jy, cz: jz, r: 1.5, phase })
    }
    // Crabs on the sand: they sidestep away from the chair (update loop).
    for (const [hx, hz] of [[-28, 52], [20, 58], [-30, 45], [26, 68]] as const) {
      const node = new TransformNode('uw crab', scene)
      sea(items.crab(), node, 'uw crab')
      node.position.set(hx, sandTop + 0.02, hz)
      uwCrabs.push({ node, hx, hz, x: hx, z: hz })
    }
    // Landmark: a half-buried voxel anchor south of the north leg.
    {
      const anchor = new TransformNode('uw anchor', scene)
      anchor.position.set(8, sandTop + 0.05, 56)
      anchor.rotation.set(0, 0.7, 0.1)
      sea(items.anchor(), anchor, 'uw anchor')
      for (let i = 0; i < 7; i++) {
        // Chain links lie flat and stand up by turns.
        put([{ hex: '#565c64', shape: placed(ringData(0.15, 0.04, 14), 0, 0, 0, [i % 2 ? Math.PI / 2 : 0, 0, 0]) }], 8.6 + i * 0.27, sandTop + (i % 2 ? 0.14 : 0.05), 56.5 - i * 0.1, 0.35)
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
        if (!skip) put([build.layer(ox % 2 ? stoneDark : stone, flagstone(3.0, 2.9, ox * 1.7 + oz, 26), 0, 0.2, 0, 0.42)], ruinX + ox * 1.6, sandTop, ruinZ + oz * 1.6)
      }
      for (const [ox, oz, skip] of [[-2, -1, false], [0, -1, false], [2, -1, true], [-2, 1, false], [0, 1, false], [2, 1, false]] as const) {
        if (!skip) put([build.layer(stone, flagstone(2.3, 2.2, ox + oz * 2.3, 24), 0, 0.55, 0, 0.32)], ruinX + ox * 1.6, sandTop, ruinZ + oz * 1.6)
      }
      const column = (cx: number, cz: number, blocksHigh: number) => {
        for (let b = 0; b < blocksHigh; b++) {
          put(items.columnDrum(0.46, 0.85, b % 2 ? stoneDark : stone), cx, sandTop + 0.275 + b * 0.85, cz)
        }
        put([build.columnFoot(stoneDark, 0.72, 0.42)], cx, sandTop + 0.25, cz)
      }
      column(ruinX - 3, ruinZ - 2, 4)
      column(ruinX + 3.5, ruinZ - 1.5, 4)
      column(ruinX + 1, ruinZ + 3.5, 2)
      column(ruinX - 4.5, ruinZ + 3, 1)
      // Lintel stones stepping between the two tall columns.
      for (let i = 0; i <= 6; i++) {
        const t = i / 6
        put([items.bar(i % 2 ? stoneDark : stone, [[-0.5, 0, 0, 0.44, 0.25], [0, 0.03, 0, 0.47, 0.28], [0.5, 0, 0, 0.44, 0.25]], { sides: 12, square: 3.5, ends: 0.25 })], ruinX - 3 + t * 6.5, sandTop + 3.92, ruinZ - 2 + t * 0.5, -0.08)
      }
      // Fallen column drums on the sand beside the platform.
      for (let i = 0; i < 3; i++) {
        put(items.columnDrum(0.43, 0.85, stoneDark).map(({ hex, shape }) => ({ hex, shape: placed(shape, 0, 0.43, 0, [Math.PI / 2, 0, 0]) })), ruinX - 1 + i * 1.1, sandTop, ruinZ + 4.6 - i * 0.5, i * 0.7)
      }
      // Glowing lantern blocks on the platform corners.
      for (const [ox, oz] of [[-3.6, -2.6], [3.9, -2.2], [-3.6, 2.6], [2.2, 2.8]] as const) {
        shine([items.pebble('#bdf3ff', 0, 0, 0, 0.4, 0.44, 0.4)], ruinX + ox, sandTop + 0.97, ruinZ + oz)
        put(items.lanternCage(0.24, 0.5), ruinX + ox, sandTop + 0.72, ruinZ + oz)
      }
      // Paired fans frame the arch and broken platform.
      for (const [dx, dz] of [[-5, -4.6], [4, -4.6], [6, 1], [-2, 5.2]]) {
        const x = ruinX + dx, z = ruinZ + dz
        if (!clearOfTrack(x, z, streetHalfWidth + 2.2)) continue
        put(items.tubeSponge(1.2, '#ff7f9c'), x + 0.3, sandTop, z, dx)
        put(items.branchCoral('#ff9a5c', dz), x - 0.45, sandTop, z)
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
      uwCausticTex.uScale = 6
      uwCausticTex.vScale = 6
      const mat = new StandardMaterial('seabed caustics', scene)
      mat.diffuseTexture = uwCausticTex
      mat.emissiveTexture = uwCausticTex
      mat.emissiveColor = new Color3(0.45, 0.82, 0.90)
      mat.alpha = 0.28
      mat.disableLighting = true
      mat.backFaceCulling = false
      uwCausticMesh = CreateGround('seabed caustics', { width: bedW, height: bedD }, scene)
      uwCausticMesh.position.set(bedCx, sandTop + 0.04, bedCz)
      uwCausticMesh.material = mat
      uwCausticMesh.isPickable = false
      if (neonTrack) uwCausticMesh.layerMask |= neonRaceViewLayer
      uwCausticMesh.setEnabled(false)
      if (neonTrack) {
        const floorMat = paint('neon seabed floor', '#051D2B', 0)
        floorMat.specularColor = Color3.Black()
        floorMat.emissiveColor = Color3.FromHexString('#03131E')
        uwNeonFloor = CreateGround('neon seabed floor', { width: bedW, height: bedD }, scene)
        uwNeonFloor.position.set(bedCx, sandTop - 0.02, bedCz)
        uwNeonFloor.material = floorMat
        uwNeonFloor.isPickable = false
        uwNeonFloor.layerMask = neonRaceViewLayer
        uwNeonFloor.setEnabled(false)
      }
    }
    {
      uwSnellTex = makeWaterGlowTexture('surface from below', 23, true)
      uwSnellTex.uScale = 5
      uwSnellTex.vScale = 5
      const mat = new StandardMaterial('surface from below', scene)
      mat.diffuseTexture = uwSnellTex
      mat.emissiveTexture = uwSnellTex
      mat.emissiveColor = new Color3(0.62, 0.92, 1)
      mat.diffuseColor.set(0.11, 0.42, 0.54)
      mat.alpha = 0.36
      mat.disableLighting = true
      mat.backFaceCulling = false
      uwSnellMesh = CreateGround('surface from below', { width: bedW, height: bedD }, scene)
      uwSnellMesh.position.set(bedCx, SEA_Y - 0.06, bedCz)
      uwSnellMesh.material = mat
      uwSnellMesh.isPickable = false
      if (neonTrack) uwSnellMesh.layerMask |= neonRaceViewLayer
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
        if (neonTrack) ray.layerMask |= neonRaceViewLayer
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
          put([items.pebble('#ff2a2a', 0, 0, 0, 0.7, 0.7, 0.7)], e.x, e.y + 0.5, e.z, 0)
        }
      }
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
    const { stone: body, water: jets } = street.fountain('#c6b79f', '#a99a80', '#d5c8b0', water)
    put(body, fx, 0, fz)
    shine(jets, fx, 0, fz)
  }

  // Notice board with the weekly programme and a small roof.
  {
    const b = cityProps.noticeBoard
    const x = (b.x0 + b.x1) / 2
    const z = (b.z0 + b.z1) / 2
    for (const side of [-1, 1]) put(street.post('#6b4b32', 1.8, 0.055), x + side * (b.x1 - b.x0) * 0.42, 0, z + 0.05)
    put(build.noticeBoard(b.x1 - b.x0, 0.96, '#8a5a3b', '#f2e6cf', ['#d9efb0', '#ffe3a8', '#cfe2f3'], 0.5, 0.42), x, 1.3, z - 0.03, Math.PI)
    put(street.boardRoof(b.x1 - b.x0 + 0.2, 0.46, teal), x, 1.82, z)
    for (let pin = 0; pin < 3; pin++) put([items.pebble('#d34b3f', 0, 0, 0, 0.045, 0.045, 0.035, undefined, 7)], x - 0.66 + pin * 0.66, 1.59, z - 0.1)
  }

  // Flagpole with a small pennant.
  put(street.flagPole(4.1), cityProps.flag.x0 + 0.16, 0, cityProps.flag.z0 + 0.16)
  put(street.wavingFlag('#d34b3f', 0.86, 0.46, 0.25), cityProps.flag.x0 + 0.18, 3.98, cityProps.flag.z0 + 0.16)
  put(street.wavingFlag('#e8b23f', 0.6, 0.4, 0.25, 1), cityProps.flag.x0 + 0.18, 3.46, cityProps.flag.z0 + 0.16)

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
  block('#d8c8a8', homeX, -0.03, homeZ, homeW - 0.2, 0.1, homeD - 0.2)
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
  // A tiled terracotta roof with two vents.
  put(hipRoof(homeW + 0.4, homeD + 0.4, 1.9, terracotta), homeX, roofY + 0.2, homeZ)
  put([items.spun('#8d9aa8', [[0, 0], [0.36, 0], [0.34, 1.2], [0, 1.2]], 0, 0, 0, 18), items.spun('#5f6c79', [[0, 1.3], [0.5, 1.3], [0.46, 1.36], [0.1, 1.52], [0, 1.53]], 0, 0, 0, 18), ...[0, 2.1, 4.2].map((a) => items.bar('#5f6c79', [[Math.cos(a) * 0.3, 1.15, Math.sin(a) * 0.3, 0.025], [Math.cos(a) * 0.3, 1.34, Math.sin(a) * 0.3, 0.025]], { sides: 6 }))], homeX + 1.3, roofY + 1.2, homeZ - 2.1)
  // Rooftop terrace rail and planters on the east edge.
  put(railing(homeD - 0.8, '#7f8f89', 0.98), home.x1 - 0.32, roofY + 0.1, homeZ, Math.PI / 2)
  for (const z of [home.z0 + 1.5, homeZ - 1.4, homeZ + 1.8, home.z1 - 1.5]) {
    put(street.planter(0.8, 0.7), home.x1 - 0.85, roofY + 0.3, z)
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
      put(build.sash(0.86, 1.24, '#2f3a44', ochre), faceX, y, z, Math.PI / 2)
      shine([build.pane(lit, 0.86, 1.24)], faceX, y, z, Math.PI / 2)
    }
    if (floor > 0) {
      put(build.balcony(homeD - 1.4, 0.95, '#cdbfa8', teal), faceX, y - 1.09, homeZ, Math.PI / 2)
    }
  }
  // Windows on the long street sides too, dark or lit by turns, and rain pipes at the corners.
  for (const side of [-1, 1]) {
    for (let floor = 0; floor < home.floors; floor++) for (let i = 0; i < 7; i++) {
      const [x, y, z] = [home.x0 + 1.7 + i * (homeW - 3.4) / 6, floor === 0 ? 2.2 : lobbyH + (floor - 1) * floorH + 1.7, homeZ + side * homeD / 2]
      put(build.sash(0.95, 1.24, '#2f3a44', ochre), x, y, z, side > 0 ? 0 : Math.PI)
      if ((i * 3 + floor + (side > 0 ? 1 : 0)) % 4) shine([build.pane(lit, 0.95, 1.24)], x, y, z, side > 0 ? 0 : Math.PI)
      else put([build.pane('#5f7f8c', 0.95, 1.24)], x, y, z, side > 0 ? 0 : Math.PI)
    }
    for (const x of [home.x0 + 0.5, home.x1 - 0.5]) put(build.downpipe(roofY - 0.1, '#cdbfa8'), x, 0, homeZ + side * homeD / 2, side > 0 ? 0 : Math.PI)
  }
  // Entrance: porch, steps, an open doorway, canopy and the name board.
  for (const side of [-1, 1]) put([items.bar('#3a4744', [[0, 0, 0, 0.08, 0.07], [0, 2.8, 0, 0.08, 0.07]], { sides: 10, square: 4, ends: 0 })], faceX + 0.04, 0, doorZ + side * (home.doorHalf + 0.06))
  put([items.bar('#3a4744', [[0, 0, -home.doorHalf - 0.12, 0.08, 0.12], [0, 0, home.doorHalf + 0.12, 0.08, 0.12]], { sides: 10, square: 4, ends: 0.1 })], faceX + 0.04, 2.76, doorZ)
  // Transom above the door: fills the wall gap from the lintel to the ceiling.
  block(plaster, home.x1 - 0.15, (lobbyH + 2.88) / 2, doorZ, 0.3, lobbyH - 2.88, home.doorHalf * 2 - 0.2)
  // Door leaf swung open against the inner wall, so the lobby entrance reads as open.
  put(build.doorLeaf(0.9, 2.4, '#8a6b4f', '#caa06a', -1), faceX - 0.45, 0, doorZ - home.doorHalf - 0.03)
  // The porch: four round columns carry a slab with a moulded edge, over two worn steps.
  for (const side of [-1, 1]) for (const out of [0.24, 1.26]) put(build.column(0.15, 3.12, plasterWarm, teal), faceX + out, 0, doorZ + side * (home.doorHalf + 0.55))
  put([build.layer(plasterWarm, roundedRect(1.5, home.doorHalf * 2 + 1.7, 0.18, 4), 0, 0, 0, 0.24), build.layer(teal, roundedRect(1.66, home.doorHalf * 2 + 1.86, 0.24, 4), 0, 0.17, 0, 0.12)], faceX + 0.75, 3.22, doorZ)
  put([build.layer(stone, roundedRect(0.98, home.doorHalf * 2 + 1.3, 0.2, 4), 0, 0.09, 0, 0.18)], faceX + 0.3, 0, doorZ)
  signs.push(gymSign(scene, geometry, 'VIỆN DƯỠNG LÃO', '#ffe6b8', faceX + 1.05, 3.92, doorZ, 6.2, 0.82, Math.PI / 2))
  signs.push(gymSign(scene, geometry, 'BÌNH MINH', '#cfe9c7', faceX + 0.2, 2.9, doorZ, 1.7, 0.34, Math.PI / 2))

  // Wheelchair ramp on the north side of the entrance, with a teal handrail.
  {
    const [from, to] = [doorZ + home.doorHalf + 0.95, doorZ + home.doorHalf + 3.35]
    const high = (z: number) => 0.52 - 0.4 * (z - from) / (to - from)
    put([{ hex: '#cfc3b0', shape: sheetData((u, v) => [(u - 0.5) * 1.02, high(from + v * (to - from)) - 0.05, from + v * (to - from)], 4, 6, 0.12) }], faceX + 0.6, 0, 0)
    for (const side of [0.25, 0.95]) {
      put([items.bar(teal, [[0, high(from) + 0.3, from - 0.06, 0.028], [0, high(from) + 0.42, from + 0.05, 0.03], [0, high(to) + 0.72, to - 0.05, 0.03], [0, high(to) + 0.6, to + 0.06, 0.028]], { sides: 8, smooth: 2, ends: 0.4 }),
        ...[0, 1, 2, 3].map((post) => { const z = from + 0.15 + post * 0.7; return items.bar(teal, [[0, high(z) - 0.05, z, 0.024], [0, high(z) + 0.44 + post * 0.08, z, 0.022]], { sides: 7 }) })], faceX + 0.6 + side, 0, 0)
    }
  }
  // Potted plants flanking the door.
  for (const side of [-1, 1]) {
    const z = doorZ + side * (home.doorHalf + 1.35)
    put(items.pottedPlant(0.28, 0.58), faceX + 0.95, 0, z, side)
  }

  // --- Two residents already waiting for the race ---
  function staticWheelchair(x: number, z: number, jersey: string, yaw: number) {
    const root = new TransformNode('resident wheelchair', scene)
    const look: PersonLook = { shirt: jersey, pants: '#4b5f7d', skin: '#f0c8a0', hair: '#eceae2', style: hairStyleAt(x, z) === 'short' ? 'thin' : 'bun' }
    // Two spoked wheels with push rims, a cushioned seat and small casters.
    geometry.figure('resident part', [
      ...[-1, 1].flatMap((side): Piece[] => [
        { hex: charcoal, shape: placed(ringData(0.31, 0.028), side * 0.33, 0.34, -0.04, [0, 0, Math.PI / 2]) },
        { hex: '#c9cdd0', shape: placed(ringData(0.27, 0.01), side * 0.385, 0.34, -0.04, [0, 0, Math.PI / 2]) },
        ...[0, 1, 2, 3].map((i): Piece => {
          const a = i * Math.PI / 4, c = Math.cos(a) * 0.3, d = Math.sin(a) * 0.3
          return { hex: '#a7acb0', shape: loftData([[side * 0.33, 0.34 - c, -0.04 - d, 0.007], [side * 0.33, 0.34 + c, -0.04 + d, 0.007]], { sides: 6 }) }
        }),
        { hex: charcoal, shape: placed(ringData(0.075, 0.022), side * 0.2, 0.097, 0.36, [0, 0, Math.PI / 2]) },
        { hex: '#6d6a63', shape: loftData([[side * 0.24, 0.92, -0.32, 0.016], [side * 0.24, 0.84, -0.22, 0.016], [side * 0.24, 0.46, -0.2, 0.016], [side * 0.24, 0.44, 0.24, 0.016], [side * 0.2, 0.1, 0.36, 0.016]], { sides: 8 }) },
        { hex: '#6d6a63', shape: loftData([[side * 0.33, 0.34, -0.04, 0.022], [side * 0.22, 0.34, -0.04, 0.022]], { sides: 8 }) },
      ]),
      { hex: '#4b5f7d', shape: loftData([[0, 0.48, -0.2, 0.22, 0.045], [0, 0.48, 0.24, 0.22, 0.045]], { sides: 16, square: 5, ends: 0.8 }) },
      { hex: '#4b5f7d', shape: loftData([[0, 0.52, -0.22, 0.22, 0.03], [0, 0.88, -0.25, 0.21, 0.03]], { sides: 16, square: 5, ends: 0.8 }) },
      ...movedPieces([...legPieces(look, true, 0.1), ...torsoPieces(look),
        ...[-1, 1].flatMap((side) => movedPieces(armPieces(look, side as 1 | -1, 0.3, 1.1), side * shoulder.x, shoulder.y, 0)),
        ...movedPieces(headPieces(look), 0, headHeight, 0)], 0, -0.215, -0.06),
    ], residents).parent = root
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
    const look: PersonLook = { shirt: '#b76f8a', pants: '#5a4a63', skin: '#f0c8a0', hair: '#dcdcdc', style: 'bun' }
    const waving = geometry.figure('resident part', [
      ...legPieces(look), ...torsoPieces(look), ...movedPieces(headPieces(look), 0, headHeight, 0),
      ...movedPieces(armPieces(look, 1, 2.35, -0.15), shoulder.x, shoulder.y, 0),
      ...movedPieces(armPieces(look, -1, 0.3, 0.5), -shoulder.x, shoulder.y, 0),
      // A walking stick with a curved handle.
      { hex: '#7c5a3c', shape: loftData([[-0.33, 0.01, 0.16, 0.016], [-0.33, 0.76, 0.14, 0.016], [-0.33, 0.84, 0.11, 0.017], [-0.33, 0.83, 0.03, 0.018]], { sides: 8 }) },
    ], residents)
    waving.position.set(-66.6, 0, 27)
    extra.push(waving)
  }

  // --- The kite field ---
  {
    const { x0, x1, z0, z1 } = cityKitePark
    const x = (x0 + x1) / 2
    const z = (z0 + z1) / 2
    block('#7fa862', x, 0.006, z, x1 - x0, 0.012, z1 - z0)
    block('#8fb872', x, 0.01, z, x1 - x0 - 0.4, 0.008, z1 - z0 - 0.4)
    // The new half joins it, over the paving between.
    const low = parkSouth.z0 + 0.6, wide = parkSouth.x1 - x0, mid = (x0 + parkSouth.x1) / 2
    put([{ hex: '#7fa862', shape: slabData(roundedRect(wide, z0 - low, 0.3), 0.012) }], mid, 0.012, (low + z0) / 2)
    put([{ hex: '#8fb872', shape: slabData(roundedRect(wide - 0.4, z0 - low, 0.2), 0.008) }], mid, 0.016, (low + z0) / 2 + 0.2)
    for (let i = 0; i < 40; i++) {
      const [fx, fz] = [x0 + 0.8 + ((i * i * 1.37 + i * 2.1) % (x1 - x0 - 1.6)), z0 + 0.8 + ((i * 5.17) % (z1 - z0 - 1.6))]
      const [tx, tz] = [x0 + 0.8 + ((i * 3.71 + 1.3) % (x1 - x0 - 1.6)), z0 + 0.8 + ((i * i * 0.83 + i) % (z1 - z0 - 1.6))]
      if (!onParkPath(parkPlan, fx, fz)) put(flower(['#f2a7c3', '#ffe08a', '#f4efe3'][i % 3], 0.2 + (i % 4) * 0.03, '#e5a341', 0, 0, 1.25), fx, 0.01, fz, i)
      if (!onParkPath(parkPlan, tx, tz)) put(tuft(), tx, 0.01, tz, i, 1.5)
    }
    // The new half is scattered the same way, a little thicker.
    for (let i = 0; i < 90; i++) {
      const fx = x0 + 0.8 + ((i * i * 0.91 + i * 3.3) % (wide - 1.6)), fz = parkSouth.z0 + 1 + ((i * 7.31) % (z0 - parkSouth.z0 - 1))
      put(i % 3 ? tuft() : flower(['#f2a7c3', '#ffe08a', '#f4efe3', '#ff8a6a'][i % 4], 0.22 + (i % 4) * 0.03, '#e5a341', 0, 0, 1.4), fx, 0.01, fz, i, i % 3 ? 1.7 : 1)
    }
    makeParkGarden(put, parkPlan)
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
    // The stands wear the colours of the track and its gate: navy, white and dark steel.
    const [standNavy, standWhite, standSteel] = ['#2c3d52', '#e8f0f3', '#26343a']
    const px = (cityPlayground.x0 + cityPlayground.x1) / 2
    const pz = (cityPlayground.z0 + cityPlayground.z1) / 2
    const pw = cityPlayground.x1 - cityPlayground.x0
    const pd = cityPlayground.z1 - cityPlayground.z0

    const foundation = CreateCylinder('arena foundation', { diameter: arenaRX * 2, height: 2.6, tessellation: 96 }, scene)
    foundation.scaling.z = arenaRZ / arenaRX
    foundation.position.set(arenaX, -1.35, arenaZ)
    foundation.material = paint('arena foundation', standNavy)
    foundation.isPickable = false
    const bowlFloor = CreateCylinder('arena floor', { diameter: floorRX * 2, height: 0.18, tessellation: 96 }, scene)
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

    // The stands run in unbroken curves, open where the race lines and the main gate pass
    // through: east arrival gap, north departure gap and the south gate.
    const stands: [number, number][] = []
    for (let deg = 0; deg < 360; deg += 10) if (!arenaGap(deg)) {
      const last = stands[stands.length - 1]
      if (last && last[1] === deg) last[1] = deg + 10
      else stands.push([deg, deg + 10])
    }
    const curve = (hex: string, rx: number, rz: number, y: number, deep: number, high: number, from: number, to: number, square = 9) => {
      const n = Math.max(3, Math.round((to - from) / 2.5))
      put([items.bar(hex, Array.from({ length: n + 1 }, (_, i) => { const th = (from + (to - from) * i / n) * Math.PI / 180; return [ellipseX(th, rx) - arenaX, y, ellipseZ(th, rz) - arenaZ, deep / 2, high / 2] }), { sides: 20, square, ends: 0.12 })], arenaX, 0, arenaZ)
    }
    // A low rim wall under a rounded coping, with a lamp every ten degrees.
    for (const [from, to] of stands) {
      curve(standNavy, floorRX + 0.4, floorRZ + 0.4, 0.27, 0.26, 0.54, from - 4, to - 4)
      curve(standWhite, floorRX + 0.4, floorRZ + 0.4, 0.56, 0.36, 0.1, from - 4.4, to - 3.6, 3)
      for (let deg = from; deg < to; deg += 10) {
        const th = deg * Math.PI / 180, wx = ellipseX(th, floorRX + 0.4), wz = ellipseZ(th, floorRZ + 0.4)
        put([items.spun('#3c4148', [[0, 0], [0.13, 0], [0.12, 0.05], [0.08, 0.08], [0, 0.08]], 0, 0, 0, 16)], wx, 0.6, wz)
        shine([items.pebble(standWhite, 0, 0.16, 0, 0.23, 0.22, 0.23, undefined, 12)], wx, 0.6, wz)
      }
    }

    // Three concentric oval tier rings with gaps for the race lines and gate.
    const tierRings = [
      { rx: floorRX + 0.8, rz: floorRZ + 0.8, h: 0.55 },
      { rx: floorRX + 1.6, rz: floorRZ + 1.6, h: 1.1 },
      { rx: floorRX + 2.4, rz: floorRZ + 2.4, h: 1.65 },
    ]
    for (const { rx, rz, h } of tierRings) for (const [from, to] of stands) {
      curve(standNavy, rx, rz, h / 2 - 0.03, 0.8, h - 0.06, from + 0.4, to - 0.4)
      // The seat overhangs its riser a little.
      curve(standWhite, rx, rz, h - 0.05, 0.92, 0.1, from, to, 4)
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
      put(build.column(0.15, top, standWhite, standNavy), cx, 0, cz)
    })
    // The canopy, its front beam and its lamps each follow the curve in one piece.
    const canopy = (hex: string, rx: number, rz: number, drop: number, high: number, deep: number, from = 0, to = 16) =>
      items.bar(hex, Array.from({ length: Math.round((to - from) * 2) + 1 }, (_, k) => {
        const i = from + k / 2, a = (120 + i * 7.5) * Math.PI / 180
        return [ellipseX(a, rx), roofY(i) - drop, ellipseZ(a, rz), deep / 2, high / 2] as const
      }), { sides: 20, square: 5, smooth: 1, ends: 0.25 })
    put([canopy(standWhite, arenaRX + 0.3, arenaRZ + 0.3, 0, 0.24, 2.7), canopy(standNavy, arenaRX - 0.95, arenaRZ - 0.95, 0.18, 0.32, 0.3)], 0, 0, 0, 0)
    shine(Array.from({ length: 8 }, (_, n) => canopy(standWhite, arenaRX - 0.98, arenaRZ - 0.98, 0.39, 0.11, 0.2, n * 2 + 0.1, n * 2 + 1.1)), 0, 0, 0)
    // Floodlight masts clear of the west canopy roof, on the west and
    // south-east aprons; the sea-facing north and the race exit stay open.
    for (const deg of [150, 210, 315]) {
      const th = (deg * Math.PI) / 180
      const lx = ellipseX(th, arenaRX + 2)
      const lz = ellipseZ(th, arenaRZ + 2)
      put([items.spun(standSteel, [[0, 0], [0.34, 0], [0.33, 0.1], [0.17, 0.26], [0.15, 0.6], [0.09, 7.9], [0, 8]], 0, 0, 0, 14)], lx, 0, lz)
      const nx = -Math.cos(th) * (arenaRX + 2)
      const nz = -Math.sin(th) * (arenaRZ + 2)
      const nl = Math.hypot(nx, nz)
      const ux = nx / nl
      const uz = nz / nl
      const aim = Math.atan2(nx, nz)
      const spots = [-0.58, -0.19, 0.2, 0.59]
      put([build.panel('#3c4148', roundedRect(1.72, 0.78, 0.16, 4), 0, 0, 0, 0.2), items.bar(standSteel, [[0, -0.5, -0.1, 0.07], [0, 0, -0.12, 0.05]], { sides: 8 }),
        ...spots.map((x) => ({ hex: '#8d9aa8', shape: placed(ringData(0.17, 0.028, 20), x, 0, 0.11, [Math.PI / 2, 0, 0]) }))], lx + ux * 0.16, 8.1, lz + uz * 0.16, aim)
      shine(spots.map((x) => items.pebble(lit, x, 0, 0.09, 0.32, 0.32, 0.12, undefined, 14)), lx + ux * 0.16, 8.1, lz + uz * 0.16, aim)
    }

    // Main gate on the south side, square-on to the main street: a TRON
    // Legacy portal: an angular white frame with cyan edge lights and a
    // light-cycle plinth beside it. No board, banner or screen hangs on it, and
    // the city's own street is the only paving under it (`cityLanes`).
    // Everything decorative is non-solid, so walkers pass straight through.
    const [gateA, gateB] = cityProps.playgroundGate
    const gateX = (gateA.x0 + gateB.x1) / 2
    const gateZ = (gateA.z0 + gateA.z1) / 2
    const tronWhite = paint('tron frame white', '#f2f7f9')
    tronWhite.specularColor = new Color3(0.32, 0.36, 0.38)
    tronWhite.specularPower = 40
    const tronDark = paint('tron frame dark', '#101920')
    const tronCyan = paint('tron edge light', '#7ef7ff', 1)
    // Every TRON part is batched by material and merged into one mesh per
    // material, so the whole portal costs a handful of draw calls instead of
    // ~45 tiny boxes.
    const tronGlow = new Set<StandardMaterial>([tronCyan])
    const tronBatches = new Map<StandardMaterial, Mesh[]>()
    const tronPush = (material: StandardMaterial, mesh: Mesh) => {
      const list = tronBatches.get(material)
      if (list) list.push(mesh)
      else tronBatches.set(material, [mesh])
      return mesh
    }
    // Beams and blocks of the frame have eased, continuous edges along their longest side.
    const tronBar = (name: string, x: number, y: number, z: number, w: number, h: number, d: number, material: StandardMaterial) => {
      const up = h >= w, half = (up ? h : w) / 2
      const mesh = tronPush(material, geometry.surface(name, [loftData(up ? [[0, -half, 0, w / 2, d / 2], [0, half, 0, w / 2, d / 2]] : [[-half, 0, 0, d / 2, h / 2], [half, 0, 0, d / 2, h / 2]], { sides: 24, square: 6, ends: Math.min(0.3, 0.05 / Math.min(w, h, d)) })], material))
      mesh.position.set(x, y, z)
      return mesh
    }
    // The bowl is outlined in the gate's own light: a bright line along the edge of its floor and a fine one inside it.
    // Lines only, no plate; the race ribbon covers them where it runs through.
    const outline = (inset: number, wide: number) => sheetData((u, v) => {
      const th = u * Math.PI * 2, off = inset + v * wide
      return [ellipseX(th, floorRX - off), 0.05, ellipseZ(th, floorRZ - off)]
    }, 160, 1, 0.02)
    tronPush(tronCyan, geometry.surface('arena outline', [outline(0.12, 0.3), outline(0.72, 0.09)], tronCyan))

    const gateHalf = 2.6

    // Angular white portal frame on each post, with cyan edge lights.
    for (const side of [-1, 1]) {
      const px = gateX + side * gateHalf
      tronPush(tronDark, geometry.shaped('tron base', px, 0, gateZ, loftData([[0, 0, 0, 0.5, 0.5], [0, 0.2, 0, 0.49, 0.49], [0, 0.36, 0, 0.38, 0.38]], { sides: 28, square: 6, smooth: 1, ends: 0.12 }), tronDark))
      tronBar('tron pillar', px, 2.15, gateZ, 0.56, 3.7, 0.56, tronWhite)
      for (const face of [-1, 1]) {
        tronBar('tron pillar light', px - side * 0.2, 2.1, gateZ + face * 0.295, 0.075, 3.5, 0.035, tronCyan)
      }
      // Inward-leaning white blade sweeping up to the apex.
      const sweep = (r: number, deep: number, z = 0) => loftData([[side * gateHalf, 3.86, z, r * 1.15, deep], [side * gateHalf * 0.97, 4.35, z, r * 1.1, deep], [side * gateHalf * 0.8, 5.05, z, r, deep], [side * gateHalf * 0.45, 5.72, z, r * 0.9, deep], [side * 0.5, 6.02, z, r * 0.85, deep]], { sides: 14, square: 4, smooth: 4, ends: 0.1 })
      tronPush(tronWhite, geometry.surface('tron arch blade', [sweep(0.15, 0.23)], tronWhite)).position.set(gateX, 0, gateZ)
      // Its light runs along both faces of the sweep.
      tronPush(tronCyan, geometry.surface('tron arch blade light', [sweep(0.03, 0.02, 0.24), sweep(0.03, 0.02, -0.24)], tronCyan)).position.set(gateX, 0, gateZ)
    }
    tronBar('tron keystone', gateX, 6.02, gateZ, 1.36, 0.34, 0.5, tronWhite)
    tronBar('tron keystone light', gateX, 5.82, gateZ, 0.72, 0.07, 0.46, tronCyan)

    // Glowing light-cycle plinth parked beside the left post, clear of the
    // walking corridor between the planters and the portal opening.
    {
      const cx = gateX - 3.0
      const cz = gateZ - 1.1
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
      const shell = (material: StandardMaterial, rings: Parameters<typeof loftData>[0]) => tronPush(material, geometry.surface('tron cycle shell', [loftData(rings, { sides: 14, smooth: 4, ends: 0.8 })], material)).position.set(cx, 0, cz)
      shell(tronCyan, [[-0.42, 0.6, 0, 0.07, 0.05], [0, 0.55, 0, 0.09, 0.06], [0.42, 0.6, 0, 0.07, 0.05]])
      shell(tronWhite, [[-0.52, 0.84, 0, 0.05, 0.03], [-0.25, 0.9, 0, 0.09, 0.09], [0.08, 0.94, 0, 0.12, 0.15], [0.34, 0.86, 0, 0.09, 0.12], [0.52, 0.7, 0, 0.04, 0.05]])
    }
    for (const [material, parts] of tronBatches) {
      const merged = parts.length === 1 ? parts[0] : Mesh.MergeMeshes(parts, true, true)!
      merged.name = `tron ${material.name}`
      merged.material = material
      merged.isPickable = false
      extra.push(merged)
      if (tronGlow.has(material)) raceLights.push(merged)
    }
  }

  // --- Street furniture ---
  for (const { x, z } of cityProps.lamps) {
    put(street.streetLamp(teal), x, 0, z)
    shine(street.lampGlobe(lit), x, 0, z)
  }
  for (const bench of cityProps.benches) {
    const x = (bench.x0 + bench.x1) / 2
    const z = (bench.z0 + bench.z1) / 2
    const hx = (bench.x1 - bench.x0) / 2
    put(street.parkBench(hx * 2), x, 0, z)
  }
  for (const planter of cityProps.planters) {
    const x = (planter.x0 + planter.x1) / 2
    const z = (planter.z0 + planter.z1) / 2
    put(street.planter(planter.x1 - planter.x0, planter.z1 - planter.z0), x, 0, z)
  }
  // Bus shelter with a bench and a route board.
  {
    const b = cityProps.busStop
    const x = (b.x0 + b.x1) / 2
    const z = (b.z0 + b.z1) / 2
    put(street.busShelter(teal), x + 0.25, 0, (b.z0 + b.z1) / 2 + 0.12)
  }
  // Parked scooter by the shops.
  {
    const s = cityProps.scooter
    const x = (s.x0 + s.x1) / 2
    const z = (s.z0 + s.z1) / 2
    put(items.scooter(), x, 0, z)
  }
  put(items.hydrant(), cityProps.hydrant.x0 + 0.18, 0, cityProps.hydrant.z0 + 0.18)

  // Trees along the kerb and in the square, of three kinds.
  const kinds = [roundTree(), slenderTree(), conifer()]
  cityProps.trees.forEach((tree, i) => put(kinds[i % 5 === 4 ? 2 : i % 3 === 1 ? 1 : 0], tree.x, 0, tree.z, i * 1.7, tree.size))

  flush()

  const {
    racers, raceRoot, startRace, quitRace, setGlowHook, setRacePaused, boostRace, triggerRaceAction,
    useRaceItem, skipFlyover, setSteer, setThrottle, setBrake, setDrift, resetDrift, isTrickZoneActive, setBoost, setRaceEquippedParts, racerPose, stepRaceFrame,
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
      uwRay, uwTurtle, uwCausticTex, uwCausticMesh, uwNeonFloor, uwSnellTex, uwSnellMesh, uwGodrayMat, uwGodrays,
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

  return { kept, ground, windows, signs, extra, raceTrim, raceLights, coinMeshes, racers, raceRoot, phoCarry, showPhoShift, setPhoRoomActive, landing: cityLanding, startRace, quitRace, setGlowHook, setRacePaused, boostRace, triggerRaceAction, useRaceItem, skipFlyover, setSteer, setThrottle, setBrake, setDrift, resetDrift, isTrickZoneActive, setBoost, setRaceEquippedParts, racerPose, stepRaceFrame, setCoinListener, setRaceAudioListener, raceHud, setUnderwaterQuality, setRaceFxEnabled, clearRaceFx, stepRaceFxIdle, setCityNeon, stepCityNeon, animateCemetery, rebaseCemeteryFog: cemeteryVeil.rebase, liftCemetery, cemetery: cemeteryStage, grandPrix: gpStats }
}
