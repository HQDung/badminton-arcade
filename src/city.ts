import { bubbleInterval, racerRigPose, rockGuide, sampleRacerRig } from './raceView.hot'
import { Color3, Color4 } from '@babylonjs/core/Maths/math.color'
import { Quaternion, Vector3 } from '@babylonjs/core/Maths/math.vector'
import { CreateGround } from '@babylonjs/core/Meshes/Builders/groundBuilder'
import { CreateCylinder } from '@babylonjs/core/Meshes/Builders/cylinderBuilder'
import { CreatePlane } from '@babylonjs/core/Meshes/Builders/planeBuilder'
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
import type { AbstractMesh } from '@babylonjs/core/Meshes/abstractMesh'
import { loadCemeteryModel } from './cemeteryModels'
import type { Scene } from '@babylonjs/core/scene'
import { blockPattern, patternIndex, type BlockPattern } from './blockStyle'
import { clearRaceFx, emitFinishConfetti, emitPickup, raceFxColors, raceFxMatrices, raceFxOrigin, stepRaceFx } from './raceFx.hot'
import { gymSign } from './gym'
import { copyFor, defaultLocale } from './i18n'
import { cemeteryFloatLife, cemeteryFloatMax, cemeteryGateCrossed, cemeteryGloom, cemeteryMistAlpha, cemeteryRewardAt, cemeteryShroudAlpha, floatDrift, floatFade } from './cemetery'
import { cemeteryNightGraves } from './cemeteryNight'
import { bitersAwake, chaseSpeed, dawnLevel, gazeFor, graveReactions, riseHeight, smokeAtSteps, wanderAlpha, wanderPoint, wanderers } from './cemeteryNightSpooks'
import { makePlazaPaverTexture } from './sunsetSky'
import {
  ARENA, BEACH_RAMP, SEABED_RECT, SEABED_TOP, approachYaw, beachRampY, countdownSeconds, createRaceClock,
  driftLat, grandPrixPath, shiftRaceClock, pitchAt, pointAt, rockBlocks, rockObstacles, rollAt, SEA_Y,
  seaSurfaceAlpha, sectorAt, slopeFactor, startBeaconOffset, streetHalfWidth, trackLength, turnDelta, validateTrackPath,
} from './grandPrix'
import type { TrackSample } from './grandPrix'
import type { makeGeometry } from './geometry'
import type { RaceSound } from './audio'
import type { Appearance } from './characterAppearance'
import {
  createProceduralRaceModels,
  createProceduralRacerModels,
  loadRaceModels,
  loadRacerModels,
  type KartModelKey,
  type KartModelTemplates,
  type RacerModelKey,
  type RacerModelTemplates,
} from './raceModels'
import { buildRacerCharacterMeshes, ELDER_LOOKS, lookFromAppearance, type RacerLook } from './raceRacerArt'
import {
  applySteadyHands, BELL_RANGE_M, botDesiredLat, CARVE_BOOST_MS, computeTopSpeed, createCarveState,
  decideBotItemUse, DRAFT_BOOST_MS, evaluatePushOff, extendBoostUntil, hitsTailwindStrip, inSeabedShortcut,
  inTrickZone, isDraftingBehind, isPushOffWindowOpen, KITE_TOW_MS, lanternRows, LANTERN_RESPAWN_MS,
  PEEL_WOBBLE_MS, PUSH_OFF_BOOST_MS, PUSH_OFF_EARLY_WOBBLE_MS, RACER_PROFILES, resetCarveState,
  resolveChairContact, ROCK_WOBBLE_MS, ROCK_XU_DROP, rollRaceItem, rubberBandFactor, seabedShortcutRange,
  SHUTTLE_WOBBLE_MS, stepCarve, stepDraft, stepEdgeRule, TAILWIND_BOOST_MS, tailwindStrips,
  THERMOS_BOOST_MS, TRICK_BOOST_MS, trickZones, wrappedDist,
  type CarveLevel, type PaceClass, type RaceItemId,
} from './raceRules'
import { GHOST_INTERVAL_SEC, sampleGhostAt, type ChairPartId, type RaceMode } from './raceModes'
import {
  cityBackLane, cityBridge, cityBuildings, cityEastLane, cityEnterables, cityGarden, cityGate,
  cityLand, cityLanding, cityNorthLand, cityNorthYard, cityPlayground, cityProps, citySquare, cityStreet, cityWestLand,
  allotmentPlots, cemeteryAvenue, cemeteryBenches, cemeteryBowl, cemeteryBridge, cemeteryBridgeRails, cemeteryChapel, cemeteryColumbarium, cemeteryCross, cemeteryFences, cemeteryFloatEnd, cemeteryFloatStart, cemeteryFogPools, cemeteryForecourt, cemeteryGatePosts, cemeteryGateX, cemeteryGraves, cemeteryIsland, cemeteryKeeper, cemeteryLand, cemeteryLanterns, cemeteryMausoleums, cemeteryMistBanks, cemeteryPool, cemeteryRitualGraves, cemeteryShroudClouds, cemeteryStatues, cemeteryStele, cemeteryTrees, cemeteryZone, festivalPier, festivalWalk, foodStalls, houseSolids, marketStalls, nursingHome, parkLake, pierDeck, pierRails, trackTerrain, wallThickness, walkSurfaceY,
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
const driveSampleA: TrackSample = { x: 0, y: 0, z: 0, yaw: 0 }
const driveSampleB: TrackSample = { x: 0, y: 0, z: 0, yaw: 0 }
const poseSample: TrackSample = { x: 0, y: 0, z: 0, yaw: 0 }
const poseYawQuat = new Quaternion()
const posePitchQuat = new Quaternion()
const poseRollQuat = new Quaternion()

export type RaceStartOptions = {
  mode?: RaceMode
  paceClass?: PaceClass
  laps?: number
  nightLighting?: boolean
  extraLanterns?: boolean
  classicEdge?: boolean
  steadyHands?: boolean
  flyover?: boolean
  podium?: boolean
  ghostSamples?: readonly [number, number][] | null
  equippedParts?: readonly ChairPartId[]
  playerColors?: { jersey?: string; skin?: string }
  playerAppearance?: Partial<Appearance>
  seed?: number
}

export type RaceResult = {
  seconds: number
  place: number
  total: number
  bestLap?: number
  coins?: number
  aborted?: boolean
  order?: number[]
  pinkCarves?: number
  tricksLanded?: number
  xuCount?: number
  ghostSamples?: [number, number][]
}

export type CityRaceHudState = {
  lap: number
  laps: number
  place: number
  total: number
  sector: number
  progress: number[]
  edge: boolean
  guide: string
  rock: boolean
  underwater: boolean
  countdown: number
  pushOffOpen: boolean
  flyover: boolean
  finalStretch: boolean
  podium: boolean
  boost: boolean
  carveLevel: CarveLevel
  carveSign: number
  drafting: boolean
  trickOpen: boolean
  wobble: boolean
  xuCount: number
  item: RaceItemId | null
  itemCharges: number
  itemSpinning: boolean
  incomingThreat: boolean
  callout: string
  speed: number
  elapsedSec: number
}

// Palette for the landward district: sun-faded plaster, teal shutters, terracotta roofs.
const plaster = '#efe0c0'
const plasterWarm = '#f3d9a4'
const ochre = '#c98a55'
const teal = '#2f6f6c'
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

export function makeCity(scene: Scene, geometry: ReturnType<typeof makeGeometry>, createBlock: Block,
  // Sets the opacity of the ocean surface plane (built in walkway.ts).
  onSeaSurfaceAlpha?: (alpha: number) => void,
  // The batch `block` appends to when no destination is given: the ribbon
  // pushes its prebuilt vertex batches there instead of thousands of boxes.
  blockBatch?: Mesh[]) {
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
  const groundMat = paint('city pavement', '#ffffff')
  groundMat.diffuseTexture = makePlazaPaverTexture(scene, 15, 17)
  groundMat.specularColor = Color3.Black()
  const ground = CreateGround('city pavement', { width: landWidth, height: landDepth }, scene)
  ground.position.set(landX, 0.001, landZ)
  ground.material = groundMat
  ground.isPickable = false
  ground.freezeWorldMatrix()
  block(stone, landX, -0.34, landZ, landWidth + 0.5, 0.68, landDepth + 0.5)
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
    plate.material = groundMat
    plate.isPickable = false
    plate.freezeWorldMatrix()
    block(stone, cx, -0.34, cz, width + 0.5, 0.68, depth + 0.5)
  }

  // Roads on the new land: the main street runs west and the upper avenue
  // stops at the stadium's west edge. The old north avenue and the tail of
  // the upper avenue ran through the plot the oval stadium now fills, so
  // they were removed; their food stalls moved to the market kerb.
  block('#4c5657', -113, 0.012, 29, 114, 0.02, 6.5)
  block('#4c5657', -122, 0.012, 47, 96, 0.02, 4.5)
  for (const [x, z, name, accent] of [
    [-101, 44, 'CHỢ', '#ffd479'],
    [-101, 26, 'PHỐ ẨM THỰC', '#ff9a3c'],
    [-110, 50.8, 'HỒ CÔNG VIÊN', '#7ad0ff'],
    [-145, 29, 'BẾN TÀU', '#7ee08a'],
  ] as const) {
    signs.push(gymSign(scene, geometry, name, accent, x, 2.6, z, 2.6, 0.6))
    block('#8d9aa8', x - 1.2, 1.05, z, 0.16, 2.1, 0.16)
    block('#8d9aa8', x + 1.2, 1.05, z, 0.16, 2.1, 0.16)
  }

  // P3a wave 1 visuals: market and food stalls, vendors and string lights.
  {
    for (const [index, rect] of marketStalls.entries()) {
      const cx = (rect.x0 + rect.x1) / 2
      const cz = (rect.z0 + rect.z1) / 2
      for (const dx of [-1.1, 1.1]) block('#8a5a3b', cx + dx, 0.7, cz, 0.14, 1.4, 0.14)
      block('#a9704a', cx, 0.9, cz, 2.2, 0.12, 1.6)
      block(index % 2 ? '#e46f6f' : '#7ad0ff', cx, 1.7, cz, 2.4, 0.14, 1.9)
      for (let crate = 0; crate < 2; crate++) block('#c98a4b', cx - 0.6 + crate * 1.2, 0.3, cz + 0.7, 0.5, 0.5, 0.5)
      for (let pile = 0; pile < 5; pile++) {
        block(['#ff9a3c', '#d34b3f', '#ffe08a', '#9fd06b', '#f2a7c3'][pile], cx - 0.6 + pile * 0.3, 1.02, cz - 0.2, 0.18, 0.18, 0.18)
      }
    }
    person(-95, 33.2, '#a8c9a0', '#3c4148', 0)
    for (const [index, rect] of foodStalls.entries()) {
      const cx = (rect.x0 + rect.x1) / 2
      const cz = (rect.z0 + rect.z1) / 2
      block('#8a5a3b', cx, 0.65, cz, 2.0, 0.1, 2.2)
      block('#6d675e', cx, 0.35, cz, 1.8, 0.6, 2.0)
      block('#e8b23f', cx, 1.5, cz, 2.2, 0.12, 2.4)
      if (index === 0) for (let roll = 0; roll < 4; roll++) block('#f2e6cf', cx - 0.5 + roll * 0.34, 0.85, cz - 0.4, 0.26, 0.18, 0.5)
      if (index === 1) for (const pot of [-0.5, 0, 0.5]) block('#9aa3a0', cx + pot, 0.85, cz, 0.34, 0.3, 0.34)
      if (index === 2) {
        block('#6d6a63', cx + 0.5, 0.8, cz, 0.4, 0.5, 0.4)
        block('#d3f65a', cx + 0.5, 1.1, cz, 0.2, 0.2, 0.2)
      }
      for (const stool of [-0.7, 0.7]) block('#5d4029', cx + stool, 0.22, cz - 1.4, 0.3, 0.44, 0.3)
    }
    person(-94.5, 21.9, '#e6c08b', '#4b5f7d', Math.PI / 2)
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
    for (const [bx, bz] of [[-99, 54], [-121, 62]] as const) {
      block('#8a5a3b', bx, 0.28, bz, 1.6, 0.12, 0.4)
      block('#8a5a3b', bx, 0.5, bz - 0.16, 1.6, 0.3, 0.1)
      for (const seat of [-0.6, 0.6]) block('#5d4029', bx + seat, 0.14, bz, 0.12, 0.28, 0.36)
    }
    block('#d34b3f', -110, 0.02, 58, 2.0, 0.02, 1.6)
    block('#a9704a', -109.2, 0.18, 58.5, 0.5, 0.28, 0.4)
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

  // P4a: sports corner (half-court, ping-pong, keeper) and allotment gardens.
  {
    block('#5f8f6a', -140, 0.02, 55, 8, 0.02, 8)
    for (const z of [51.5, 58.5]) block('#f4efe3', -140, 0.03, z, 8, 0.012, 0.08)
    for (const x of [-143.8, -136.2]) block('#f4efe3', x, 0.03, 55, 0.08, 0.012, 7)
    block('#f4efe3', -140, 0.03, 55, 0.08, 0.012, 7)
    for (const side of [-1, 1]) block('#6d6a63', -140 + side * 4, 1.1, 55, 0.14, 2.2, 0.14)
    block('#e8e2d2', -140, 1.3, 55, 8, 0.9, 0.04)
    block('#8a5a3b', -140, 0.35, 50, 2.0, 0.14, 0.4)
    block('#3f6b8a', -132, 0.7, 55, 2.6, 0.1, 1.5)
    block('#e8e2d2', -132, 0.76, 55, 2.6, 0.02, 0.05)
    for (const dx of [-1.1, 1.1]) for (const dz of [-0.6, 0.6]) block('#5d4029', -132 + dx, 0.35, 55 + dz, 0.1, 0.7, 0.1)
    block('#d34b3f', -133.4, 0.82, 55.5, 0.3, 0.05, 0.4)
    block('#d34b3f', -130.6, 0.82, 54.5, 0.3, 0.05, 0.4)
    person(-137, 52.5, '#a8c9a0', '#3c4148', 0)
    for (const plot of allotmentPlots) {
      const cx = (plot.x0 + plot.x1) / 2
      const cz = (plot.z0 + plot.z1) / 2
      block('#6b4b32', cx, 0.08, cz, plot.x1 - plot.x0, 0.16, plot.z1 - plot.z0)
      for (let i = -2; i <= 2; i++) block('#7ee08a', cx + i * 0.9, 0.2, cz, 0.2, 0.18, 0.2)
    }
    // Water tap at the south edge of the vegetable garden (the old spot sat
    // under the stadium's new north-west terraces).
    block('#8d9aa8', -76.5, 0.2, 68.6, 0.4, 0.4, 0.4)
    block('#7ad0ff', -76.5, 0.45, 68.6, 0.3, 0.1, 0.1)
  }

  // P4b: residential lane houses and the event stage by the lake.
  {
    const plaster = ['#e8d9b8', '#d9c3a0', '#cfd9c2']
    for (const [index, rect] of houseSolids.entries()) {
      const cx = (rect.x0 + rect.x1) / 2
      const cz = (rect.z0 + rect.z1) / 2
      block(plaster[index % plaster.length], cx, 1.5, cz, 5, 3.0, 4.5)
      block('#b05a45', cx, 3.15, cz, 5.4, 0.3, 4.9)
      block('#5d3829', cx + 1.8, 3.6, cz - 1.2, 0.5, 1.2, 0.5)
      block('#6b4b32', cx, 0.8, cz + 2.30, 1.0, 1.6, 0.1)
      block('#9ec6e0', cx - 1.5, 1.9, cz + 2.30, 0.9, 0.9, 0.08)
      block('#8d9aa8', cx + 2.6, 0.3, cz + 2.6, 0.18, 0.6, 0.18)
      block('#d34b3f', cx + 2.6, 0.7, cz + 2.6, 0.22, 0.22, 0.22)
    }
    person(-147, 24.8, '#d9a27c', '#4b5f7d', 0)
    person(-147, 31.8, '#e6c08b', '#3c4148', 0)
    block('#6b4b32', -90, 0.25, 60, 8, 0.5, 4)
    block('#5d4029', -90, 0.6, 61.8, 8, 0.2, 0.4)
    block('#a9704a', -90, 1.4, 62.2, 8, 2.4, 0.3)
    signs.push(gymSign(scene, geometry, 'SÂN KHẤU BÌNH MINH', '#ffdc79', -90, 2.9, 62.1, 4.2, 0.7))
    for (const side of [-1, 1]) {
      block('#3c4148', -90 + side * 4.4, 1.0, 60.5, 0.8, 2.0, 0.8)
      block('#6d6a63', -90 + side * 4.4, 2.0, 60.5, 0.5, 0.4, 0.5)
    }
    for (const z of [57.2, 56.0]) block('#8a5a3b', -90, 0.3, z, 5, 0.12, 0.4)
    person(-91.5, 60.2, '#e8a7b8', '#3c4148', Math.PI)
    person(-88.5, 60.2, '#8fd0c0', '#4b5f7d', Math.PI)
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
  const cemeteryFlames: Mesh[] = []
  const cemeteryFlameMats: StandardMaterial[] = []
  const cemeteryLanternBase: [number, number][] = []
  const cemeterySmoke: Mesh[] = []
  const cemeterySmokeBase: [number, number, number][] = []
  const cemeteryMarkers: Mesh[] = []
  const cemeteryMarkerMats: StandardMaterial[] = []
  const cemeteryMarkerBase: [number, number, number, number][] = []
  // Planted sticks as a bit mask, set from the UI through setCemeteryIncense.
  let cemeteryIncense = 0
  // When the third stick is planted the scene lifts a warm burst over the old
  // stone and writes the reward in the air for a few seconds.
  let cemeteryRewardTime = 0
  const cemeteryRewardParts: Mesh[] = []
  const cemeteryRewardBase: [number, number, number][] = []
  let cemeteryRewardPlane: Mesh | undefined
  let cemeteryRewardMat: StandardMaterial | undefined
  const cemeteryWispMeshes: Mesh[] = []
  // Restless shades: one at a handful of graves. Each wakes as the visitor
  // comes near, drifts after them, and dives at the eye if walked through.
  type CemeteryGhost = {
    mesh: Mesh
    mat: StandardMaterial
    modelMeshes: AbstractMesh[]
    homeX: number
    homeZ: number
    phase: number
    wake: number
    lungeAt: number
    coolUntil: number
    nightOnly: boolean
  }
  const cemeteryGhosts: CemeteryGhost[] = []
  let cemeteryGhostTex: DynamicTexture | undefined
  let cemeteryGhostScreamTex: DynamicTexture | undefined
  // The fright at the gate: a pale face and a dark flash that rush the visitor
  // once as they step in, then vanish until they cross the bridge again.
  let cemeteryScareFace: Mesh | undefined
  let cemeteryScareFaceMat: StandardMaterial | undefined
  let cemeteryScareFlash: Mesh | undefined
  let cemeteryScareFlashMat: StandardMaterial | undefined
  let cemeteryScareAt = 0
  let cemeteryScareArmed = true
  let cemeteryScareDark = 0
  let cemeteryScareDirX = 0
  let cemeteryScareDirZ = -1
  let cemeteryPrevX: number | undefined
  let cemeteryPrevZ: number | undefined
  let cemeteryLight: PointLight | undefined
  // The night's scene state, fed from the UI as primitives.
  let nightOn = false
  let nightEmber = 1
  let nightHurt = 0
  let nightCharm = false
  let nightPhase = 'idle'
  const nightScratch = new Vector3()
  let nightWrongSeq = 0
  let nightDawnAt = 0
  type NightSpook = {
    mesh: Mesh
    mat: StandardMaterial
    modelMeshes: AbstractMesh[]
    kind: 'wander' | 'chase' | 'rise'
    index: number
    x: number
    z: number
    riseAt: number
    coolUntil: number
  }
  const nightSpooks: NightSpook[] = []
  const chaseHome = { x: cemeteryZone.x0 + 14, z: cemeteryZone.z0 + 8 }
  let nightWasOn = false
  const nightGraveX = (slot: number) => cemeteryNightGraves[slot].x
  const nightGraveZ = (slot: number) => cemeteryNightGraves[slot].z
  // Forma models that replace the procedural stand-ins once their GLBs load.
  let nightStickModel: TransformNode | undefined
  let nightCharmModel: TransformNode | undefined
  const nightKeeperFallback: Mesh[] = []
  const nightSteps: number[] = []
  let nightTouch: ((grave: number) => void) | undefined
  let nightStick: Mesh | undefined
  let nightEmberTip: Mesh | undefined
  const nightPortraits: { mat: StandardMaterial; calm: DynamicTexture; hollow: DynamicTexture; gaze?: DynamicTexture[] }[] = []
  function setCemeteryNight(fx: { ember: number; hurt: number; steps: readonly number[]; active: boolean; charm: boolean; phase: string; wrongSeq: number; wrongGrave: number }) {
    // A win brings the dawn; a loss springs one last fright (the gate scare, reused).
    if (fx.phase === 'won' && nightPhase !== 'won') nightDawnAt = performance.now()
    if (fx.phase === 'lost' && nightPhase !== 'lost' && cemeteryScareAt === 0) cemeteryScareAt = performance.now()
    nightPhase = fx.phase
    // A prayer let go early sends the chaser to that grave at once.
    if (fx.wrongSeq !== nightWrongSeq) {
      nightWrongSeq = fx.wrongSeq
      const chaser = nightSpooks.find((spook) => spook.kind === 'chase')
      if (chaser && fx.wrongGrave >= 0 && fx.wrongGrave < cemeteryNightGraves.length) {
        chaser.x = cemeteryNightGraves[fx.wrongGrave].x
        chaser.z = cemeteryNightGraves[fx.wrongGrave].z - 0.9
        chaser.coolUntil = 0
      }
    }
    nightOn = fx.active
    nightCharm = fx.charm
    nightEmber = fx.ember
    nightHurt = fx.hurt
    nightSteps.length = 0
    for (const step of fx.steps) nightSteps.push(step)
  }
  function setCemeteryTouchListener(fn: ((grave: number) => void) | undefined) {
    nightTouch = fn
  }
  let cemeteryActive = false
  let cemeteryFrameAt = 0
  function setCemeteryIncense(mask: number) {
    // Bits 0-5: graves freed; 6: a stick in hand; 7: the night is on.
    const next = mask & 255
    if ((next & 63) === 63 && (cemeteryIncense & 63) !== 63) cemeteryRewardTime = performance.now()
    cemeteryIncense = next
  }
  // Floating paper lanterns let go from the bridge head into the sea channel.
  // Each pool slot holds its release time (0 while free) and its lane start;
  // animateCemetery drifts and fades them, releaseCemeteryFloat takes a slot.
  const cemeteryFloatRoots: TransformNode[] = []
  const cemeteryFloatParts: Mesh[][] = []
  const cemeteryFloatAt: number[] = []
  const cemeteryFloatLanes: [number, number][] = []
  function releaseCemeteryFloat() {
    const now = performance.now()
    let slot = -1
    let oldest = Infinity
    for (let i = 0; i < cemeteryFloatAt.length; i++) {
      const at = cemeteryFloatAt[i]
      if (at === 0) { slot = i; break }
      if (at < oldest) { oldest = at; slot = i }
    }
    if (slot < 0) return
    cemeteryFloatAt[slot] = now
    const lane = cemeteryFloatLanes[slot]
    cemeteryFloatRoots[slot].position.set(lane[0], SEA_Y + 0.02, lane[1])
    cemeteryFloatRoots[slot].setEnabled(true)
  }

  // Nghĩa trang Bình Minh: a formal garden cemetery on its own island, read on
  // one wide axis from the bridge gate to the chapel. Broad gravel walks, open
  // lawns and low headstones keep the view clear; cypress and columbarium
  // walls stand back along the balustraded edge. Banks of mist lie over the
  // walks ahead and thin away as the visitor reaches them.
  {
    const landX = (cemeteryLand.x0 + cemeteryLand.x1) / 2
    const landZ = (cemeteryLand.z0 + cemeteryLand.z1) / 2
    const landW = cemeteryLand.x1 - cemeteryLand.x0
    const landD = cemeteryLand.z1 - cemeteryLand.z0
    const pale = '#d9d1bd'
    const limestone = '#c3baa6'
    const granite = '#a29c8e'
    const marble = '#e9e3d4'
    const bronze = '#5f6357'
    const gravel = '#c8bba0'
    const gravelEdge = '#a99b80'
    const lawnGreen = '#5c6b4a'
    const lawnDark = '#4e5c3e'
    const cypress = '#2d4634'
    const cypressDark = '#233729'
    const iron = '#23272d'

    // Lawn over the whole island, a shade darker under the balustrade.
    block(lawnGreen, landX, 0.012, landZ, landW, 0.018, landD)
    block(lawnDark, landX, 0.021, landZ, landW - 1.2, 0.008, landD - 1.2)

    // Gravel walks: the gate forecourt, the long avenue and the cross walk.
    for (const walk of [cemeteryForecourt, cemeteryAvenue, cemeteryCross]) {
      const cx = (walk.x0 + walk.x1) / 2
      const cz = (walk.z0 + walk.z1) / 2
      const w = walk.x1 - walk.x0
      const d = walk.z1 - walk.z0
      const alongX = w >= d
      const length = alongX ? w : d
      block(gravelEdge, cx, 0.028, cz, w + 0.5, 0.016, d + 0.5)
      block(gravel, cx, 0.038, cz, w, 0.02, d)
      for (let band = 0; band < Math.floor(length / 2.4); band++) {
        const along = -length / 2 + 1.2 + band * 2.4
        block(band % 2 ? '#cfc3aa' : '#c1b498', alongX ? cx + along : cx, 0.052, alongX ? cz : cz + along,
          alongX ? 1.2 : w - 0.2, 0.006, alongX ? d - 0.2 : 1.2)
      }
    }
    // Chapel apron, wider than the avenue so the steps read grand.
    block(gravelEdge, -140, 0.028, -47.3, 17.4, 0.016, 3.4)
    block(gravel, -140, 0.038, -47.3, 16.8, 0.02, 3.0)

    // The reflecting pool down the middle of the avenue: a low stone kerb and
    // still water that mirrors the chapel, never blocking the eye.
    {
      const px = (cemeteryPool.x0 + cemeteryPool.x1) / 2
      const pz = (cemeteryPool.z0 + cemeteryPool.z1) / 2
      const pw = cemeteryPool.x1 - cemeteryPool.x0
      const pd = cemeteryPool.z1 - cemeteryPool.z0
      block('#b3aa96', px, 0.2, pz, pw + 0.7, 0.4, pd + 0.7)
      block('#d4ccba', px, 0.41, pz, pw + 0.9, 0.08, pd + 0.9)
      const surface = CreateGround('cemetery pool water', { width: pw, height: pd }, scene)
      surface.position.set(px, 0.4, pz)
      const waterMat = geometry.paint('cemetery pool water', '#5f8f95', 0.55)
      waterMat.alpha = 0.88
      surface.material = waterMat
      surface.isPickable = false
    }

    // Approach path on the west-land shore and the footbridge over the channel.
    block('#c9bb9c', cemeteryGateX, 0.03, -3, 3.2, 0.02, 14)
    {
      const bridgeX = (cemeteryBridge.x0 + cemeteryBridge.x1) / 2
      const bridgeZ = (cemeteryBridge.z0 + cemeteryBridge.z1) / 2
      const bridgeLen = cemeteryBridge.z1 - cemeteryBridge.z0
      block('#b78351', bridgeX, 0.03, bridgeZ, cemeteryBridge.x1 - cemeteryBridge.x0, 0.06, bridgeLen)
      for (let plank = 0; plank < 8; plank++) {
        block('#8a5a3b', bridgeX, 0.065, cemeteryBridge.z0 + 0.5 + plank, cemeteryBridge.x1 - cemeteryBridge.x0, 0.012, 0.08)
      }
      for (const pileX of [cemeteryBridge.x0 + 0.3, cemeteryBridge.x1 - 0.3]) {
        for (const pileZ of [cemeteryBridge.z0 + 1, bridgeZ, cemeteryBridge.z1 - 1]) {
          block('#5d4029', pileX, -0.5, pileZ, 0.22, 1.1, 0.22)
        }
      }
      for (const rail of cemeteryBridgeRails) {
        const railX = (rail.x0 + rail.x1) / 2
        block('#6d6a63', railX, 0.95, bridgeZ, 0.08, 0.08, bridgeLen)
        for (let post = 0; post <= 4; post++) {
          block('#8a5a3b', railX, 0.48, cemeteryBridge.z0 + (bridgeLen * post) / 4, 0.14, 0.95, 0.14)
        }
      }
    }

    // Floating paper lanterns for the sea channel: a small pool of lotus
    // lanterns let go at the bridge head, sharing the paper, tray and flame
    // materials. animateCemetery drifts each one out from the shore.
    {
      const paperMat = geometry.paint('cemetery float paper', '#ffd9a8', 0.9)
      paperMat.alpha = 0.86
      paperMat.disableLighting = true
      const trayMat = geometry.paint('cemetery float tray', '#3c2a22', 0)
      trayMat.alpha = 0.96
      trayMat.disableLighting = true
      const flameMat = geometry.paint('cemetery float flame', '#fff0b8', 1.6)
      flameMat.alpha = 0.92
      flameMat.disableLighting = true
      for (let slot = 0; slot < cemeteryFloatMax; slot++) {
        const lane: [number, number] = [
          cemeteryFloatStart.x + ((slot % 3) - 1) * 0.7,
          cemeteryFloatStart.z + (slot % 2) * 0.32,
        ]
        const root = new TransformNode(`cemetery float ${slot}`, scene)
        const tray = CreateCylinder(`cemetery float tray ${slot}`, { height: 0.08, diameter: 0.5, tessellation: 8 }, scene)
        tray.position.y = 0.05
        tray.material = trayMat
        tray.parent = root
        const paper = geometry.ball(`cemetery float paper ${slot}`, 0, 0.24, 0, 0.34, 0.4, 0.34, paperMat, 8)
        paper.parent = root
        const flame = geometry.ball(`cemetery float flame ${slot}`, 0, 0.5, 0, 0.1, 0.18, 0.1, flameMat, 6)
        flame.parent = root
        for (const part of [tray, paper, flame]) {
          part.isPickable = false
          part.visibility = 0
        }
        root.position.set(lane[0], SEA_Y + 0.02, lane[1])
        root.setEnabled(false)
        cemeteryFloatRoots.push(root)
        cemeteryFloatParts.push([tray, paper, flame])
        cemeteryFloatAt.push(0)
        cemeteryFloatLanes.push(lane)
      }
    }

    // The balustrade: a low stone rail on square piers with clipped laurels,
    // open only at the bridge gate. Low enough to see the sea over it.
    for (const fence of cemeteryFences) {
      const cx = (fence.x0 + fence.x1) / 2
      const cz = (fence.z0 + fence.z1) / 2
      const w = fence.x1 - fence.x0
      const d = fence.z1 - fence.z0
      const alongX = w >= d
      const length = alongX ? w : d
      block('#a59d8a', cx, 0.3, cz, w, 0.6, d)
      block(marble, cx, 0.65, cz, w + 0.16, 0.12, d + 0.16)
      const piers = Math.max(2, Math.round(length / 4))
      for (let i = 0; i <= piers; i++) {
        const t = i / piers
        const px = alongX ? fence.x0 + w * t : cx
        const pz = alongX ? cz : fence.z0 + d * t
        block(limestone, px, 0.62, pz, 0.46, 1.24, 0.46)
        block(marble, px, 1.3, pz, 0.6, 0.16, 0.6)
        block(cypressDark, px, 1.48, pz, 0.3, 0.34, 0.3)
      }
    }

    // The gate: tall stone piers, a name board across the opening and the iron
    // leaves standing open along the inside of the balustrade.
    for (const post of cemeteryGatePosts) {
      const px = (post.x0 + post.x1) / 2
      const pz = (post.z0 + post.z1) / 2
      block('#7f7869', px, 0.24, pz, 1.2, 0.48, 1.2)
      block(limestone, px, 1.9, pz, 0.9, 3.0, 0.9)
      block(marble, px, 3.5, pz, 1.2, 0.28, 1.2)
      block(granite, px, 3.74, pz, 0.55, 0.24, 0.55)
    }
    block(marble, cemeteryGateX, 3.52, cemeteryLand.z1 - 0.06, 8.3, 0.52, 0.22)
    signs.push(gymSign(scene, geometry, 'NGHĨA TRANG BÌNH MINH', '#e6dcc2', cemeteryGateX, 3.52, cemeteryLand.z1 + 0.06, 7.6, 0.5))
    for (const side of [-1, 1]) {
      const leafX = cemeteryGateX + side * 3.78
      for (const lz of [-18.5, -19.4, -20.3, -21.2, -22.1]) {
        block(iron, leafX, 1.05, lz, 0.06, 1.9, 0.06)
        block('#3a4048', leafX, 2.06, lz, 0.12, 0.16, 0.03)
      }
      block(iron, leafX, 0.22, -20.3, 0.07, 0.08, 3.8)
      block(iron, leafX, 1.94, -20.3, 0.07, 0.08, 3.8)
    }

    // Columbarium walls down the west and east edges: three ranks of niches
    // under a stone cornice, turned in to face the lawns.
    for (const wall of cemeteryColumbarium) {
      const wx = (wall.x0 + wall.x1) / 2
      const wz = (wall.z0 + wall.z1) / 2
      const westWall = wall.x0 < -140
      const faceX = westWall ? wall.x1 - 0.05 : wall.x0 + 0.05
      block('#9b937f', wx, 0.24, wz, 1.0, 0.48, 20.6)
      block(pale, wx, 1.62, wz, 0.9, 2.5, 20.0)
      block(marble, wx, 2.92, wz, 1.14, 0.18, 20.4)
      block(granite, wx, 3.06, wz, 0.8, 0.14, 20.0)
      for (let nz = wall.z0 + 1.2; nz <= wall.z1 - 1.2; nz += 1.75) {
        for (const ny of [0.78, 1.5, 2.2]) {
          block('#26251f', faceX, ny, nz, 0.1, 0.5, 1.05)
          block(marble, faceX, ny + 0.3, nz, 0.14, 0.08, 1.18)
        }
      }
    }

    // The chapel closing the south end of the axis: a tall stone box on a
    // stepped plinth, three doors, a pediment and a bronze cross.
    {
      const cx = (cemeteryChapel.x0 + cemeteryChapel.x1) / 2
      const cz = (cemeteryChapel.z0 + cemeteryChapel.z1) / 2
      const cw = cemeteryChapel.x1 - cemeteryChapel.x0
      const cd = cemeteryChapel.z1 - cemeteryChapel.z0
      block('#a89f8c', cx, 0.2, cz, cw + 1.2, 0.4, cd + 1.2)
      for (let step = 0; step < 3; step++) {
        block('#cfc6b3', cx, 0.07 + step * 0.13, cemeteryChapel.z1 + 1.3 - step * 0.42, 15.8 - step * 0.6, 0.13, 0.88)
      }
      block(pale, cx, 3.6, cz, cw, 6.8, cd)
      block(limestone, cx, 0.6, cz, cw + 0.3, 1.2, cd + 0.3)
      for (const px of [-6.6, -3.3, 0, 3.3, 6.6]) {
        block(marble, cx + px, 3.55, cemeteryChapel.z1 - 0.04, 0.56, 6.4, 0.3)
      }
      for (const px of [-3.3, 0, 3.3]) {
        block('#1d1f1c', cx + px, 1.9, cemeteryChapel.z1 + 0.1, 1.5, 3.4, 0.14)
        block(marble, cx + px, 3.72, cemeteryChapel.z1 + 0.08, 1.98, 0.22, 0.22)
        block(marble, cx + px - 0.84, 1.9, cemeteryChapel.z1 + 0.08, 0.18, 3.5, 0.2)
        block(marble, cx + px + 0.84, 1.9, cemeteryChapel.z1 + 0.08, 0.18, 3.5, 0.2)
      }
      for (const px of [-4.95, -1.65, 1.65, 4.95]) {
        block('#ffe4b0', cx + px, 4.85, cemeteryChapel.z1 + 0.08, 0.8, 1.3, 0.1, windows)
      }
      block(marble, cx, 7.1, cz, cw + 0.6, 0.34, cd + 0.6)
      for (let tier = 0; tier < 4; tier++) {
        block('#d0c7b4', cx, 7.36 + tier * 0.42, cemeteryChapel.z1 - 0.1, cw - tier * 3.0, 0.44, 0.5)
      }
      const roofN = meshBlock('#7c6b57', cx, 7.5, cz - cd / 4, cw + 0.9, 0.28, cd / 2 + 0.6)
      roofN.rotation.x = -0.36
      const roofS = meshBlock('#6f5f4d', cx, 7.5, cz + cd / 4, cw + 0.9, 0.28, cd / 2 + 0.6)
      roofS.rotation.x = 0.36
      block('#5c4d3d', cx, 8.34, cz, cw + 1.0, 0.22, 0.3)
      block(bronze, cx, 9.06, cz, 0.16, 1.5, 0.16)
      block(bronze, cx, 9.34, cz, 0.9, 0.16, 0.16)
    }

    // Two family mausoleums in the south corners.
    for (const tomb of cemeteryMausoleums) {
      const tx = (tomb.x0 + tomb.x1) / 2
      const tz = (tomb.z0 + tomb.z1) / 2
      const tw = tomb.x1 - tomb.x0
      const td = tomb.z1 - tomb.z0
      block('#a89f8c', tx, 0.18, tz, tw + 0.8, 0.36, td + 0.8)
      block(pale, tx, 1.5, tz, tw, 2.8, td)
      block(marble, tx, 2.94, tz, tw + 0.4, 0.24, td + 0.4)
      const northFace = tomb.z1
      block('#1d1f1c', tx, 1.05, northFace + 0.04, 1.15, 1.95, 0.12)
      for (const side of [-1, 1]) {
        block(marble, tx + side * (tw / 2 - 0.25), 1.5, northFace - 0.02, 0.28, 2.8, 0.24)
        block(marble, tx + side * 0.9, 2.86, northFace - 0.02, 0.34, 0.2, 0.24)
      }
      const tRoofN = meshBlock('#7c6b57', tx, 2.9, tz - td / 4, tw + 0.5, 0.18, td / 2 + 0.4)
      tRoofN.rotation.x = -0.4
      const tRoofS = meshBlock('#6f5f4d', tx, 2.9, tz + td / 4, tw + 0.5, 0.18, td / 2 + 0.4)
      tRoofS.rotation.x = 0.4
      block(bronze, tx, 3.5, tz, 0.12, 0.6, 0.12)
      block(bronze, tx, 3.66, tz, 0.5, 0.1, 0.1)
    }

    // Graves: low mounds and knee-high stones in ranks across the four lawns.
    let graveIndex = 0
    for (const grave of cemeteryGraves) {
      const lean = ((graveIndex % 3) - 1) * 0.05
      block('#8e8a7b', grave.x, 0.045, grave.z, 1.9, 0.05, 2.9)
      block('#6d7a5a', grave.x, 0.09, grave.z, 1.62, 0.1, 2.5)
      const variant = graveIndex % 3
      if (variant === 1) {
        block(granite, grave.x, 0.64, grave.z - 1.45, 0.2, 1.28, 0.18)
        block(granite, grave.x, 0.98, grave.z - 1.45, 0.86, 0.18, 0.18)
      } else if (variant === 2) {
        block('#b3ad9d', grave.x, 0.71, grave.z - 1.45, 0.5, 1.38, 0.3)
        block(marble, grave.x, 1.46, grave.z - 1.45, 0.62, 0.14, 0.4)
      } else {
        const stoneMesh = meshBlock('#b9b3a2', grave.x, 0.55, grave.z - 1.45, 0.92, 0.98, 0.2)
        stoneMesh.rotation.x = lean
        block(marble, grave.x, 1.08, grave.z - 1.45, 1.04, 0.12, 0.28)
      }
      if (graveIndex % 4 === 0) {
        block('#c7b26a', grave.x - 0.55, 0.18, grave.z + 1.6, 0.22, 0.3, 0.22)
        block('#e7d8a8', grave.x - 0.55, 0.37, grave.z + 1.6, 0.18, 0.14, 0.18)
      }
      if (graveIndex % 5 === 1) {
        block('#8f8a7d', grave.x + 0.62, 0.2, grave.z - 0.2, 0.3, 0.4, 0.42)
      }
      graveIndex++
    }

    // The old stone beside the gate walk, with the bowl of lit incense at its
    // foot. The visitor takes a stick here and plants it at the family graves.
    {
      const sx = (cemeteryStele.x0 + cemeteryStele.x1) / 2
      const sz = (cemeteryStele.z0 + cemeteryStele.z1) / 2
      block('#7a7466', sx, 0.16, sz, 2.4, 0.32, 1.5)
      block('#a9a294', sx, 0.94, sz + 0.1, 1.3, 1.5, 0.4)
      block('#c6bfaf', sx, 1.76, sz + 0.1, 1.5, 0.24, 0.55)
      block('#6f6455', cemeteryBowl.x, 0.5, cemeteryBowl.z, 0.9, 0.44, 0.62)
      block('#3f3a33', cemeteryBowl.x, 0.73, cemeteryBowl.z, 0.7, 0.06, 0.46)
      const emberMat = geometry.paint('cemetery shrine ember', '#ffb45e', 1.8)
      emberMat.disableLighting = true
      for (const side of [-0.16, 0.03, 0.2]) {
        block('#d8c9a6', cemeteryBowl.x + side, 0.92, cemeteryBowl.z, 0.035, 0.4, 0.035)
        const ember = geometry.ball('cemetery shrine ember', cemeteryBowl.x + side, 1.13, cemeteryBowl.z, 0.05, 0.07, 0.05, emberMat, 6)
        ember.isPickable = false
        extra.push(ember)
      }
    }

    // Oil lanterns along the walks: an iron post, a glass head and a flame
    // that gutters as the visitor walks up.
    {
      const glassMat = geometry.paint('cemetery lantern glass', '#e9d3a2', 0.5)
      glassMat.alpha = 0.42
      glassMat.disableLighting = true
      for (const lantern of cemeteryLanterns) {
        block('#23262a', lantern.x, 0.8, lantern.z, 0.09, 1.6, 0.09)
        block('#3a3d42', lantern.x, 1.6, lantern.z, 0.32, 0.08, 0.32)
        const glass = meshBlock('#e9d3a2', lantern.x, 1.84, lantern.z, 0.32, 0.42, 0.32)
        glass.material = glassMat
        block('#2a2d31', lantern.x, 2.08, lantern.z, 0.44, 0.08, 0.44)
        const flameMat = geometry.paint(`cemetery lantern flame ${lantern.x} ${lantern.z}`, '#ffd27a', 1.6)
        const flame = geometry.ball(`cemetery lantern flame ${lantern.x} ${lantern.z}`, lantern.x, 1.86, lantern.z, 0.16, 0.28, 0.16, flameMat, 8)
        flame.isPickable = false
        extra.push(flame)
        cemeteryFlames.push(flame)
        cemeteryFlameMats.push(flameMat)
        cemeteryLanternBase.push([lantern.x, lantern.z])
      }
    }

    // Cypress held back along the balustrade and the chapel corners.
    for (const tree of cemeteryTrees) {
      block('#4a3a2c', tree.x, 1.2, tree.z, 0.36, 2.4, 0.36)
      block(cypress, tree.x, 3.2, tree.z, 1.8, 1.5, 1.8)
      block(cypressDark, tree.x, 4.4, tree.z, 1.3, 1.3, 1.3)
      block(cypress, tree.x, 5.5, tree.z, 0.7, 1.1, 0.7)
    }

    // Stone benches just off the walks.
    for (const bench of cemeteryBenches) {
      const bx = (bench.x0 + bench.x1) / 2
      const bz = (bench.z0 + bench.z1) / 2
      const alongX = bench.x1 - bench.x0 >= bench.z1 - bench.z0
      block('#8e8577', bx, 0.42, bz, alongX ? 1.7 : 0.5, 0.14, alongX ? 0.5 : 1.7)
      block('#6f685b', bx, 0.71, bz, alongX ? 1.7 : 0.16, 0.5, alongX ? 0.16 : 1.7)
      for (const side of [-1, 1]) {
        block('#6f685b', bx + (alongX ? side * 0.62 : 0), 0.22, bz + (alongX ? 0 : side * 0.62), alongX ? 0.24 : 0.5, 0.44, alongX ? 0.5 : 0.24)
      }
    }

    // Mourning angels flanking the chapel steps.
    {
      const angelMat = geometry.paint('cemetery angel', '#e2dcce')
      const wingMat = geometry.paint('cemetery angel wing', '#d6cfbf')
      for (const statue of cemeteryStatues) {
        const sx = (statue.x0 + statue.x1) / 2
        const sz = (statue.z0 + statue.z1) / 2
        block('#a89f8c', sx, 0.2, sz, 1.3, 0.4, 1.3)
        block(marble, sx, 0.68, sz, 0.86, 0.6, 0.86)
        const robe = CreateCylinder('cemetery angel robe', { height: 1.6, diameterTop: 0.44, diameterBottom: 0.96, tessellation: 10 }, scene)
        robe.position.set(sx, 1.72, sz)
        robe.material = angelMat
        const head = geometry.ball('cemetery angel head', sx, 2.78, sz, 0.3, 0.34, 0.3, angelMat, 12)
        head.isPickable = false
        for (const side of [-1, 1]) {
          const wing = meshBlock('#d6cfbf', sx + side * 0.52, 2.1, sz - 0.14, 0.12, 1.0, 0.52)
          wing.material = wingMat
          wing.rotation.z = side * 0.36
        }
      }
    }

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
    const cloudMistMat = (name: string) => {
      // Unlit vapour: the emissive white lets the soft sprite show at its own
      // colour whatever the hour, while the scene lights (and the gloom) only
      // touch the solid world around it.
      const mat = geometry.paint(name, '#ffffff', 1)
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
    const mistMat = cloudMistMat('cemetery mist bank')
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
    const poolMistMat = cloudMistMat('cemetery mist pool')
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

    // The keeper of the gate: a pale face in a dark halo, and a black-red flash
    // that swallows the view for an instant. Both stay hidden until the visitor
    // steps through the gate for the first time on this crossing.
    {
      const faceTex = new DynamicTexture('cemetery scare face', { width: 512, height: 512 }, scene, true)
      faceTex.hasAlpha = true
      const ctx = faceTex.getContext() as unknown as CanvasRenderingContext2D
      ctx.clearRect(0, 0, 512, 512)
      // A cold grave-light behind the head, then a gaunt face: wide brow,
      // hollow cheeks, a long chin, black eye pits and a screaming mouth.
      const halo = ctx.createRadialGradient(256, 240, 30, 256, 240, 250)
      halo.addColorStop(0, 'rgba(120,152,140,0.55)')
      halo.addColorStop(0.45, 'rgba(52,72,64,0.3)')
      halo.addColorStop(1, 'rgba(6,10,10,0)')
      ctx.fillStyle = halo
      ctx.fillRect(0, 0, 512, 512)
      const skin = ctx.createRadialGradient(256, 210, 24, 256, 260, 215)
      skin.addColorStop(0, 'rgba(242,240,228,0.98)')
      skin.addColorStop(0.55, 'rgba(196,204,186,0.96)')
      skin.addColorStop(1, 'rgba(74,88,78,0.92)')
      ctx.fillStyle = skin
      ctx.beginPath()
      ctx.moveTo(256, 46)
      ctx.bezierCurveTo(352, 46, 396, 128, 390, 214)
      ctx.bezierCurveTo(386, 288, 350, 332, 330, 360)
      ctx.bezierCurveTo(310, 392, 300, 434, 256, 468)
      ctx.bezierCurveTo(212, 434, 202, 392, 182, 360)
      ctx.bezierCurveTo(162, 332, 126, 288, 122, 214)
      ctx.bezierCurveTo(116, 128, 160, 46, 256, 46)
      ctx.closePath()
      ctx.fill()
      // Sunken temples and cheeks.
      ctx.fillStyle = 'rgba(20,28,24,0.22)'
      for (const [cx, cy, rx, ry] of [[168, 300, 40, 74], [344, 300, 40, 74], [256, 330, 70, 40]] as const) {
        ctx.beginPath()
        ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2)
        ctx.fill()
      }
      // Black eye pits with a faint red pinprick.
      for (const ex of [190, 322]) {
        const socket = ctx.createRadialGradient(ex, 212, 6, ex, 216, 60)
        socket.addColorStop(0, 'rgba(2,3,3,1)')
        socket.addColorStop(0.7, 'rgba(4,6,6,0.98)')
        socket.addColorStop(1, 'rgba(10,16,14,0)')
        ctx.fillStyle = socket
        ctx.beginPath()
        ctx.ellipse(ex, 214, 48, 58, 0, 0, Math.PI * 2)
        ctx.fill()
        ctx.fillStyle = 'rgba(196,36,30,0.9)'
        ctx.beginPath()
        ctx.arc(ex + 3, 224, 5, 0, Math.PI * 2)
        ctx.fill()
        ctx.fillStyle = 'rgba(255,214,196,0.85)'
        ctx.beginPath()
        ctx.arc(ex + 4, 223, 2, 0, Math.PI * 2)
        ctx.fill()
      }
      // Nose cavity.
      ctx.fillStyle = 'rgba(4,6,6,0.92)'
      ctx.beginPath()
      ctx.moveTo(256, 268)
      ctx.lineTo(238, 312)
      ctx.lineTo(274, 312)
      ctx.closePath()
      ctx.fill()
      // Gaping mouth with broken teeth.
      const mouth = ctx.createRadialGradient(256, 382, 12, 256, 386, 88)
      mouth.addColorStop(0, 'rgba(46,0,5,1)')
      mouth.addColorStop(0.55, 'rgba(12,2,3,1)')
      mouth.addColorStop(1, 'rgba(2,0,1,1)')
      ctx.fillStyle = mouth
      ctx.beginPath()
      ctx.ellipse(256, 386, 64, 78, 0, 0, Math.PI * 2)
      ctx.fill()
      ctx.fillStyle = 'rgba(210,202,172,0.92)'
      for (let i = 0; i < 7; i++) {
        const tx = 202 + i * 17
        const th = 16 + (i % 3) * 9
        ctx.beginPath()
        ctx.moveTo(tx, 316)
        ctx.lineTo(tx + 12, 316)
        ctx.lineTo(tx + 6, 316 + th)
        ctx.closePath()
        ctx.fill()
      }
      for (let i = 0; i < 6; i++) {
        const tx = 210 + i * 17
        const th = 14 + ((i + 1) % 3) * 8
        ctx.beginPath()
        ctx.moveTo(tx, 458)
        ctx.lineTo(tx + 12, 458)
        ctx.lineTo(tx + 6, 458 - th)
        ctx.closePath()
        ctx.fill()
      }
      // Dark cracks and blood trails running from the eye pits.
      ctx.strokeStyle = 'rgba(6,10,8,0.7)'
      ctx.lineWidth = 3
      for (const [sx, sway] of [[184, -14], [202, 18], [316, -18], [334, 12]] as const) {
        ctx.beginPath()
        ctx.moveTo(sx, 262)
        ctx.bezierCurveTo(sx + sway, 300, sx - sway, 340, sx + sway * 0.4, 372)
        ctx.stroke()
      }
      ctx.strokeStyle = 'rgba(88,8,10,0.55)'
      ctx.lineWidth = 5
      for (const sx of [188, 318]) {
        ctx.beginPath()
        ctx.moveTo(sx, 254)
        ctx.bezierCurveTo(sx - 8, 292, sx + 10, 318, sx - 2, 344)
        ctx.stroke()
      }
      faceTex.update()
      const faceMat = geometry.paint('cemetery scare face', '#ffffff')
      faceMat.disableLighting = true
      faceMat.diffuseTexture = faceTex
      faceMat.useAlphaFromDiffuseTexture = true
      faceMat.backFaceCulling = false
      faceMat.alpha = 0
      const face = CreatePlane('cemetery scare face', { width: 2.8, height: 3.4 }, scene)
      face.material = faceMat
      face.billboardMode = Mesh.BILLBOARDMODE_ALL
      face.isPickable = false
      face.alphaIndex = 2
      face.setEnabled(false)
      extra.push(face)
      cemeteryScareFace = face
      cemeteryScareFaceMat = faceMat

      const flashTex = new DynamicTexture('cemetery scare flash', { width: 256, height: 256 }, scene, true)
      flashTex.hasAlpha = true
      const fctx = flashTex.getContext()
      fctx.clearRect(0, 0, 256, 256)
      const vignette = fctx.createRadialGradient(128, 128, 10, 128, 128, 152)
      vignette.addColorStop(0, 'rgba(96,0,12,0.16)')
      vignette.addColorStop(0.45, 'rgba(72,0,8,0.62)')
      vignette.addColorStop(0.75, 'rgba(34,0,5,0.92)')
      vignette.addColorStop(1, 'rgba(2,0,1,1)')
      fctx.fillStyle = vignette
      fctx.fillRect(0, 0, 256, 256)
      // Torn streaks of dark red, like the view splitting open.
      fctx.strokeStyle = 'rgba(128,6,14,0.4)'
      fctx.lineWidth = 2
      for (const [sx, sy, ex, ey] of [[0, 40, 96, 108], [256, 70, 150, 132], [30, 256, 102, 190], [230, 256, 160, 196]] as const) {
        fctx.beginPath()
        fctx.moveTo(sx, sy)
        fctx.lineTo(ex, ey)
        fctx.stroke()
      }
      flashTex.update()
      const flashMat = geometry.paint('cemetery scare flash', '#ffffff')
      flashMat.disableLighting = true
      flashMat.diffuseTexture = flashTex
      flashMat.useAlphaFromDiffuseTexture = true
      flashMat.backFaceCulling = false
      flashMat.alpha = 0
      const flash = CreatePlane('cemetery scare flash', { width: 1, height: 1 }, scene)
      flash.material = flashMat
      flash.billboardMode = Mesh.BILLBOARDMODE_ALL
      flash.isPickable = false
      flash.alphaIndex = 1
      flash.setEnabled(false)
      extra.push(flash)
      cemeteryScareFlash = flash
      cemeteryScareFlashMat = flashMat
    }

    // Rite markers: a slow ring of ember light over each old family grave,
    // and one over the bowl, so the way is read in the scene itself. They go
    // out as each stick is planted.
    {
      const markerMat = geometry.paint('cemetery rite marker', '#ffc46a', 1.5)
      markerMat.disableLighting = true
      markerMat.alpha = 0.8
      const beamMat = geometry.paint('cemetery rite beam', '#ffd9a0', 0.9)
      beamMat.disableLighting = true
      beamMat.alpha = 0.1
      const mark = (mx: number, mz: number, y: number, slot: number) => {
        const ring = CreateTorus(`cemetery rite ring ${slot}`, { diameter: 1.1, thickness: 0.06, tessellation: 24 }, scene)
        ring.position.set(mx, y, mz)
        ring.rotation.x = Math.PI / 2
        ring.material = markerMat
        ring.isPickable = false
        extra.push(ring)
        cemeteryMarkers.push(ring)
        cemeteryMarkerMats.push(markerMat)
        cemeteryMarkerBase.push([mx, mz, y, slot])
        const beam = CreateCylinder(`cemetery rite beam ${slot}`, { height: 2.6, diameter: 0.5, tessellation: 10 }, scene)
        beam.position.set(mx, y + 1.1, mz)
        beam.material = beamMat
        beam.isPickable = false
        extra.push(beam)
        cemeteryMarkers.push(beam)
        cemeteryMarkerMats.push(beamMat)
        cemeteryMarkerBase.push([mx, mz, y + 1.1, slot])
      }
      for (const [slot, grave] of cemeteryNightGraves.entries()) mark(grave.x, grave.z - 1.45, 1.5, slot)
      mark(cemeteryBowl.x, cemeteryBowl.z, 1.6, cemeteryNightGraves.length)
    }

    // Smoke puffs for the planted sticks: three at each old family grave.
    {
      const smokeMat = geometry.paint('cemetery smoke', '#e8f2f4', 0.9)
      smokeMat.alpha = 0.3
      smokeMat.disableLighting = true
      for (const [ritual, grave] of cemeteryNightGraves.entries()) {
        for (let puff = 0; puff < 3; puff++) {
          const mesh = geometry.ball(`cemetery smoke ${ritual} ${puff}`, grave.x, 0.8, grave.z - 1.4, 0.36, 0.4, 0.36, smokeMat, 8)
          mesh.isPickable = false
          mesh.setEnabled(false)
          cemeterySmoke.push(mesh)
          cemeterySmokeBase.push([grave.x, 0.7 + puff * 0.1, grave.z - 1.4])
        }
      }
    }

    // A quiet spirit by the chapel: pale, slow, and gone once the rite is done.
    {
      const wispMat = geometry.paint('cemetery spirit', '#d8ecef', 0.8)
      wispMat.alpha = 0.34
      wispMat.disableLighting = true
      const head = geometry.ball('cemetery spirit head', -140, 2.0, -50.6, 0.46, 0.52, 0.46, wispMat, 14)
      const tail = CreateCylinder('cemetery spirit tail', { height: 0.9, diameterTop: 0.36, diameterBottom: 0.06, tessellation: 10 }, scene)
      tail.position.set(-140, 1.4, -50.6)
      tail.material = wispMat
      for (const mesh of [head, tail]) {
        mesh.isPickable = false
        extra.push(mesh)
        cemeteryWispMeshes.push(mesh)
      }
    }

    // Restless shades: a shrouded figure drawn once, calm and screaming, then
    // one billboard at a handful of graves. animateCemetery wakes them.
    {
      const drawShade = (scream: boolean) => {
        const texture = new DynamicTexture(scream ? 'cemetery shade scream' : 'cemetery shade', { width: 256, height: 384 }, scene, true)
        texture.hasAlpha = true
        const ctx = texture.getContext() as unknown as CanvasRenderingContext2D
        ctx.clearRect(0, 0, 256, 384)
        const aura = ctx.createRadialGradient(128, 170, 10, 128, 190, 160)
        aura.addColorStop(0, 'rgba(150,206,196,0.45)')
        aura.addColorStop(0.55, 'rgba(70,120,112,0.2)')
        aura.addColorStop(1, 'rgba(10,20,18,0)')
        ctx.fillStyle = aura
        ctx.fillRect(0, 0, 256, 384)
        const robe = ctx.createLinearGradient(0, 40, 0, 372)
        robe.addColorStop(0, 'rgba(230,246,240,0.92)')
        robe.addColorStop(0.55, 'rgba(170,208,200,0.62)')
        robe.addColorStop(1, 'rgba(96,140,132,0)')
        ctx.fillStyle = robe
        ctx.beginPath()
        ctx.moveTo(128, 42)
        ctx.bezierCurveTo(184, 48, 188, 122, 172, 160)
        ctx.bezierCurveTo(202, 222, 208, 300, 212, 348)
        ctx.lineTo(188, 328)
        ctx.lineTo(172, 356)
        ctx.lineTo(148, 330)
        ctx.lineTo(128, 362)
        ctx.lineTo(108, 330)
        ctx.lineTo(84, 356)
        ctx.lineTo(68, 328)
        ctx.lineTo(44, 348)
        ctx.bezierCurveTo(48, 300, 54, 222, 84, 160)
        ctx.bezierCurveTo(68, 122, 72, 48, 128, 42)
        ctx.closePath()
        ctx.fill()
        // Hood shadow, then the face inside it.
        ctx.fillStyle = 'rgba(14,26,24,0.72)'
        ctx.beginPath()
        ctx.ellipse(128, 98, 42, 54, 0, 0, Math.PI * 2)
        ctx.fill()
        ctx.fillStyle = 'rgba(226,240,232,0.94)'
        ctx.beginPath()
        ctx.ellipse(128, 106, 33, 44, 0, 0, Math.PI * 2)
        ctx.fill()
        // Hollow eyes with a pale pinprick.
        ctx.fillStyle = 'rgba(3,7,7,0.96)'
        for (const ex of scream ? [112, 144] : [113, 143]) {
          ctx.beginPath()
          ctx.ellipse(ex, scream ? 100 : 102, scream ? 13 : 8, scream ? 17 : 11, 0, 0, Math.PI * 2)
          ctx.fill()
        }
        ctx.fillStyle = 'rgba(190,230,222,0.85)'
        for (const ex of scream ? [112, 144] : [113, 143]) {
          ctx.beginPath()
          ctx.arc(ex + 1, scream ? 103 : 104, 2.2, 0, Math.PI * 2)
          ctx.fill()
        }
        // Mouth: a thin line at rest, a gaping scream when it dives.
        if (scream) {
          ctx.fillStyle = 'rgba(4,2,3,1)'
          ctx.beginPath()
          ctx.ellipse(128, 136, 18, 27, 0, 0, Math.PI * 2)
          ctx.fill()
          ctx.fillStyle = 'rgba(206,198,170,0.9)'
          for (let i = 0; i < 5; i++) {
            ctx.beginPath()
            ctx.moveTo(114 + i * 6, 118)
            ctx.lineTo(120 + i * 6, 118)
            ctx.lineTo(117 + i * 6, 128)
            ctx.closePath()
            ctx.fill()
          }
        } else {
          ctx.fillStyle = 'rgba(20,30,28,0.8)'
          ctx.beginPath()
          ctx.ellipse(128, 132, 5, 8, 0, 0, Math.PI * 2)
          ctx.fill()
        }
        // Straggling hair.
        ctx.strokeStyle = 'rgba(18,30,28,0.5)'
        ctx.lineWidth = 3
        for (const [sx, sway] of [[96, -16], [104, -8], [152, 8], [160, 16]] as const) {
          ctx.beginPath()
          ctx.moveTo(sx, 74)
          ctx.bezierCurveTo(sx + sway, 120, sx - sway, 168, sx + sway * 0.6, 208)
          ctx.stroke()
        }
        texture.update()
        return texture
      }
      cemeteryGhostTex = drawShade(false)
      cemeteryGhostScreamTex = drawShade(true)
      // Nine restless shades for the free stroll, plus two "biter" graves that
      // only wake during a night (graves 1 and 4 of the six).
      const sites = [
        ...cemeteryGraves
          .filter((grave) => !grave.ritual)
          .filter((_, index) => index % 6 === 3)
          .slice(0, 9)
          .map((grave) => ({ x: grave.x, z: grave.z, night: false })),
        ...[1, 4].map((slot) => ({ x: cemeteryNightGraves[slot].x, z: cemeteryNightGraves[slot].z, night: true })),
      ]
      for (const [index, grave] of sites.entries()) {
        const mat = geometry.paint(`cemetery shade ${index}`, '#ffffff')
        mat.disableLighting = true
        mat.diffuseTexture = cemeteryGhostTex
        mat.useAlphaFromDiffuseTexture = true
        mat.backFaceCulling = false
        mat.alpha = 0
        const mesh = CreatePlane(`cemetery shade ${index}`, { width: 1.6, height: 2.6 }, scene)
        mesh.material = mat
        mesh.billboardMode = Mesh.BILLBOARDMODE_ALL
        mesh.isPickable = false
        mesh.setEnabled(false)
        extra.push(mesh)
        cemeteryGhosts.push({
          mesh, mat, homeX: grave.x, homeZ: grave.z - 0.9,
          phase: index * 1.7, wake: 0, lungeAt: 0, coolUntil: 0, nightOnly: grave.night, modelMeshes: [],
        })
      }
    }

    // The cemetery night: a giant incense stick above the gate is the clock, a
    // portrait on each of the six headstones, and Keeper Từ by the gate.
    {
      const woodMat = geometry.paint('night incense stick', '#7a2f1c')
      const emberMat = geometry.paint('night incense ember', '#ff9a3c', 1.6)
      emberMat.disableLighting = true
      nightStick = CreateCylinder('night incense stick', { height: 4.4, diameter: 0.34, tessellation: 10 }, scene)
      nightStick.material = woodMat
      nightStick.isPickable = false
      nightStick.setEnabled(false)
      extra.push(nightStick)
      nightEmberTip = geometry.ball('night incense ember', 0, 0, 0, 0.3, 0.3, 0.3, emberMat, 8)
      nightEmberTip.isPickable = false
      nightEmberTip.setEnabled(false)
      extra.push(nightEmberTip)

      const drawPortrait = (variant: number, hollow: boolean, gaze = 0) => {
        const texture = new DynamicTexture(`night portrait ${variant}${hollow ? ' hollow' : ''}`, { width: 128, height: 160 }, scene, true)
        const ctx = texture.getContext() as CanvasRenderingContext2D
        ctx.fillStyle = '#d9c9a0'
        ctx.fillRect(0, 0, 128, 160)
        ctx.fillStyle = '#4a3a22'
        ctx.fillRect(0, 0, 128, 6)
        ctx.fillRect(0, 154, 128, 6)
        ctx.fillRect(0, 0, 6, 160)
        ctx.fillRect(122, 0, 6, 160)
        const hair = ['#17120e', '#3a2a1e', '#9c9c9c', '#1d1d24', '#5a4630', '#c8c8c8'][variant % 6]
        ctx.fillStyle = hair
        ctx.beginPath()
        ctx.ellipse(64, 66, 40, 46, 0, 0, Math.PI * 2)
        ctx.fill()
        if (variant % 3 === 0) { ctx.fillRect(34, 20, 60, 22) } // khăn đóng band
        ctx.fillStyle = hollow ? '#cfd8d2' : '#b8906a'
        ctx.beginPath()
        ctx.ellipse(64, 78, 31, 40, 0, 0, Math.PI * 2)
        ctx.fill()
        if (!hollow) {
          // Whites with a pupil that can slide left or right: the watcher graves follow the visitor.
          ctx.fillStyle = '#efe6d2'
          ctx.beginPath(); ctx.ellipse(52, 72, 8, 5, 0, 0, Math.PI * 2); ctx.fill()
          ctx.beginPath(); ctx.ellipse(76, 72, 8, 5, 0, 0, Math.PI * 2); ctx.fill()
        }
        ctx.fillStyle = hollow ? '#050505' : '#1a1410'
        const eye = hollow ? 9 : 3.4
        ctx.beginPath(); ctx.ellipse(52 + gaze * 4, 72, eye, hollow ? 13 : 3.4, 0, 0, Math.PI * 2); ctx.fill()
        ctx.beginPath(); ctx.ellipse(76 + gaze * 4, 72, eye, hollow ? 13 : 3.4, 0, 0, Math.PI * 2); ctx.fill()
        ctx.strokeStyle = '#1a1410'
        ctx.lineWidth = hollow ? 5 : 3
        ctx.beginPath()
        if (hollow) ctx.ellipse(64, 104, 9, 15, 0, 0, Math.PI * 2)
        else { ctx.moveTo(53, 100); ctx.bezierCurveTo(57, 107, 71, 107, 75, 100) }
        ctx[hollow ? 'fill' : 'stroke']()
        ctx.fillStyle = '#2b3a4a'
        ctx.fillRect(14, 122, 100, 34)
        texture.update()
        return texture
      }
      for (const [slot, grave] of cemeteryNightGraves.entries()) {
        const mat = geometry.paint(`night portrait ${slot}`, '#ffffff')
        mat.disableLighting = true
        mat.emissiveColor.set(1, 1, 1)
        mat.diffuseTexture = drawPortrait(slot, false)
        mat.backFaceCulling = false
        mat.alpha = 0.4
        const plane = CreatePlane(`night portrait ${slot}`, { width: 0.5, height: 0.62 }, scene)
        plane.position.set(grave.x, 1.0, grave.z - 1.45 + 0.27)
        plane.material = mat
        plane.isPickable = false
        extra.push(plane)
        nightPortraits.push({
          mat, calm: mat.diffuseTexture as DynamicTexture, hollow: drawPortrait(slot, true),
          gaze: graveReactions[slot] === 'watcher' ? [drawPortrait(slot, false, -1), mat.diffuseTexture as DynamicTexture, drawPortrait(slot, false, 1)] : undefined,
        })
      }

      // Night spooks: three wanderers that surface and melt away between the
      // rows, one chaser that comes for the visitor, and a soul that rises out
      // of each "riser" grave. Flat shades until the Forma ghost arrives.
      const spook = (kind: NightSpook['kind'], index: number, label: string) => {
        const mat = geometry.paint(`night spook ${label}`, '#ffffff')
        mat.disableLighting = true
        mat.diffuseTexture = cemeteryGhostTex ?? null
        mat.useAlphaFromDiffuseTexture = true
        mat.backFaceCulling = false
        mat.alpha = 0
        const mesh = CreatePlane(`night spook ${label}`, { width: 1.6, height: 2.6 }, scene)
        mesh.material = mat
        mesh.billboardMode = Mesh.BILLBOARDMODE_ALL
        mesh.isPickable = false
        mesh.setEnabled(false)
        extra.push(mesh)
        nightSpooks.push({ mesh, mat, modelMeshes: [], kind, index, x: chaseHome.x, z: chaseHome.z, riseAt: 0, coolUntil: 0 })
      }
      for (let i = 0; i < wanderers; i++) spook('wander', i, `wander ${i}`)
      spook('chase', 0, 'chase')
      for (const [slot, reaction] of graveReactions.entries()) if (reaction === 'riser') spook('rise', slot, `rise ${slot}`)

      // Keeper Từ: a robed old man with a straw hat and a warm lantern.
      const robe = geometry.paint('keeper robe', '#3b4a52')
      const straw = geometry.paint('keeper hat', '#cdb676')
      const skin = geometry.paint('keeper skin', '#c9a07a')
      const lamp = geometry.paint('keeper lamp', '#ffb85c', 1.4)
      lamp.disableLighting = true
      const kx = cemeteryKeeper.x
      const kz = cemeteryKeeper.z
      const ky = walkSurfaceY(kx, kz)
      const body = CreateCylinder('keeper body', { height: 1.45, diameterTop: 0.38, diameterBottom: 0.8, tessellation: 12 }, scene)
      body.position.set(kx, ky + 0.73, kz)
      body.material = robe
      const head = geometry.ball('keeper head', kx, ky + 1.62, kz, 0.2, 0.22, 0.2, skin, 10)
      const hat = CreateCylinder('keeper hat', { height: 0.26, diameterTop: 0.04, diameterBottom: 0.82, tessellation: 14 }, scene)
      hat.position.set(kx, ky + 1.88, kz)
      hat.material = straw
      const light = geometry.ball('keeper lantern', kx - 0.5, ky + 1.05, kz + 0.18, 0.13, 0.15, 0.13, lamp, 8)
      for (const mesh of [body, head, hat, light]) { mesh.isPickable = false; extra.push(mesh); nightKeeperFallback.push(mesh) }
    }

    // Floating reward over the old stone: the scene answers the last stick.
    {
      const texture = new DynamicTexture('cemetery reward', { width: 512, height: 128 }, scene, true)
      texture.hasAlpha = true
      const ctx = texture.getContext()
      ctx.clearRect(0, 0, 512, 128)
      ctx.font = '600 64px Georgia, serif'
      ctx.fillStyle = 'rgba(255, 226, 168, 0.96)'
      const label = '+15 Xu'
      ctx.fillText(label, (512 - ctx.measureText(label).width) / 2, 84)
      texture.update()
      const mat = geometry.paint('cemetery reward', '#ffffff')
      mat.disableLighting = true
      mat.diffuseTexture = texture
      mat.useAlphaFromDiffuseTexture = true
      mat.backFaceCulling = false
      mat.alpha = 0
      const plane = CreatePlane('cemetery reward', { width: 3.2, height: 0.8 }, scene)
      plane.position.set(cemeteryRewardAt.x, 2.2, cemeteryRewardAt.z)
      plane.material = mat
      plane.isPickable = false
      plane.billboardMode = Mesh.BILLBOARDMODE_ALL
      plane.setEnabled(false)
      extra.push(plane)
      cemeteryRewardPlane = plane
      cemeteryRewardMat = mat
      const sparkMat = geometry.paint('cemetery reward spark', '#ffe2a8', 1.7)
      sparkMat.disableLighting = true
      for (let spark = 0; spark < 12; spark++) {
        const angle = (spark / 12) * Math.PI * 2
        const mesh = geometry.ball(`cemetery reward spark ${spark}`, 0, 0, 0, 0.07, 0.07, 0.07, sparkMat, 6)
        mesh.isPickable = false
        mesh.setEnabled(false)
        extra.push(mesh)
        cemeteryRewardParts.push(mesh)
        cemeteryRewardBase.push([Math.cos(angle) * 0.9, Math.sin(angle) * 0.45, Math.sin(angle * 2) * 0.3])
      }
    }

    // A warm lantern light that follows the visitor down the avenue.
    cemeteryLight = new PointLight('cemetery lantern light', new Vector3(cemeteryGateX, 3, -30), scene)
    cemeteryLight.diffuse = Color3.FromHexString('#ffd9a4')
    cemeteryLight.intensity = 0
    cemeteryLight.range = 12
    cemeteryLight.setEnabled(false)
  }

  // The district is pedestrian: no asphalt road with lane markings. The
  // pavement plate underneath runs unbroken from the square to the bridge.

  // Back lane behind the shops and the east lane that closes the loop to the bridge landing.
  for (const lane of [cityBackLane, cityEastLane]) {
    const laneX = (lane.x0 + lane.x1) / 2
    const laneZ = (lane.z0 + lane.z1) / 2
    block('#cbbfa6', laneX, 0.008, laneZ, lane.x1 - lane.x0, 0.016, lane.z1 - lane.z0)
    block('#bdb098', laneX, 0.012, laneZ, lane.x1 - lane.x0 - 0.2, 0.008, lane.z1 - lane.z0 - 0.2)
  }
  // Laundry lines and crates give the back lane a lived-in feel.
  for (const [x, z] of [[-63.5, 10.8], [-50.4, 10.2], [-40.2, 11.2]] as const) {
    block(timber, x, 1.5, z, 0.12, 3.0, 0.12)
    block(timber, x + 2.2, 1.5, z, 0.12, 3.0, 0.12)
    block('#d8d2c4', x + 1.1, 2.86, z, 2.3, 0.05, 0.05)
    for (let cloth = 0; cloth < 4; cloth++) {
      block(['#e8d27a', '#cfe2f3', '#f2a7c3', '#d9efb0'][cloth], x + 0.4 + cloth * 0.5, 2.45, z, 0.34, 0.72, 0.04)
    }
    block('#b06a4a', x + 1.5, 0.22, z + 0.35, 0.55, 0.44, 0.55)
    block('#8a5a3b', x + 1.5, 0.48, z + 0.35, 0.6, 0.1, 0.6)
  }

  // Footbridge over the water, with plank decking, pilings and open railings.
  // The festival fishing pier and its approach already own this stretch of
  // water, so the bridge is only built on the open water either side of them:
  // walkers cross the fishing ground on its own deck instead of a new one.
  const bridgeZ = (cityBridge.z0 + cityBridge.z1) / 2
  const bridgeWidth = cityBridge.z1 - cityBridge.z0
  const bridgeSpans = [[cityBridge.x0, festivalPier.x0], [festivalWalk.x1, cityBridge.x1]] as const
  for (const [spanX0, spanX1] of bridgeSpans) {
    const spanW = spanX1 - spanX0
    const spanX = (spanX0 + spanX1) / 2
    // Same deck height and plank palette as the fishing pier, so the two
    // surfaces meet flush instead of stepping at the seam.
    block('#9e6b48', spanX, -0.02, bridgeZ, spanW + 0.4, 0.16, bridgeWidth + 0.3)
    for (let x = spanX0 + 0.4; x < spanX1; x += 0.3) {
      block(Math.round(x * 10) % 2 ? '#c49868' : '#b28157', x, 0.057, bridgeZ, 0.28, 0.01, bridgeWidth - 0.2)
    }
    for (const z of [cityBridge.z0 + 0.1, cityBridge.z1 - 0.1]) {
      block('#c9b48b', spanX, 1.02, z, spanW, 0.1, 0.11)
      block('#8c6b51', spanX, 0.5, z, spanW, 0.09, 0.09)
      for (let x = spanX0 + 0.5; x <= spanX1 - 0.3; x += 1.35) {
        block(teal, x, 0.55, z, 0.1, 1.0, 0.1)
      }
    }
    for (let x = spanX0 + 1.6; x < spanX1; x += 4.2) {
      for (const z of [cityBridge.z0 + 0.35, cityBridge.z1 - 0.35]) {
        block('#6f5a48', x, -0.52, z, 0.3, 1.25, 0.3)
      }
    }
  }
  // Warm bridge lamps on alternating sides, outside the walking width.
  for (const [x, z] of [[-33.2, cityBridge.z0 - 0.12], [-17.2, cityBridge.z1 + 0.12]] as const) {
    block(teal, x, 1.55, z, 0.12, 1.15, 0.12)
    block(lit, x, 2.18, z, 0.26, 0.26, 0.26, windows)
  }

  // The festival gate is the one gate into the fishing walk: the old stone
  // "KHU PHỐ BÌNH MINH" arch beside it was removed so the entrance reads as
  // one structure instead of two stacked gates.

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
    // Reception desk by the door: clipboard, phone and a reading poster.
    block(timber, -69.7, 1.05, 28.9, 0.6, 0.1, 4.0)
    block('#8a5a3b', -69.7, 0.52, 28.9, 0.55, 1.04, 3.9)
    block('#f2e6cf', -69.4, 1.12, 28.9, 0.06, 0.32, 1.2)
    block('#cfe2f3', -69.4, 1.12, 27.6, 0.06, 0.5, 0.7)
    block('#f2e6cf', -63.35, 1.6, 25.4, 0.06, 1.2, 1.6)
    for (let paper = 0; paper < 3; paper++) {
      block(['#d9efb0', '#ffe3a8', '#cfe2f3'][paper], -63.31, 1.78 - paper * 0.32, 25.4, 0.03, 0.24, 0.9)
    }
    lamp(-68.2, 26.4, 3.1)
    lamp(-68.2, 30.8, 3.1)
    lamp(-75.6, 28.6, 3.1)

    // Dining hall (south-west): one long table, two benches, bowls, chopsticks
    // and a steaming pot of soup.
    block(timber, -76.6, 1.0, 23.2, 4.6, 0.12, 1.3)
    for (const z of [22.68, 23.72]) block('#8a5a3b', -76.6, 0.46, z, 4.4, 0.12, 0.36)
    for (const x of [-78.5, -74.7]) {
      for (const z of [22.85, 23.55]) block('#5d4029', x, 0.24, z, 0.16, 0.48, 0.16)
    }
    for (const [x, z, hex] of [[-78.0, 23.15, '#f4efe3'], [-77.3, 23.3, '#f2e6cf'], [-76.5, 23.1, '#f4efe3'],
      [-75.7, 23.3, '#f2e6cf'], [-75.0, 23.15, '#f4efe3']] as const) {
      block(hex, x, 1.1, z, 0.3, 0.1, 0.3)
      block('#d9a27c', x, 1.17, z, 0.24, 0.06, 0.24)
      block('#3c4148', x + 0.22, 1.13, z, 0.04, 0.03, 0.26)
    }
    block('#f2e6cf', -76.4, 1.11, 22.95, 0.9, 0.08, 0.62)
    block('#d9a27c', -76.4, 1.18, 22.95, 0.74, 0.08, 0.5)
    block('#9aa3a0', -78.9, 1.3, 23.2, 0.5, 0.34, 0.5)
    block('#f4efe3', -78.9, 1.48, 23.2, 0.26, 0.12, 0.26)
    block('#cfe2f3', -78.9, 1.7, 23.2, 0.18, 0.3, 0.18, windows)

    // Tai chi mat (north-west): painted mat, a chalkboard of poses, little
    // dumbbells and a boombox on a stool playing the tai-chi tape.
    block('#7fb8a8', -77.5, 0.02, 30.3, 5.2, 0.03, 3.6)
    block('#e2d4b8', -77.5, 0.026, 30.3, 4.8, 0.02, 3.2)
    block('#c98a55', -80.4, 0.6, 28.6, 0.5, 1.2, 0.4)
    block('#3c4148', -80.4, 1.28, 28.55, 0.62, 0.5, 0.05)
    block('#f2e6cf', -80.4, 1.28, 28.52, 0.5, 0.36, 0.02)
    for (const z of [29.4, 31.2]) {
      block('#3c4148', -74.9, 0.14, z, 0.14, 0.14, 0.14)
      block('#6d675e', -75.04, 0.16, z, 0.1, 0.1, 0.1)
      block('#6d675e', -74.76, 0.16, z, 0.1, 0.1, 0.1)
    }
    block('#5d4029', -80.6, 0.28, 31.8, 0.36, 0.56, 0.36)
    block('#2f3a44', -80.6, 0.66, 31.8, 0.78, 0.42, 0.3)
    block('#d3f65a', -80.6, 0.66, 31.64, 0.56, 0.26, 0.02)
    for (const side of [-1, 1]) block('#cfe2f3', -80.6 + side * 0.28, 0.66, 31.62, 0.2, 0.2, 0.02)

    // Tea and gossip corner (north-east): low table, four stools, a teapot, tiny
    // cups and a little radio.
    block('#a9704a', -66.3, 0.62, 31.6, 1.7, 0.1, 1.2)
    block('#8a5a3b', -66.3, 0.3, 31.6, 0.2, 0.6, 0.2)
    for (const [x, z] of [[-66.3, 30.72], [-66.3, 32.48], [-67.32, 31.6], [-65.28, 31.6]] as const) {
      block('#5d4029', x, 0.26, z, 0.34, 0.52, 0.34)
    }
    block('#f2e6cf', -66.9, 0.73, 31.6, 0.34, 0.12, 0.34)
    block('#d9a27c', -66.9, 0.84, 31.6, 0.2, 0.1, 0.2)
    for (const [x, z] of [[-66.1, 31.4], [-66.1, 31.84], [-65.72, 31.58]] as const) {
      block('#f4efe3', x, 0.73, z, 0.16, 0.1, 0.16)
    }
    block('#6d675e', -66.3, 0.86, 32.5, 0.52, 0.42, 0.24)
    block('#2f3a44', -66.3, 0.88, 32.37, 0.36, 0.26, 0.04)

    // Bà Sáu's bench in the south-east corner: where the bánh mì arrives.
    block('#a9704a', -66.4, 0.46, 24.2, 2.2, 0.12, 0.6)
    block('#a9704a', -66.4, 0.78, 24.47, 2.2, 0.44, 0.1)
    for (const side of [-1, 1]) block('#5d4029', -66.4 + side * 0.85, 0.22, 24.2, 0.14, 0.44, 0.5)

    // Potted plants and the bookshelf along the walls.
    for (const [x, z] of [[-70.4, 22.0], [-64.0, 32.2], [-68.8, 32.6]] as const) {
      block('#b06a4a', x, 0.24, z, 0.5, 0.48, 0.5)
      block(leafDark, x, 0.62, z, 0.7, 0.3, 0.7)
      block(leafLight, x, 0.82, z, 0.44, 0.18, 0.44)
    }
    block('#8a5a3b', -81.55, 1.1, 28.0, 0.4, 2.2, 4.0)
    for (let shelf = 0; shelf < 4; shelf++) {
      block('#a9704a', -81.5, 0.4 + shelf * 0.5, 28.0, 0.3, 0.08, 3.7)
      for (let book = 0; book < 8; book++) {
        block(['#d9efb0', '#f2a7c3', '#ffe08a', '#cfe2f3'][book % 4],
          -81.44, 0.55 + shelf * 0.5, 26.5 + book * 0.4, 0.14, 0.3, 0.18)
      }
    }

    // The elders: a noisy dining table, a tai chi class, a gossip ring, a tea
    // pourer, a fan-waver, a cheer leader and Bà Sáu waiting for her bánh mì.
    elder(-78.1, 22.9, 0.12, '#b76f8a', '#5a4a63', '#dcdcdc', '#d8a878', 'eat', 0.2, 2.4)
    elder(-77.0, 22.9, -0.05, '#5f8fc4', '#3c4148', '#e8e8e8', '#c98a55', 'eat', 1.6, 2.8)
    elder(-75.8, 23.5, Math.PI + 0.1, '#d97b5a', '#4b5f7d', '#dcdcdc', '#e8b98f', 'eat', 2.7, 2.2)
    elder(-77.9, 23.6, Math.PI - 0.12, '#cbe86b', '#3c4148', '#f0f0f0', '#d8a878', 'gossip', 0.9, 1.7)
    elder(-78.6, 30.0, Math.PI / 2, '#d3e6ef', '#3c3f6b', '#f3f3f3', '#e8b98f', 'tai-chi', 0.0, 1.1)
    elder(-77.4, 31.1, Math.PI / 2, '#f2c6a0', '#5f4a7a', '#dcdcdc', '#c98a55', 'tai-chi', 1.2, 1.1)
    elder(-76.4, 29.9, Math.PI / 2, '#a8d5c8', '#3c4148', '#e6e6e6', '#d8a878', 'tai-chi', 2.3, 1.1)
    elder(-75.1, 31.0, 0.25, '#e9a97c', '#2f4a6b', '#dcdcdc', '#e8b98f', 'squat', 0.6, 1.9)
    elder(-66.9, 30.9, 0, '#b7d7a8', '#4a3b5c', '#f0f0f0', '#c98a55', 'pour', 0.4, 1.5)
    elder(-67.4, 31.75, Math.PI / 2, '#f0b9c9', '#3c4148', '#dcdcdc', '#d8a878', 'gossip', 1.1, 1.4)
    elder(-65.3, 31.5, -Math.PI / 2, '#c9b6e4', '#5a4a63', '#e8e8e8', '#e8b98f', 'fan', 0.3, 1.3)
    elder(-66.4, 30.95, Math.PI, '#f2d38a', '#3c4148', '#dcdcdc', '#c98a55', 'cheer', 2.0, 3.3)
    elder(-70.9, 26.2, Math.PI / 2, '#a8c9a0', '#4b5f7d', '#e0e0e0', '#d8a878', 'gossip', 2.6, 1.2)
    person(-66.6, 24.2, '#b76f8a', '#5a4a63', Math.PI / 2, '#d8a878', '#dcdcdc')

    // One resident shoves a zimmer frame around the room, two more stroll and
    // one keeps looping between the desk and the bookshelves.
    const zimmer = walker(-72.6, 25.2, 31.0, '#e8d27a', '#3c4148', 0.3, 0.0)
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
    walker(-68.0, 22.6, 31.8, '#cbe86b', '#3c4148', 0.34, 0.9)
    walker(-64.3, 23.0, 31.4, '#cfe2f3', '#5a4a63', 0.28, 2.7)
    walker(-70.6, 23.2, 28.2, '#f2c6a0', '#3c4148', 0.32, 1.4)
  }

  // Chị bán chè pushes her cart along the street; Bin stretches his legs in
  // the yard south of the arena tiers, inside his interaction bounds.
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
      part('#303b49', 0, 0, streetHalfWidth * 2, 0.18, step)
      part('#526070', 0, 0.095, streetHalfWidth * 2 - 0.4, 0.012, step)
      for (const side of [-(streetHalfWidth - 0.18), streetHalfWidth - 0.18]) part('#fff4da', side, 0.1, 0.14, 0.012, step)
      const dash = Math.min(step, 1.45 - s % 4)
      if (dash > 0) part('#ffd478', 0, 0.11, 0.11, 0.012, dash, (dash - step) / 2)
      // Kerbs only where the street bends sharply: alternating lime and cream
      // blocks at both edges, so a corner reads before the chair reaches it
      // instead of every slab carrying the detail.
      const bend = Math.abs(turnDelta(a.yaw, b.yaw))
      if (bend > 0.16 && !rollAt(s) && !rollAt(s + step)) {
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
        for (const side of [-(streetHalfWidth - 0.22), streetHalfWidth - 0.22]) part('#4b5f6d', side, -0.5, 0.36, 0.65, step)
        railParts += 2
      }
      // Low lime guard rails on the elevated ribbon: tall enough to read as
      // an edge, low enough that the road, racers and city beyond stay in view.
      if (elevated) {
        for (const side of [-streetHalfWidth, streetHalfWidth]) {
          part('#253949', side, 0.23, 0.12, 0.28, step)
          // Shorter markers on the high spiral keep the horizon open.
          if (s % 4 < 2) part('#d3f65a', side, 0.36, 0.135, 0.05, step * (a.y > 18 ? 0.48 : 0.8))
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
    for (const rock of rockObstacles()) {
      for (const distance of [12, 8, 4]) {
        const at = rock.s - distance
        const mark = pointAt(at)
        const tilt = deckQuat(mark.yaw, pitchAt(at), rollAt(at))
        const off = new Vector3(rock.lat, 0.135, 0).applyRotationQuaternion(tilt)
        meshBlock('#ff7435', mark.x + off.x, mark.y + off.y, mark.z + off.z, 0.9, 0.025, 0.28, undefined, 'plain').rotationQuaternion = tilt
      }
    }
    // Coin pickups along the racing line; per-coin meshes so GP3 can hide collected ones.
    const coinCount = 50
    // One shared embossed disc geometry, matching the concentric wallet icon.
    const coinMat = paint('gp coin', '#ffcf48', 0.18)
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
    const template = Mesh.MergeMeshes([disc, rim, stamp], true)!
    template.material = coinMat
    template.isPickable = false
    const upright = Quaternion.RotationAxis(Vector3.Right(), Math.PI / 2)
    for (let i = 0; i < coinCount; i++) {
      const s = (length * i) / coinCount
      const p = pointAt(s)
      const orientation = deckQuat(p.yaw, pitchAt(s), rollAt(s))
      const lift = new Vector3(0, 0.48, 0).applyRotationQuaternion(orientation)
      const coin = i === 0 ? template : template.clone('gp coin')
      coin.position.set(p.x + lift.x, p.y + lift.y, p.z + lift.z)
      coin.rotationQuaternion = orientation.multiply(upright)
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

  // --- The square: paving, gateway, fountain, notice board and pergola ---
  const squareX = (citySquare.x0 + citySquare.x1) / 2
  const squareZ = (citySquare.z0 + citySquare.z1) / 2
  const squareW = citySquare.x1 - citySquare.x0
  const squareD = citySquare.z1 - citySquare.z0
  block('#dbcdb3', squareX, 0.004, squareZ, squareW, 0.008, squareD)
  block('#cdbfa4', squareX, 0.007, squareZ, squareW - 0.35, 0.004, squareD - 0.35)
  for (let z = citySquare.z0 + 0.7; z < citySquare.z1 - 0.2; z += 1.25) {
    block('#e4d8c2', squareX, 0.011, z, squareW - 0.5, 0.004, 0.07)
  }
  for (let x = citySquare.x0 + 0.7; x < citySquare.x1 - 0.2; x += 1.25) {
    block('#e4d8c2', x, 0.011, squareZ, 0.07, 0.004, squareD - 0.5)
  }

  // Gateway from the street: two stone piers facing the shops.
  for (const z of [cityProps.squareGate[0].z0 + 0.2, cityProps.squareGate[1].z0 + 0.2]) {
    block(stone, -53.95, 0.75, z, 0.34, 1.5, 0.34)
    block(ochre, -53.95, 1.72, z, 0.28, 0.5, 0.28)
  }

  // Fountain: a chunky stone basin with a tiered centre and a slim water jet.
  {
    const fx = -58.6
    const fz = 26.4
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

  // (The square pergola that stood here was removed so the entrance
  // path from the street to the arena gate runs straight.)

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

  // --- Open plaza: the old garden site, opened up to the square ---
  // The garden, its hedges and the residents' painted loop are gone. In
  // their place is a plain paved terrace under the sky ribbon: benches
  // facing the track overhead and flower planters along the back lane.
  // (The race arena itself stands on the seaside land, below.)
  {
    const plazaX = (cityGarden.x0 + cityGarden.x1) / 2
    const plazaZ = (cityGarden.z0 + cityGarden.z1) / 2
    const plazaW = cityGarden.x1 - cityGarden.x0
    const plazaD = cityGarden.z1 - cityGarden.z0
    block('#d9c9a8', plazaX, 0.004, plazaZ, plazaW, 0.008, plazaD)
    block('#cbb894', plazaX, 0.008, plazaZ, plazaW - 0.3, 0.006, plazaD - 0.3)
    // Paved apron strips where the lawn used to run.
    for (const z of [cityGarden.z0 + 1.2, plazaZ, cityGarden.z1 - 1.2]) {
      block('#e2d4b8', plazaX, 0.012, z, plazaW - 0.6, 0.005, 0.7)
    }
    // Benches angled up toward the ribbon, and flower planters at the edges.
    for (const [bx, bz] of [[-60.5, 16], [-56.5, 19], [-61, 20.5], [-55.5, 14.5]] as const) {
      block('#a9704a', bx, 0.42, bz, 1.8, 0.13, 0.55)
      block('#a9704a', bx, 0.8, bz - 0.28, 1.8, 0.5, 0.1)
      for (const side of [-1, 1]) block('#5d4029', bx + side * 0.7, 0.2, bz, 0.14, 0.4, 0.45)
    }
    for (const [x, z, tint] of [
      [-62.3, 13.8, '#f2957f'], [-54.2, 13.8, '#ffe08a'], [-62.3, 21.2, '#f2a7c3'], [-54.2, 21.2, '#d9efb0'],
      [-60.5, 13.4, '#ffe08a'], [-56.5, 21.4, '#f2957f'],
    ] as const) {
      block('#8a5a3b', x, 0.18, z, 0.7, 0.36, 0.7)
      block(leafMid, x, 0.48, z, 0.6, 0.3, 0.6)
      block(tint, x, 0.72, z, 0.4, 0.2, 0.4)
    }
  }

  // Finish-line scoreboard, read from the stadium side.
  {
    const board = cityProps.scoreboard
    const x = (board.x0 + board.x1) / 2
    const z = (board.z0 + board.z1) / 2
    block('#6b4b32', x, 0.7, z, board.x1 - board.x0, 1.4, 0.12)
    block('#f2e6cf', x, 0.92, z + 0.08, board.x1 - board.x0 - 0.14, 0.9, 0.02)
    signs.push(gymSign(scene, geometry, 'BẢNG ĐIỂM', '#d9efb0', x, 1.62, z + 0.09, 2.3, 0.34, 0))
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
  staticWheelchair(-62, 51, '#d97b5a', Math.PI / 2)
  staticWheelchair(-62, 53.5, '#5f8fc4', Math.PI / 2)
  staticWheelchair(-62, 56, '#b76f8a', Math.PI / 2)

  // A resident out for some sun in the square, waving.
  {
    const x = -60.0
    const z = 24.6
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

  // --- North park behind the nursing home ---
  {
    const yardX = (cityNorthYard.x0 + cityNorthYard.x1) / 2
    const yardZ = (cityNorthYard.z0 + cityNorthYard.z1) / 2
    const yardW = cityNorthYard.x1 - cityNorthYard.x0
    const yardD = cityNorthYard.z1 - cityNorthYard.z0
    block('#7fa862', yardX, 0.006, yardZ, yardW, 0.012, yardD)
    block('#8fb872', yardX, 0.01, yardZ, yardW - 0.4, 0.008, yardD - 0.4)
    // (The park path, flower beds and pavilion that stood here were
    // cleared when the race arena moved onto this land.)
    // A low pond with a stone rim in the north-west corner.
    block('#8f8375', -74.5, 0.12, 40.5, 5.2, 0.24, 3.6)
    block(water, -74.5, 0.2, 40.5, 4.8, 0.06, 3.2)
    block('#bfe9ef', -74.5, 0.24, 40.5, 4.4, 0.02, 2.8)
    for (const [x, z] of [[-76.6, 39.1], [-72.4, 39.1], [-76.6, 41.9], [-72.4, 41.9]] as const) {
      block('#a99a80', x, 0.2, z, 0.5, 0.4, 0.5)
    }
  }

  // --- Oval race arena using the full seaside plot ---
  // The plot between the nursing home and the grocery runs down to the
  // shoreline, so the bowl is an oval that uses that extra coastal depth:
  // it stretches from the main-street gate to the sea edge. A stone
  // foundation carries a dark oval floor with painted rings and a lit rim,
  // three tier rings with crowd, a dome canopy over the west tiers on
  // columns, floodlights, an open sea-facing north stand, and a shoreline
  // esplanade behind it. The main gate stays square-on to the main street;
  // the final approach enters through the east gap and rejoins the grid.
  // The whole yard is the race stop.
  {
    const arenaX = -55
    const arenaZ = 55
    const arenaRX = 18.4
    const arenaRZ = 22
    const floorRX = 14.2
    const floorRZ = 17.8
    const ellipseX = (th: number, rx: number) => arenaX + Math.cos(th) * rx
    const ellipseZ = (th: number, rz: number) => arenaZ + Math.sin(th) * rz
    const ellipseYaw = (th: number, rx: number, rz: number) => Math.atan2(-rz * Math.cos(th), -rx * Math.sin(th))
    const px = (cityPlayground.x0 + cityPlayground.x1) / 2
    const pz = (cityPlayground.z0 + cityPlayground.z1) / 2
    const pw = cityPlayground.x1 - cityPlayground.x0
    const pd = cityPlayground.z1 - cityPlayground.z0
    block('#cbb894', px, -0.04, pz, pw, 0.02, pd)

    // Entrance path on foot: a wide paved strip running straight north
    // from the main street (square-on, at the old apartment frontage)
    // through the main gate on the arena's south side — turn 90 degrees
    // left off the bridge-to-nursing-home street and walk straight in.
    // Direction signs beside the path show the way in.
    {
      block('#d9c9a8', -55, 0.02, 32.6, 5, 0.015, 9.2)
      block('#cbb894', -55, 0.028, 32.6, 4.4, 0.008, 8.8)
    }

    const foundation = CreateCylinder('arena foundation', { diameter: arenaRX * 2, height: 2.6, tessellation: 48 }, scene)
    foundation.scaling.z = arenaRZ / arenaRX
    foundation.position.set(arenaX, -1.35, arenaZ)
    foundation.material = paint('arena foundation', '#8f8375')
    foundation.isPickable = false
    const bowlFloor = CreateCylinder('arena floor', { diameter: floorRX * 2, height: 0.18, tessellation: 48 }, scene)
    bowlFloor.scaling.z = floorRZ / floorRX
    bowlFloor.position.set(arenaX, -0.07, arenaZ)
    bowlFloor.material = paint('arena floor', '#3d434b')
    bowlFloor.isPickable = false

    // Painted rings on the oval floor: centre circle and an outer ring.
    for (const [ringRX, segLen] of [[3.4, 1.1], [10.8, 1.9]] as const) {
      const ringRZ = ringRX * (floorRZ / floorRX)
      for (let seg = 0; seg < 24; seg++) {
        const th = (seg / 24) * Math.PI * 2
        const tick = meshBlock('#f4efe3', ellipseX(th, ringRX), 0.05, ellipseZ(th, ringRZ), segLen, 0.02, 0.18)
        tick.rotation.y = ellipseYaw(th, ringRX, ringRZ)
      }
    }

    // Low rim wall with a glowing light on every segment (skipped where
    // the race lines and the main gate pass through): east arrival gap,
    // north departure gap and the south gate.
    const inGap = (deg: number) =>
      (deg >= 250 && deg <= 290) || (deg >= 60 && deg <= 95) || deg <= 20 || deg >= 340
    for (let seg = 0; seg < 36; seg++) {
      const deg = seg * 10
      if (inGap(deg)) continue
      const th = (deg * Math.PI) / 180
      const wx = ellipseX(th, 15)
      const wz = ellipseZ(th, 18.5)
      const wall = meshBlock('#6d675e', wx, 0.3, wz, 2.1, 0.6, 0.5)
      wall.rotation.y = ellipseYaw(th, 15, 18.5)
      block('#ffe3a8', wx, 0.7, wz, 0.3, 0.22, 0.3, windows)
    }

    // Three concentric oval tier rings with gaps for the race lines and gate.
    const tierRings = [
      { rx: 15.4, rz: 18.9, h: 0.55 },
      { rx: 16.6, rz: 20.1, h: 1.1 },
      { rx: 17.8, rz: 21.3, h: 1.65 },
    ]
    for (const { rx, rz, h } of tierRings) {
      for (let seg = 0; seg < 36; seg++) {
        const deg = seg * 10
        if (inGap(deg)) continue
        const th0 = (deg * Math.PI) / 180
        const th1 = ((deg + 10) * Math.PI) / 180
        const segLen = Math.hypot(
          ellipseX(th1, rx) - ellipseX(th0, rx),
          ellipseZ(th1, rz) - ellipseZ(th0, rz),
        ) * 0.94
        const thm = ((deg + 5) * Math.PI) / 180
        const tier = meshBlock('#b8a888', ellipseX(thm, rx), h / 2, ellipseZ(thm, rz), segLen, h, 1.3)
        tier.rotation.y = ellipseYaw(thm, rx, rz)
      }
    }

    // Crowd on the tiers, facing the bowl centre.
    const crowdShirts = ['#d97b5a', '#5f8fc4', '#b76f8a', '#cbe86b', '#e8a7b8', '#8fd0c0', '#e6c08b', '#a8c9a0']
    for (let n = 0; n < 22; n++) {
      const deg = (n * 47) % 360
      if (inGap(deg)) continue
      const th = (deg * Math.PI) / 180
      const tier = tierRings[n % 3]
      const figure = person(ellipseX(th, tier.rx), ellipseZ(th, tier.rz),
        crowdShirts[n % crowdShirts.length], '#3c4148', Math.atan2(-Math.cos(th) * tier.rx, -Math.sin(th) * tier.rz))
      figure.position.y = tier.h
    }

    // Each four-panel bay lands on one of the five collision columns.
    const roofY = (i: number) => 7.7 + 0.8 * Math.sin(i * Math.PI / 16)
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
      panel('#9fc6bd', 18.9, 22.5, 0, 0.24, 3.6)
      panel(teal, 17.25, 20.85, 0.18, 0.32, 0.3)
      if (i % 2 === 0) panel('#ffe3aa', 17.22, 20.82, 0.39, 0.11, 0.2, true)
    }
    // Stadium name on the open north rim, read from inside the bowl against
    // the sea; board and posts sit west of the departing race ribbon.
    for (const side of [-1, 1]) block('#6d675e', arenaX - 2 + side * 4, 2.6, 74.8, 0.32, 5.2, 0.32)
    for (const facing of [-1, 1]) {
      const board = gymSign(scene, geometry, 'SÂN ĐUA XE LĂN BÌNH MINH', '#ffe6b8', arenaX - 2, 5.4, 74.6 + facing * 0.02, 8, 0.9, facing < 0 ? Math.PI : 0)
      board.material!.backFaceCulling = true
      signs.push(board)
    }

    // Floodlight masts clear of the west canopy roof, on the west and
    // south-east aprons; the sea-facing north and the race exit stay open.
    for (const deg of [150, 210, 300, 315]) {
      const th = (deg * Math.PI) / 180
      const lx = ellipseX(th, 21.7)
      const lz = ellipseZ(th, 24.7)
      block('#6d675e', lx, 4, lz, 0.24, 8, 0.24)
      const nx = -Math.cos(th) * 21.7
      const nz = -Math.sin(th) * 24.7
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

    // Shoreline esplanade behind the open north stand: a pale stone band at
    // the sea edge, lamps and the sea-view benches added in cityProps.
    block('#d9c9a8', -55, 0.025, 76.3, 33, 0.012, 2.1)
    for (const x of [-70, -55, -40]) {
      block(teal, x, 1.55, 77.1, 0.14, 3.1, 0.14)
      block(lit, x, 2.98, 77.1, 0.3, 0.3, 0.3, windows)
    }

    // Main gate on the south side, square-on to the main street: two
    // posts and a lintel with the race banner facing the street and
    // facing into the bowl.
    const [gateA, gateB] = cityProps.playgroundGate
    const gateX = (gateA.x0 + gateB.x1) / 2
    const gateZ = (gateA.z0 + gateA.z1) / 2
    for (const post of [gateA, gateB]) {
      const gx = (post.x0 + post.x1) / 2
      block(teal, gx, 2.1, gateZ, 0.22, 4.2, 0.22)
      block('#e8e2d2', gx, 4.26, gateZ, 0.4, 0.16, 0.4)
    }
    block(ochre, gateX, 4.2, gateZ, gateB.x1 - gateA.x0 + 0.4, 0.22, 0.26)
    signs.push(gymSign(scene, geometry, 'ĐƯỜNG ĐUA XE LĂN', '#ffe6b8', gateX, 4.5, gateZ - 0.18, 4.6, 0.6, Math.PI))
    signs.push(gymSign(scene, geometry, 'ĐƯỜNG ĐUA XE LĂN', '#ffe6b8', gateX, 4.5, gateZ + 0.18, 4.6, 0.6, 0))

    // Prize board by the scoreboard, on two posts with a little roof.
    {
      const bx = -57
      const bz = 47.5
      for (const side of [-1, 1]) block('#6b4b32', bx + side * 1.1, 0.95, bz, 0.16, 1.9, 0.16)
      block('#8a5a3b', bx, 1.35, bz, 2.6, 1.3, 0.1)
      signs.push(gymSign(scene, geometry, 'BẢNG GIẢI THƯỞNG GP', '#d3f65a', bx, 1.62, bz + 0.08, 2.4, 0.6, 0))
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

  // --- Dynamic racers: the player and two residents race the Grand Prix loop ---
  const materials = new Map<string, StandardMaterial>()
  const racerMat = (hex: string, glow = 0) => {
    const key = glow ? `${hex}|${glow}` : hex
    let material = materials.get(key)
    if (!material) {
      material = paint(`racer ${key}`, hex, glow)
      materials.set(key, material)
    }
    return material
  }
  // Soft radial contact shadow keeps the chair planted on the deck instead of
  // floating over it; it pitches with the deck because it rides the root.
  const racerShadowMat = paint('racer shadow', '#000000')
  {
    const texture = new DynamicTexture('racer shadow texture', { width: 64, height: 64 }, scene, true)
    const ctx = texture.getContext()
    const gradient = ctx.createRadialGradient(32, 32, 3, 32, 32, 31)
    gradient.addColorStop(0, 'rgba(4,10,20,0.62)')
    gradient.addColorStop(0.55, 'rgba(4,10,20,0.4)')
    gradient.addColorStop(1, 'rgba(4,10,20,0)')
    ctx.fillStyle = gradient
    ctx.fillRect(0, 0, 64, 64)
    texture.hasAlpha = true
    texture.update()
    racerShadowMat.diffuseTexture = texture
    racerShadowMat.useAlphaFromDiffuseTexture = true
  }
  // Player-only lime ring on the deck under the chair (alpha, emissive) so
  // "which one is me" reads at a glance even in a pack.
  const racerRingMat = paint('racer player ring', '#d3f65a', 0.5)
  racerRingMat.alpha = 0.5
  racerRingMat.backFaceCulling = false
  // Shared vertex-color material for baked racer character parts (torso, head, legs).
  const racerCharMat = new StandardMaterial('racer char mat', scene)
  racerCharMat.diffuseColor = Color3.White()
  racerCharMat.emissiveColor = new Color3(0.22, 0.22, 0.22)
  racerCharMat.specularColor = Color3.Black()

  // Forma 3D racer models (sport wheelchair frame, spoked wheel, elder headgear/scarf) + fallbacks.
  let racerTemplates: RacerModelTemplates = createProceduralRacerModels(scene)

  // Rolling wheels per racer, spun in stepDrive from the distance driven so the
  // chair reads as a wheelchair in motion from the chase camera.
  const racerWheels: TransformNode[][] = []
  const rigs: { torso: TransformNode; shoulders: TransformNode[]; elbows: TransformNode[] }[] = []
  type RacerVisualSlots = {
    root: TransformNode
    torso: TransformNode
    chairSlot: TransformNode
    wheelSlots: TransformNode[]
    charSlot: TransformNode
    legsSlot: TransformNode
    hatSlot: TransformNode
    scarfSlot: TransformNode
    sleeveMeshes: Mesh[]
    skinMeshes: Mesh[]
    look: RacerLook
    isPlayer: boolean
  }
  const racerSlots: RacerVisualSlots[] = []

  function disposeSlotChildren(slot: TransformNode) {
    for (const child of slot.getChildMeshes()) child.dispose()
    for (const child of slot.getChildTransformNodes()) child.dispose()
  }

  function mountRacerFormaPart(
    key: RacerModelKey,
    parent: TransformNode,
    teamMat: StandardMaterial,
    teamMeshName?: string,
  ) {
    const tpl = racerTemplates[key]
    const base = tpl.base.clone(`${key}_base`)
    base.parent = parent
    base.setEnabled(true)
    base.isPickable = false
    if (tpl.team) {
      const team = tpl.team.clone(teamMeshName ?? `${key}_team`)
      team.name = teamMeshName ?? `${key}_team`
      team.parent = parent
      team.material = teamMat
      team.setEnabled(true)
      team.isPickable = false
    }
  }

  function populateRacerVisuals(slot: RacerVisualSlots) {
    const { look } = slot
    const teamMat = racerMat(look.jersey, 0.2)
    const skinMat = racerMat(look.skin)

    // 1) Sport wheelchair frame
    disposeSlotChildren(slot.chairSlot)
    mountRacerFormaPart('chairFrame', slot.chairSlot, teamMat)

    // 2) Twin spoked racing wheels (keep team mesh named 'push rim' for tests)
    for (let w = 0; w < slot.wheelSlots.length; w++) {
      disposeSlotChildren(slot.wheelSlots[w])
      mountRacerFormaPart('chairWheel', slot.wheelSlots[w], teamMat, 'push rim')
    }

    // 3) Baked character torso, head, and seated legs
    disposeSlotChildren(slot.charSlot)
    disposeSlotChildren(slot.legsSlot)
    const charMeshes = buildRacerCharacterMeshes(scene, `${look.number}_${slot.isPlayer ? 'p' : 'e'}`, look, racerCharMat)
    charMeshes.torsoMesh.parent = slot.charSlot
    charMeshes.headMesh.parent = slot.charSlot
    charMeshes.legsMesh.parent = slot.legsSlot

    // 4) Forma headgear & scarf
    disposeSlotChildren(slot.hatSlot)
    if (look.headgear !== 'none') {
      mountRacerFormaPart(look.headgear, slot.hatSlot, teamMat)
    }
    disposeSlotChildren(slot.scarfSlot)
    if (look.scarf) {
      mountRacerFormaPart('elderScarf', slot.scarfSlot, teamMat)
    }

    // 5) Articulated arm sleeves & forearms
    for (const m of slot.sleeveMeshes) m.material = teamMat
    for (const m of slot.skinMeshes) m.material = skinMat
  }

  function makeRacer(profile: (typeof RACER_PROFILES)[number]) {
    const isPlayer = profile.index === 0
    const look: RacerLook = isPlayer
      ? lookFromAppearance(undefined, profile.jersey, profile.ink)
      : (ELDER_LOOKS[profile.id] ?? lookFromAppearance(undefined, profile.jersey, profile.ink))
    const root = new TransformNode(`wheelchair racer ${profile.number}`, scene)
    const shadow = CreateGround('racer shadow', { width: 1.32, height: 1.62 }, scene)
    shadow.position.y = 0.026
    shadow.material = racerShadowMat
    shadow.isPickable = false
    shadow.parent = root

    const chairSlot = new TransformNode(`racer ${profile.number} chair`, scene)
    chairSlot.parent = root

    // Twin cambered spoked racing wheels (~8 deg athletic inward tilt at top).
    const wheels: TransformNode[] = []
    const wheelSlots: TransformNode[] = []
    for (const side of [-1, 1]) {
      const camber = new TransformNode(`racer ${profile.number} camber`, scene)
      camber.parent = root
      camber.position.set(side * 0.34, 0.33, -0.02)
      camber.rotation.z = -side * 0.14
      const spin = new TransformNode(`racer ${profile.number} wheel`, scene)
      spin.parent = camber
      const holder = new TransformNode(`racer ${profile.number} wheel holder`, scene)
      holder.parent = spin
      if (side < 0) holder.rotation.y = Math.PI
      wheels.push(spin)
      wheelSlots.push(holder)
    }
    racerWheels.push(wheels)

    const legsSlot = new TransformNode(`racer ${profile.number} legs`, scene)
    legsSlot.parent = root

    const torso = new TransformNode('racer torso', scene)
    torso.parent = root
    torso.position.set(0, 0.58, 0.03)
    const shoulders: TransformNode[] = []
    const elbows: TransformNode[] = []
    rigs.push({ torso, shoulders, elbows })

    const charSlot = new TransformNode(`racer ${profile.number} char`, scene)
    charSlot.parent = torso

    const hatSlot = new TransformNode(`racer ${profile.number} hat`, scene)
    hatSlot.parent = torso
    hatSlot.position.set(0, 0.72, 0.05)

    const scarfSlot = new TransformNode(`racer ${profile.number} scarf`, scene)
    scarfSlot.parent = torso
    scarfSlot.position.set(0, 0.41, 0.04)

    const sleeveMeshes: Mesh[] = []
    const skinMeshes: Mesh[] = []
    const gloveMat = racerMat('#253447')
    for (const side of [-1, 1]) {
      const shoulder = new TransformNode('shoulder', scene)
      shoulder.parent = torso
      shoulder.position.set(side * 0.285, 0.32, 0)
      shoulders.push(shoulder)
      const cap = geometry.box('racer shoulder cap', -side * 0.03, 0.01, 0, 0.11, 0.11, 0.12, racerMat(look.jersey, 0.2))
      cap.parent = shoulder
      const upper = geometry.box('racer upper arm', 0, -0.115, 0, 0.095, 0.23, 0.105, racerMat(look.jersey, 0.2))
      upper.parent = shoulder
      sleeveMeshes.push(cap, upper)
      const elbow = new TransformNode('elbow', scene)
      elbow.parent = shoulder
      elbow.position.y = -0.23
      elbows.push(elbow)
      const fore = geometry.box('racer forearm', 0, -0.11, 0, 0.08, 0.22, 0.085, racerMat(look.skin))
      fore.parent = elbow
      skinMeshes.push(fore)
      const glove = geometry.box('racer glove', 0, -0.22, 0, 0.095, 0.085, 0.095, gloveMat)
      glove.parent = elbow
    }

    if (isPlayer) {
      // Sleek circular ground ring under the player's chair (replaces old ski bars).
      const ring = CreateTorus('racer player ring', { diameter: 1.22, thickness: 0.032, tessellation: 20 }, scene)
      ring.parent = root
      ring.position.y = 0.035
      ring.scaling.y = 0.2
      ring.material = racerRingMat
      ring.isPickable = false
    }

    const slot: RacerVisualSlots = {
      root,
      torso,
      chairSlot,
      wheelSlots,
      charSlot,
      legsSlot,
      hatSlot,
      scarfSlot,
      sleeveMeshes,
      skinMeshes,
      look,
      isPlayer,
    }
    racerSlots.push(slot)
    populateRacerVisuals(slot)

    root.scaling.setAll(1.12)
    extra.push(...root.getChildMeshes() as Mesh[])
    return root
  }
  const racers = RACER_PROFILES.map((p) => makeRacer(p))
  const raceRoot = new TransformNode('race props root', scene)

  // Forma 3D race models (thermos, shuttlecock, mango peel, kite, bell, pouch,
  // lantern, tailwind strip, podium, chair shop parts, and obstacle) + fallbacks.
  let raceTemplates: KartModelTemplates = createProceduralRaceModels(scene)
  const raceModelsAbort = new AbortController()
  scene.onDisposeObservable.addOnce(() => raceModelsAbort.abort())

  // Carve spark ring around the player's shadow (blue -> orange -> pink).
  const carveRingMat = paint('carve spark ring', '#42b8ff', 0.7)
  carveRingMat.alpha = 0.72
  carveRingMat.backFaceCulling = false
  const carveRingMesh = CreateTorus('carve spark ring', { diameter: 1.56, thickness: 0.06, tessellation: 18 }, scene)
  carveRingMesh.parent = racers[0]
  carveRingMesh.position.y = 0.045
  carveRingMesh.scaling.y = 0.25
  carveRingMesh.material = carveRingMat
  carveRingMesh.isPickable = false
  carveRingMesh.setEnabled(false)

  // Translucent ghost chair for Time Trial (uses cloned racing wheelchair silhouette).
  const ghostRoot = new TransformNode('wheelchair ghost', scene)
  ghostRoot.parent = raceRoot
  const ghostMat = paint('wheelchair ghost mat', '#9fe8ff', 0.5)
  ghostMat.alpha = 0.42
  ghostMat.backFaceCulling = false
  function rebuildGhostVisuals() {
    disposeSlotChildren(ghostRoot)
    const fBase = racerTemplates.chairFrame.base.clone('ghost_frame')
    fBase.parent = ghostRoot
    fBase.material = ghostMat
    fBase.setEnabled(true)
    for (const side of [-1, 1]) {
      const wBase = racerTemplates.chairWheel.base.clone('ghost_wheel')
      wBase.parent = ghostRoot
      wBase.position.set(side * 0.34, 0.33, -0.02)
      wBase.rotation.z = -side * 0.14
      if (side < 0) wBase.rotation.y = Math.PI
      wBase.material = ghostMat
      wBase.setEnabled(true)
    }
    const gBody = geometry.box('ghost body', 0, 0.78, 0.04, 0.38, 0.4, 0.24, ghostMat)
    gBody.parent = ghostRoot
    gBody.isPickable = false
    const gHead = geometry.box('ghost head', 0, 1.15, 0.06, 0.28, 0.28, 0.26, ghostMat)
    gHead.parent = ghostRoot
    gHead.isPickable = false
  }
  rebuildGhostVisuals()
  ghostRoot.setEnabled(false)

  // Equipped chair shop part nodes (arrays so dual-wheel parts like rimGold mount on both wheels).
  const playerPartNodes = new Map<ChairPartId, Mesh[]>()
  let activeEquippedParts: ChairPartId[] = []
  let playerKiteMesh: Mesh | null = null
  let podiumMesh: Mesh | null = null
  const stripMeshes: Mesh[] = []
  const obstacleMeshes: Mesh[] = []

  // Track features & item pools.
  const gpLength = trackLength()
  const gpRocks = rockObstacles()
  const gpStrips = tailwindStrips()
  const gpTricks = trickZones()
  const baseLanternRows = lanternRows()
  const gpShortcut = seabedShortcutRange()
  const allLanternSlots: { s: number; lat: number; extraNight: boolean; respawnAt: number; mesh: Mesh | null }[] = []
  for (const row of baseLanternRows) {
    for (const lat of row.lats) allLanternSlots.push({ s: row.s, lat, extraNight: false, respawnAt: 0, mesh: null })
  }
  // Extra night lantern rows for Cup Race 2 ("Lantern night").
  for (const extraS of [gpLength * (145 / 749.27), gpLength * (455 / 749.27)]) {
    for (const lat of [-1.55, 0, 1.55]) allLanternSlots.push({ s: extraS, lat, extraNight: true, respawnAt: 0, mesh: null })
  }

  const shuttlePool: { active: boolean; owner: number; s: number; lat: number; life: number; mesh: Mesh | null }[] =
    Array.from({ length: 6 }, () => ({ active: false, owner: 0, s: 0, lat: 0, life: 0, mesh: null }))
  const peelPool: { active: boolean; owner: number; s: number; lat: number; safeUntil: number; life: number; mesh: Mesh | null }[] =
    Array.from({ length: 8 }, () => ({ active: false, owner: 0, s: 0, lat: 0, safeUntil: 0, life: 0, mesh: null }))

  function applyEquippedParts(ids: readonly ChairPartId[]) {
    activeEquippedParts = [...ids]
    const equipped = new Set(ids)
    for (const [partId, meshes] of playerPartNodes) {
      const on = equipped.has(partId)
      for (const mesh of meshes) mesh.setEnabled(on)
    }
  }

  function rebuildRaceModelProps() {
    const clonePart = (key: KartModelKey, name: string): Mesh => {
      const m = raceTemplates[key].clone(name)
      m.isPickable = false
      return m
    }
    // Rebuild Forma 3D road obstacles flush on the deck.
    for (const m of obstacleMeshes) m.dispose()
    obstacleMeshes.length = 0
    for (let i = 0; i < gpRocks.length; i++) {
      const rock = gpRocks[i]
      const p = pointAt(rock.s)
      const quat = Quaternion.RotationAxis(Vector3.Up(), p.yaw)
        .multiply(Quaternion.RotationAxis(Vector3.Right(), -pitchAt(rock.s)))
        .multiply(Quaternion.RotationAxis(alongDeck, rollAt(rock.s)))
      const off = new Vector3(rock.lat, 0.09, 0).applyRotationQuaternion(quat)
      const mesh = clonePart('obstacle', `race obstacle ${i}`)
      mesh.parent = raceRoot
      mesh.position.set(p.x + off.x, p.y + off.y, p.z + off.z)
      mesh.rotationQuaternion = quat
      mesh.setEnabled(true)
      obstacleMeshes.push(mesh)
    }

    // Rebuild static tailwind strip visuals (scaled for wider 4.8 m road).
    for (const m of stripMeshes) m.dispose()
    stripMeshes.length = 0
    for (let i = 0; i < gpStrips.length; i++) {
      const st = gpStrips[i]
      const sample = pointAt(st.s)
      const mesh = clonePart('tailwindStrip', `tailwind strip ${i}`)
      mesh.parent = raceRoot
      mesh.position.set(sample.x + Math.cos(sample.yaw) * st.lat, sample.y + 0.1, sample.z - Math.sin(sample.yaw) * st.lat)
      mesh.rotation.set(-pitchAt(st.s), sample.yaw, 0)
      mesh.scaling.set(1.45, 1.0, 4.2)
      mesh.setEnabled(true)
      stripMeshes.push(mesh)
    }

    for (const slot of allLanternSlots) {
      slot.mesh?.dispose()
      const sample = pointAt(slot.s)
      const roll = rollAt(slot.s)
      const across = slot.lat * Math.cos(roll)
      const m = clonePart('giftLantern', 'gift lantern')
      m.parent = raceRoot
      m.position.set(sample.x + Math.cos(sample.yaw) * across, sample.y + 0.85 + slot.lat * Math.sin(roll), sample.z - Math.sin(sample.yaw) * across)
      m.scaling.setAll(0.82)
      m.setEnabled(false)
      slot.mesh = m
    }

    podiumMesh?.dispose()
    podiumMesh = clonePart('podium', 'arena podium')
    podiumMesh.parent = raceRoot
    podiumMesh.position.set(ARENA.x, ARENA.floorTop, ARENA.z)
    podiumMesh.scaling.setAll(1.65)
    podiumMesh.setEnabled(false)

    playerKiteMesh?.dispose()
    playerKiteMesh = clonePart('kiteTow', 'player kite tow')
    playerKiteMesh.parent = racers[0]
    playerKiteMesh.position.set(0, 2.35, 1.2)
    playerKiteMesh.scaling.setAll(0.95)
    playerKiteMesh.setEnabled(false)

    for (const meshes of playerPartNodes.values()) {
      for (const m of meshes) m.dispose()
    }
    playerPartNodes.clear()
    const rimLeft = clonePart('rimGold', 'part rimGold L')
    rimLeft.parent = racerWheels[0][0]
    rimLeft.position.set(-0.07, 0, 0)
    rimLeft.setEnabled(false)
    const rimRight = clonePart('rimGold', 'part rimGold R')
    rimRight.parent = racerWheels[0][1]
    rimRight.position.set(0.07, 0, 0)
    rimRight.setEnabled(false)
    playerPartNodes.set('rimGold', [rimLeft, rimRight])

    const cushionAttach = clonePart('cushionLotus', 'part cushionLotus')
    cushionAttach.parent = racers[0]
    cushionAttach.position.set(0, 0.56, -0.02)
    cushionAttach.setEnabled(false)
    playerPartNodes.set('cushionLotus', [cushionAttach])

    const flagAttach = clonePart('flagBinhMinh', 'part flagBinhMinh')
    flagAttach.parent = racers[0]
    flagAttach.position.set(-0.22, 0.86, -0.26)
    flagAttach.rotation.y = Math.PI / 2
    flagAttach.setEnabled(false)
    playerPartNodes.set('flagBinhMinh', [flagAttach])

    const bellAttach = clonePart('bellBrass', 'part bellBrass')
    bellAttach.parent = racers[0]
    bellAttach.position.set(0.24, 0.56, 0.30)
    bellAttach.setEnabled(false)
    playerPartNodes.set('bellBrass', [bellAttach])

    applyEquippedParts(activeEquippedParts)

    for (const s of shuttlePool) {
      s.mesh?.dispose()
      s.mesh = clonePart('shuttlecock', 'active shuttlecock')
      s.mesh.parent = raceRoot
      s.mesh.scaling.setAll(0.8)
      s.mesh.setEnabled(false)
    }
    for (const p of peelPool) {
      p.mesh?.dispose()
      p.mesh = clonePart('mangoPeel', 'active mango peel')
      p.mesh.parent = raceRoot
      p.mesh.scaling.setAll(0.85)
      p.mesh.setEnabled(false)
    }
  }
  rebuildRaceModelProps()
  // Draw the procedural racers first so GLB parsing cannot hold up scene readiness.
  scene.onAfterRenderObservable.addOnce(() => {
    void loadRaceModels(scene, raceModelsAbort.signal).then(({ templates, source }) => {
      if (scene.isDisposed || source !== 'forma') return
      raceTemplates = templates
      rebuildRaceModelProps()
    }).catch(() => {})
    void loadRacerModels(scene, raceModelsAbort.signal).then(({ templates, source }) => {
      if (scene.isDisposed || source !== 'forma') return
      racerTemplates = templates
      for (const slot of racerSlots) populateRacerVisuals(slot)
      rebuildGhostVisuals()
    }).catch(() => {})
  })

  // Race state.
  let raceMode: RaceMode = 'quick'
  let paceClass: PaceClass = 'brisk'
  let laps = 1
  let raceDistance = laps * gpLength
  let extraLanternRace = false
  let classicEdge = false
  let steadyHands = false
  let podiumEnabled = false
  let ghostSamples: readonly [number, number][] | null = null
  let recordedGhost: [number, number][] = []
  let nextGhostAt = 0
  let raceSeed = 73129

  const drive = RACER_PROFILES.map((p) => ({
    total: 0,
    lat: 0,
    speed: 0,
    stuck: false,
    visYaw: 0,
    yawTrack: 0,
    xuCount: 0,
    boostUntil: 0,
    wobbleUntil: 0,
    wobbleCooldownUntil: 0,
    kiteUntil: 0,
    draftTimer: 0,
    draftBoostUntil: 0,
    drafting: false,
    rumble: false,
    rumbleClock: 0,
    trickLeftSec: 0,
    pushOffLeftSec: 0,
    lastTrickZone: -1,
    lastStripIdx: -1,
    item: null as RaceItemId | null,
    itemCharges: 0,
    itemSpinUntil: 0,
    botItemWaitUntil: 0,
    carve: createCarveState(),
    finishPlace: 0,
    weight: p.weight,
  }))
  const playerPose = { x: 0, y: 0, z: 0, yaw: 0, dist: 0, roll: 0, carveLean: 0 }
  let steerInput = 0
  let racing = false
  let finishingStage: 'none' | 'slowmo' | 'podium' = 'none'
  let stageUntil = 0
  const clock = createRaceClock()
  let raceStartAt = 0
  let lastFrameAt = 0
  let flyoverUntil = 0
  let countdownUntil = 0
  let pausedAt = 0
  let lastCountdownSent = 0
  let pushOffAttempted = false
  let queuedPushOff: 'boost' | 'wobble' | 'none' = 'none'
  let finalStretchTriggered = false
  let pinkCarvesCount = 0
  let tricksLandedCount = 0
  let coinCombo = 0
  let lastPlace = 1
  let calloutText = ''
  let calloutUntil = 0
  let startLights = 0
  const setStartLights = (state: number) => {
    if (startLights === state) return
    startLights = state
    const material = state === 2 ? startGo : startWait
    for (const mesh of startLightsMesh) mesh.material = material
  }
  let crossedOrder: number[] = []
  let coinListener: ((n: number) => void) | undefined
  let raceAudioListener: ((event: RaceSound, param?: number) => void) | undefined
  let raceRollListener: ((speed: number, active: boolean, finalStretch: boolean) => void) | undefined
  const collectedCoins = gpStats.coins.map(() => false)
  let coinsCollected = 0
  let playerLap = 0
  let lapStartAt = 0
  const lapTimes: number[] = []
  const hudState: CityRaceHudState = {
    lap: 1,
    laps: 1,
    place: 1,
    total: 6,
    sector: 0,
    progress: RACER_PROFILES.map(() => 0),
    edge: false,
    guide: '',
    rock: false,
    underwater: false,
    countdown: 0,
    pushOffOpen: false,
    flyover: false,
    finalStretch: false,
    podium: false,
    boost: false,
    carveLevel: 0,
    carveSign: 0,
    drafting: false,
    trickOpen: false,
    wobble: false,
    xuCount: 0,
    item: null,
    itemCharges: 0,
    itemSpinning: false,
    incomingThreat: false,
    callout: '',
    speed: 0,
    elapsedSec: 0,
  }
  function setCoinListener(fn: ((n: number) => void) | undefined) {
    coinListener = fn
  }
  function setRaceAudioListener(
    fn: ((event: RaceSound, param?: number) => void) | undefined,
    rollFn?: (speed: number, active: boolean, finalStretch: boolean) => void,
  ) {
    raceAudioListener = fn
    raceRollListener = rollFn
  }
  function raceHud() {
    return hudState
  }
  function resetLapCoinMeshes() {
    collectedCoins.fill(false)
    coinMeshes.forEach((m) => m.setEnabled(true))
  }
  function resetCoins() {
    resetLapCoinMeshes()
    coinsCollected = 0
  }
  let settle: ((result: RaceResult) => void) | undefined
  let racePromise: Promise<RaceResult> | undefined

  // Splash droplets and the underwater bubble trail: fixed-size pools of
  // voxel bits reused every burst (no allocation in the frame loop).
  let uwQuality = 0
  const splashes: { mesh: Mesh; vel: Vector3; life: number; maxLife: number }[] = []
  const bubbles: { mesh: Mesh; vel: Vector3; life: number; maxLife: number; seed: number }[] = []
  let bubbleCursor = 0
  let bubbleTimer = 0
  {
    const splashMat = paint('uw splash', '#dff4ff', 0.35)
    for (let i = 0; i < 26; i++) {
      const mesh = geometry.box('uw splash drop', 0, -50, 0, 0.13, 0.13, 0.13, splashMat)
      mesh.isPickable = false
      mesh.setEnabled(false)
      splashes.push({ mesh, vel: new Vector3(), life: 0, maxLife: 1 })
    }
    const bubbleMat = paint('uw bubble', '#bfe8ff', 0.25)
    bubbleMat.alpha = 0.5
    bubbleMat.backFaceCulling = false
    for (let i = 0; i < 40; i++) {
      const mesh = geometry.ball('uw bubble', 0, -50, 0, 0.16, 0.16, 0.16, bubbleMat, 8)
      mesh.isPickable = false
      mesh.setEnabled(false)
      bubbles.push({ mesh, vel: new Vector3(), life: 0, maxLife: 1, seed: i * 1.7 })
    }
  }
  // Foam curtain right in front of the lens on the dive.
  const foam: { mesh: Mesh; rise: number; size: number; life: number; maxLife: number }[] = []
  {
    const froth = paint('uw foam', '#f2fbff', 0.6)
    const clear = paint('uw foam bubble', '#cdeeff', 0.45)
    froth.alpha = 0.48
    clear.alpha = 0.32
    for (let i = 0; i < 28; i++) {
      const mesh = geometry.ball('uw foam', 0, -50, 0, 0.17, 0.17, 0.17, i % 3 ? froth : clear, 6)
      mesh.setEnabled(false)
      foam.push({ mesh, rise: 0, size: 1, life: 0, maxLife: 1 })
    }
  }
  function triggerFoam() {
    const camera = scene.activeCamera
    if (!camera) return
    const count = uwQuality < 2 ? foam.length : foam.length / 2
    for (let i = 0; i < count; i++) {
      const puff = foam[i]
      puff.maxLife = 0.25 + Math.random() * 0.15
      puff.life = puff.maxLife
      puff.rise = 1.2 + Math.random() * 2.2
      puff.size = 0.32 + Math.random() * 0.55
      puff.mesh.parent = camera
      const z = 1.4 + Math.random()
      const halfWidth = Math.tan(camera.fov / 2) * scene.getEngine().getAspectRatio(camera) * z
      puff.mesh.position.set((i % 2 ? 1 : -1) * halfWidth * (0.68 + Math.random() * 0.32), z * (Math.random() - 0.65), -z)
      puff.mesh.scaling.setAll(puff.size)
      puff.mesh.setEnabled(true)
    }
  }
  function stepFoam(dt: number) {
    for (const puff of foam) {
      if (puff.life <= 0) continue
      puff.life -= dt
      puff.mesh.position.y += puff.rise * dt
      puff.mesh.scaling.setAll(puff.size * Math.min(1, (puff.life / puff.maxLife) * 2))
      if (puff.life <= 0) puff.mesh.setEnabled(false)
    }
  }

  // Race particles: one thin-instance pool (raceFx.hot.ts).
  const raceFxMat = paint('race fx', '#ffffff', 0)
  raceFxMat.disableLighting = true
  raceFxMat.emissiveColor.copyFromFloats(1, 1, 1)
  const raceFxPool = geometry.box('race fx pool', 0, 0, 0, 1, 1, 1, raceFxMat)
  raceFxPool.isPickable = false
  raceFxPool.alwaysSelectAsActiveMesh = true
  raceFxPool.thinInstanceSetBuffer('matrix', raceFxMatrices, 16, false)
  raceFxPool.thinInstanceSetBuffer('color', raceFxColors, 4, false)
  raceFxPool.freezeWorldMatrix()
  raceFxPool.setEnabled(false)
  let raceFxAlive = 0
  let raceFxLast = 0
  function stepRaceParticles(dt: number, now: number) {
    if (raceFxSuppressed) return
    raceFxLast = now
    const d0 = drive[0]
    raceFxAlive = stepRaceFx(
      dt,
      now,
      hudState.boost,
      hudState.edge,
      hudState.rock,
      hudState.speed,
      hudState.underwater,
      d0.carve.level,
      d0.carve.active ? d0.carve.sign : 0,
      hudState.drafting,
      hudState.wobble,
    )
    if (raceFxAlive === 0) {
      if (raceFxPool.isEnabled()) raceFxPool.setEnabled(false)
      return
    }
    raceFxPool.thinInstanceBufferUpdated('matrix')
    raceFxPool.thinInstanceBufferUpdated('color')
    if (!raceFxPool.isEnabled()) raceFxPool.setEnabled(true)
  }
  function stepRaceFxIdle(): boolean {
    if (raceFxAlive === 0) return false
    const now = performance.now()
    const dt = raceFxLast ? Math.min(0.05, Math.max(0, (now - raceFxLast) / 1000)) : 0.016
    stepRaceParticles(dt, now)
    return raceFxAlive > 0
  }
  let reducedMotion = false
  let raceFxSuppressed = false
  function setRaceFxEnabled(on: boolean, reduced = false) {
    reducedMotion = reduced
    raceFxSuppressed = !on
    if (!on) {
      raceFxAlive = 0
      clearRaceFx()
      raceFxPool.setEnabled(false)
    }
  }
  function clearRaceParticles() {
    clearRaceFx()
    raceFxPool.setEnabled(false)
  }

  function triggerSplash(x: number, z: number) {
    for (const drop of splashes) {
      drop.maxLife = 0.45 + Math.random() * 0.25
      drop.life = drop.maxLife
      drop.vel.set((Math.random() - 0.5) * 3.4, 1.8 + Math.random() * 2.6, (Math.random() - 0.5) * 3.4)
      drop.mesh.position.set(x + (Math.random() - 0.5) * 0.7, SEA_Y + 0.1, z + (Math.random() - 0.5) * 0.7)
      drop.mesh.scaling.setAll(0.7 + Math.random() * 0.7)
      drop.mesh.setEnabled(true)
    }
  }

  function poseDrive(index: number, now = performance.now()) {
    const d = drive[index]
    const sample = pointAt(d.total, grandPrixPath, poseSample)
    const lat = d.lat
    const roll = rollAt(d.total)
    const across = lat * Math.cos(roll) - 0.09 * Math.sin(roll)
    const x = sample.x + Math.cos(sample.yaw) * across
    const z = sample.z - Math.sin(sample.yaw) * across
    racers[index].position.set(x, sample.y + lat * Math.sin(roll) + 0.09 * Math.cos(roll), z)

    const rig = rigs[index]
    const boosting = now < d.boostUntil || now < d.kiteUntil
    const wobbleLeft = d.wobbleUntil > now ? (d.wobbleUntil - now) / 1000 : 0
    sampleRacerRig(
      d.total,
      d.speed,
      boosting,
      reducedMotion,
      d.carve.active ? d.carve.sign : 0,
      d.carve.active,
      wobbleLeft,
      d.rumble ? d.rumbleClock : 0,
      d.trickLeftSec,
      d.pushOffLeftSec,
      d.finishPlace,
    )

    const yaw = d.yawTrack + (index === 0 ? d.visYaw : 0) + racerRigPose.yawOffset
    Quaternion.RotationAxisToRef(Vector3.Up(), yaw, poseYawQuat)
    const pitch = pitchAt(d.total) + racerRigPose.pitchOffset
    Quaternion.RotationAxisToRef(Vector3.Right(), -pitch, posePitchQuat)
    const rotation = racers[index].rotationQuaternion ?? (racers[index].rotationQuaternion = Quaternion.Identity())
    poseYawQuat.multiplyToRef(posePitchQuat, rotation)
    if (roll) {
      Quaternion.RotationAxisToRef(alongDeck, roll, poseRollQuat)
      rotation.multiplyInPlace(poseRollQuat)
    }

    racers[index].scaling.set(1.12, 1.12 * racerRigPose.squashY, 1.12)
    rig.torso.rotation.set(racerRigPose.leanX, 0, racerRigPose.leanZ)
    rig.shoulders[0].rotation.x = racerRigPose.leftShoulder
    rig.elbows[0].rotation.x = racerRigPose.leftElbow
    rig.shoulders[1].rotation.x = racerRigPose.rightShoulder
    rig.elbows[1].rotation.x = racerRigPose.rightElbow

    if (index === 0) {
      const wasUnder = playerPose.y < SEA_Y
      playerPose.x = x
      playerPose.y = racers[0].position.y
      playerPose.roll = roll
      playerPose.z = z
      playerPose.yaw = yaw
      playerPose.dist = d.total
      playerPose.carveLean = reducedMotion ? 0 : (d.carve.active ? d.carve.sign * 0.07 : 0)
      raceFxOrigin.x = x
      raceFxOrigin.y = racers[0].position.y
      raceFxOrigin.z = z
      raceFxOrigin.yaw = yaw
      raceFxOrigin.roll = roll
      raceFxOrigin.pitch = pitch
      if (racing && d.total > 0 && wasUnder !== (playerPose.y < SEA_Y)) {
        triggerSplash(x, z)
        raceAudioListener?.('splash')
      }
      if (playerKiteMesh) playerKiteMesh.setEnabled(now < d.kiteUntil)
    }
  }

  function showCallout(label: string, now: number, durationMs = 1500) {
    calloutText = label
    calloutUntil = now + durationMs
  }

  function spawnShuttle(owner: number, now: number) {
    const slot = shuttlePool.find((s) => !s.active)
    if (!slot) return
    slot.active = true
    slot.owner = owner
    slot.s = drive[owner].total + 1.1
    slot.lat = drive[owner].lat
    slot.life = 2.6
    void now
    raceAudioListener?.('shuttle')
  }

  function spawnPeel(owner: number, now: number) {
    const slot = peelPool.find((p) => !p.active)
    if (!slot) return
    slot.active = true
    slot.owner = owner
    slot.s = (((drive[owner].total - 1.0) % gpLength) + gpLength) % gpLength
    slot.lat = drive[owner].lat
    slot.safeUntil = now + 500
    slot.life = 14
    raceAudioListener?.('peel')
  }

  function activateItem(racerIdx: number, now: number) {
    const d = drive[racerIdx]
    if (!d.item || now < d.itemSpinUntil) return
    const item = d.item
    const activeCount = raceMode === 'timeTrial' ? 1 : racers.length

    if (item === 'thermos' || item === 'thermos3') {
      d.boostUntil = extendBoostUntil(d.boostUntil, now, THERMOS_BOOST_MS)
      if (racerIdx === 0) raceAudioListener?.('thermos')
      d.itemCharges = Math.max(0, d.itemCharges - 1)
      if (d.itemCharges <= 0) d.item = null
      return
    }
    d.item = null
    d.itemCharges = 0

    if (item === 'xuPouch') {
      d.xuCount += 3
      if (racerIdx === 0) {
        raceAudioListener?.('coin', 5)
        emitPickup(racers[0].position.x, racers[0].position.y + 0.9, racers[0].position.z)
      }
      return
    }
    if (item === 'kiteTow') {
      d.kiteUntil = now + KITE_TOW_MS
      if (racerIdx === 0) raceAudioListener?.('kite')
      return
    }
    if (item === 'bicycleBell') {
      if (racerIdx === 0) raceAudioListener?.('bell')
      for (let i = 0; i < activeCount; i++) {
        if (i === racerIdx) continue
        const gap = drive[i].total - d.total
        if (gap > 0 && gap <= BELL_RANGE_M) {
          const away = drive[i].lat >= d.lat ? 0.9 : -0.9
          drive[i].lat = Math.max(-streetHalfWidth, Math.min(streetHalfWidth, drive[i].lat + away))
        }
      }
      // Clear one incoming shuttlecock near this racer.
      for (const sh of shuttlePool) {
        if (!sh.active || sh.owner === racerIdx) continue
        const gap = d.total - sh.s
        if (gap >= -2 && gap <= 12) {
          sh.active = false
          sh.mesh?.setEnabled(false)
          break
        }
      }
      return
    }
    if (item === 'shuttlecock') {
      spawnShuttle(racerIdx, now)
      return
    }
    if (item === 'mangoPeel') {
      spawnPeel(racerIdx, now)
    }
  }

  function useRaceItem() {
    if (!racing || pausedAt || countdownUntil > 0 || flyoverUntil > 0 || finishingStage !== 'none') return
    activateItem(0, performance.now())
  }

  function skipFlyover() {
    if (!racing || flyoverUntil <= 0) return
    const now = performance.now()
    flyoverUntil = 0
    countdownUntil = now + 3000
    lastFrameAt = now
    hudState.flyover = false
    hudState.countdown = countdownSeconds(3000)
    lastCountdownSent = hudState.countdown
    raceAudioListener?.('countdown')
  }

  function triggerRaceAction() {
    if (!racing || pausedAt) return
    const now = performance.now()
    if (flyoverUntil > 0) {
      skipFlyover()
      return
    }
    if (finishingStage === 'podium') {
      stageUntil = now
      return
    }
    if (countdownUntil > 0) {
      if (pushOffAttempted) return
      pushOffAttempted = true
      queuedPushOff = evaluatePushOff(countdownUntil - now)
      return
    }
    // In-race push-up / Space triggers a wheelie trick inside trick zones.
    const d0 = drive[0]
    const wrapped = ((d0.total % gpLength) + gpLength) % gpLength
    const zoneIdx = inTrickZone(wrapped, gpTricks, gpLength)
    if (zoneIdx >= 0 && zoneIdx !== d0.lastTrickZone) {
      d0.lastTrickZone = zoneIdx
      d0.trickLeftSec = 0.55
      d0.boostUntil = extendBoostUntil(d0.boostUntil, now, TRICK_BOOST_MS)
      tricksLandedCount++
      raceAudioListener?.('trick')
      showCallout('trick', now, 1100)
    }
  }

  // Compatibility tap.
  function boostRace() {
    triggerRaceAction()
  }
  function setSteer(value: number) {
    steerInput = -Math.max(-1, Math.min(1, value))
  }
  let lastBoostPad = false
  function setBoost(down: boolean) {
    if (down && !lastBoostPad) triggerRaceAction()
    lastBoostPad = down
  }
  function racerPose() {
    return playerPose
  }

  function stepDrive(dt: number) {
    const now = performance.now()
    const activeCount = raceMode === 'timeTrial' ? 1 : racers.length
    let playerRockHit = false

    // Update gift lantern respawns & spin.
    for (const slot of allLanternSlots) {
      const enabled = !slot.extraNight || extraLanternRace
      if (!enabled) {
        slot.mesh?.setEnabled(false)
        continue
      }
      if (slot.respawnAt > 0 && now >= slot.respawnAt) slot.respawnAt = 0
      if (slot.mesh) {
        const alive = slot.respawnAt === 0
        slot.mesh.setEnabled(alive)
        if (alive) slot.mesh.rotation.y += dt * 1.8
      }
    }

    // Update flying shuttlecocks.
    for (const sh of shuttlePool) {
      if (!sh.active) {
        sh.mesh?.setEnabled(false)
        continue
      }
      sh.life -= dt
      sh.s += 24 * dt
      if (sh.life <= 0) {
        sh.active = false
        sh.mesh?.setEnabled(false)
        continue
      }
      let hit = false
      for (let i = 0; i < activeCount; i++) {
        if (i === sh.owner) continue
        if (Math.abs(drive[i].total - sh.s) < 1.15 && Math.abs(drive[i].lat - sh.lat) < 0.85) {
          drive[i].wobbleUntil = Math.max(drive[i].wobbleUntil, now + SHUTTLE_WOBBLE_MS)
          drive[i].speed *= 0.7
          if (i === 0) raceAudioListener?.('rock')
          if (sh.owner === 0) showCallout(RACER_PROFILES[i].id, now, 1200)
          sh.active = false
          sh.mesh?.setEnabled(false)
          hit = true
          break
        }
      }
      if (!hit && sh.mesh) {
        const sp = pointAt(sh.s, grandPrixPath, driveSampleA)
        sh.mesh.position.set(sp.x + Math.cos(sp.yaw) * sh.lat, sp.y + 0.55, sp.z - Math.sin(sp.yaw) * sh.lat)
        sh.mesh.rotation.set(Math.PI / 2, sp.yaw, 0)
        sh.mesh.setEnabled(true)
      }
    }

    // Update dropped mango peels.
    for (const peel of peelPool) {
      if (!peel.active) {
        peel.mesh?.setEnabled(false)
        continue
      }
      peel.life -= dt
      if (peel.life <= 0) {
        peel.active = false
        peel.mesh?.setEnabled(false)
        continue
      }
      let tripped = false
      for (let i = 0; i < activeCount; i++) {
        if (i === peel.owner && now < peel.safeUntil) continue
        const ws = ((drive[i].total % gpLength) + gpLength) % gpLength
        if (Math.abs(wrappedDist(ws, peel.s, gpLength)) < 0.9 && Math.abs(drive[i].lat - peel.lat) < 0.8) {
          drive[i].wobbleUntil = Math.max(drive[i].wobbleUntil, now + PEEL_WOBBLE_MS)
          if (i === 0) raceAudioListener?.('peel')
          peel.active = false
          peel.mesh?.setEnabled(false)
          tripped = true
          break
        }
      }
      if (!tripped && peel.mesh) {
        const sp = pointAt(peel.s, grandPrixPath, driveSampleA)
        peel.mesh.position.set(sp.x + Math.cos(sp.yaw) * peel.lat, sp.y + 0.14, sp.z - Math.sin(sp.yaw) * peel.lat)
        peel.mesh.rotation.y = sp.yaw
        peel.mesh.setEnabled(true)
      }
    }

    for (let index = 0; index < activeCount; index++) {
      const d = drive[index]
      const profile = RACER_PROFILES[index]
      if (d.trickLeftSec > 0) d.trickLeftSec = Math.max(0, d.trickLeftSec - dt)
      if (d.pushOffLeftSec > 0) d.pushOffLeftSec = Math.max(0, d.pushOffLeftSec - dt)

      const slope = slopeFactor(
        pointAt(d.total + 3, grandPrixPath, driveSampleA).y - pointAt(d.total, grandPrixPath, driveSampleB).y,
      )
      const wrappedNow = ((d.total % gpLength) + gpLength) % gpLength
      const kiteActive = now < d.kiteUntil
      const boosting = now < d.boostUntil
      const draftingBoost = now < d.draftBoostUntil
      const wobbling = now < d.wobbleUntil

      // Drafting check.
      const behindRival = activeCount > 1 && isDraftingBehind(d.total, d.lat, drive.slice(0, activeCount), index)
      const draftStep = stepDraft(d.draftTimer, behindRival, dt)
      d.draftTimer = draftStep.nextTimer
      d.drafting = behindRival && d.draftTimer > 0.25
      if (draftStep.triggered) {
        d.draftBoostUntil = Math.max(d.draftBoostUntil, now + DRAFT_BOOST_MS)
        if (index === 0) raceAudioListener?.('boost', 1)
      }

      // Rock hit (ignored while kite tow is active).
      const rockHit = !kiteActive && rockBlocks(wrappedNow, d.lat, gpRocks, gpLength)
      if (rockHit && now >= d.wobbleCooldownUntil) {
        d.wobbleUntil = Math.max(d.wobbleUntil, now + ROCK_WOBBLE_MS)
        d.wobbleCooldownUntil = now + 1100
        d.xuCount = Math.max(0, d.xuCount - ROCK_XU_DROP)
        d.speed *= 0.35
        // Push gently toward the open side so the chair never wedges.
        const openDir = d.lat >= 0 ? 1 : -1
        d.lat = Math.max(-streetHalfWidth + 0.15, Math.min(streetHalfWidth - 0.15, d.lat + openDir * 0.55))
        if (index === 0) {
          playerRockHit = true
          raceAudioListener?.('rock')
        }
      } else if (rockHit && index === 0) {
        playerRockHit = true
      }

      // Tailwind strips.
      const stripIdx = hitsTailwindStrip(wrappedNow, d.lat, gpStrips, gpLength)
      if (stripIdx >= 0 && stripIdx !== d.lastStripIdx) {
        d.lastStripIdx = stripIdx
        d.boostUntil = extendBoostUntil(d.boostUntil, now, TAILWIND_BOOST_MS)
        if (index === 0) raceAudioListener?.('boost', 2)
      } else if (stripIdx < 0) {
        d.lastStripIdx = -1
      }

      // Gift lanterns.
      if (!d.item) {
        for (const slot of allLanternSlots) {
          if (slot.extraNight && !extraLanternRace) continue
          if (slot.respawnAt > 0) continue
          if (Math.abs(wrappedDist(wrappedNow, slot.s, gpLength)) < 1.3 && Math.abs(d.lat - slot.lat) < 0.95) {
            slot.respawnAt = now + LANTERN_RESPAWN_MS
            slot.mesh?.setEnabled(false)
            let placeNow = 1
            for (let k = 0; k < activeCount; k++) if (k !== index && drive[k].total > d.total) placeNow++
            const rolled = rollRaceItem(raceSeed, placeNow, activeCount, Math.min(1, d.total / raceDistance))
            raceSeed = rolled.nextSeed
            d.item = rolled.item
            d.itemCharges = rolled.item === 'thermos3' ? 3 : 1
            d.itemSpinUntil = now + 800
            d.botItemWaitUntil = now + 1100
            if (index === 0) {
              raceAudioListener?.('roulette', 1)
              emitPickup(racers[0].position.x, racers[0].position.y + 0.8, racers[0].position.z)
            }
            break
          }
        }
      }

      let target: number
      if (index === 0) {
        const edgeRes = stepEdgeRule(d.lat, steerInput, classicEdge, d.stuck)
        d.stuck = edgeRes.stuck
        d.rumble = edgeRes.rumble
        if (d.rumble) {
          const prevTick = Math.floor(d.rumbleClock * 10)
          d.rumbleClock += dt
          if (Math.floor(d.rumbleClock * 10) > prevTick && d.speed > 2) raceAudioListener?.('kerb')
        } else {
          d.rumbleClock = 0
        }

        // Carve step (auto-steered kite tow temporarily suspends manual carve).
        if (!kiteActive) {
          const prevLevel = d.carve.level
          const carveRes = stepCarve(d.carve, {
            steer: steerInput,
            speed: d.speed,
            dt,
            onEdge: d.rumble || d.stuck,
            hitRock: rockHit,
            steadyHands,
          })
          if (d.carve.level > prevLevel && d.carve.level > 0) {
            raceAudioListener?.('carve', d.carve.level)
          }
          if (carveRes.boostMs > 0) {
            d.boostUntil = extendBoostUntil(d.boostUntil, now, carveRes.boostMs)
            if (carveRes.releasedLevel === 3) pinkCarvesCount++
            raceAudioListener?.('boost', carveRes.releasedLevel)
          }
        } else {
          resetCarveState(d.carve)
        }

        d.visYaw += (steerInput * 0.38 - d.visYaw) * Math.min(1, dt * 10)
        target = computeTopSpeed({
          slope,
          xuCount: d.xuCount,
          paceClass,
          boosting,
          kiteTow: kiteActive,
          drafting: draftingBoost,
          rumbleEdge: d.rumble,
          wobble: wobbling,
          classicStuck: d.stuck,
        })
      } else {
        const elapsed = now - raceStartAt
        const wanted = botDesiredLat(profile, wrappedNow, d.lat, gpLength, gpRocks, drive.slice(0, activeCount), index, elapsed, baseLanternRows)
        const latSteer = Math.max(-1, Math.min(1, (wanted - d.lat) * 2.2))
        d.lat += (wanted - d.lat) * Math.min(1, dt * 3.2)

        const carveRes = stepCarve(d.carve, {
          steer: latSteer,
          speed: d.speed,
          dt,
          onEdge: Math.abs(d.lat) > streetHalfWidth - 0.3,
          hitRock: rockHit,
        })
        if (carveRes.boostMs > 0) d.boostUntil = extendBoostUntil(d.boostUntil, now, carveRes.boostMs)

        if (d.item && now >= d.botItemWaitUntil) {
          const onStraight = Math.abs(turnDelta(pointAt(d.total).yaw, pointAt(d.total + 6).yaw)) < 0.14
          if (decideBotItemUse(d.item, index, drive.slice(0, activeCount), gpLength, false, onStraight)) {
            activateItem(index, now)
          }
        }

        const paceScale = profile.baseSpeed / 9
        const band = rubberBandFactor(d.total, drive[0].total)
        target =
          computeTopSpeed({
            slope,
            xuCount: d.xuCount,
            paceClass,
            boosting,
            kiteTow: kiteActive,
            drafting: draftingBoost,
            wobble: wobbling,
          }) *
          paceScale *
          band
      }

      d.speed += (target - d.speed) * Math.min(1, dt * 3.4)
      if (index === 0 && d.stuck) d.speed = 0

      const beforeYaw = pointAt(d.total, grandPrixPath, driveSampleA).yaw
      const shortcutBonus = inSeabedShortcut(wrappedNow, d.lat, boosting || kiteActive, gpShortcut) ? 1.24 : 1
      d.total += d.speed * shortcutBonus * dt
      const afterYaw = pointAt(d.total, grandPrixPath, driveSampleA).yaw
      d.yawTrack = approachYaw(d.yawTrack, afterYaw, dt, 5)

      if (index === 0) {
        if (kiteActive) {
          // Kite tow auto-steers cleanly down the center line.
          d.lat += (0 - d.lat) * Math.min(1, dt * 4)
        } else {
          const kickScale = d.carve.active ? 0.55 : 1.0
          let nextLat = driftLat(d.lat, turnDelta(beforeYaw, afterYaw), steerInput, dt, d.speed, 0.18 * kickScale)
          if (steadyHands) nextLat = applySteadyHands(nextLat, wrappedNow, gpRocks, gpLength, dt)
          d.lat = Math.max(-streetHalfWidth, Math.min(streetHalfWidth, nextLat))
        }
      }

      if (index === 0) {
        const lapNow = Math.floor(Math.max(0, d.total) / gpLength)
        if (lapNow > playerLap) {
          lapTimes.push((now - lapStartAt) / 1000)
          lapStartAt = now
          playerLap = lapNow
          if (lapNow < laps) resetLapCoinMeshes()
        }
        const wrapped = ((d.total % gpLength) + gpLength) % gpLength
        for (let c = 0; c < gpStats.coins.length; c++) {
          if (collectedCoins[c]) continue
          const dist = Math.abs(wrapped - gpStats.coins[c])
          if (Math.min(dist, gpLength - dist) < 1.5 && Math.abs(d.lat - 0) < 0.85) {
            collectedCoins[c] = true
            coinsCollected++
            d.xuCount++
            coinCombo = Math.min(10, coinCombo + 1)
            const coin = coinMeshes[c]
            coin.setEnabled(false)
            if (!raceFxSuppressed) emitPickup(coin.position.x, coin.position.y, coin.position.z)
            raceAudioListener?.('coin', coinCombo)
            coinListener?.(1)
          }
        }
      }
    }

    // Lateral chair-to-chair bumps (never stops either racer).
    if (activeCount > 1) resolveChairContact(drive.slice(0, activeCount))

    for (let index = 0; index < activeCount; index++) {
      poseDrive(index, now)
      if (drive[index].total >= raceDistance && !crossedOrder.includes(index)) crossedOrder.push(index)
    }

    // Time Trial ghost chair update + recording.
    if (raceMode === 'timeTrial') {
      const elapsedSec = Math.max(0, (now - raceStartAt) / 1000)
      if (elapsedSec >= nextGhostAt) {
        recordedGhost.push([drive[0].total, drive[0].lat])
        nextGhostAt += GHOST_INTERVAL_SEC
      }
      if (ghostSamples && ghostSamples.length > 0) {
        const gSample = sampleGhostAt({ seconds: 999, samples: ghostSamples as [number, number][] }, elapsedSec)
        if (gSample) {
          const pt = pointAt(gSample.s, grandPrixPath, poseSample)
          const roll = rollAt(gSample.s)
          const across = gSample.lat * Math.cos(roll)
          ghostRoot.position.set(pt.x + Math.cos(pt.yaw) * across, pt.y + gSample.lat * Math.sin(roll) + 0.09, pt.z - Math.sin(pt.yaw) * across)
          ghostRoot.rotation.set(0, pt.yaw, 0)
          ghostRoot.setEnabled(true)
        }
      }
    } else {
      ghostRoot.setEnabled(false)
    }

    // Carve ring around player shadow.
    if (drive[0].carve.level > 0) {
      const lvl = drive[0].carve.level
      if (lvl === 1) carveRingMat.emissiveColor.set(0.25, 0.72, 1.0)
      else if (lvl === 2) carveRingMat.emissiveColor.set(1.0, 0.56, 0.12)
      else carveRingMat.emissiveColor.set(1.0, 0.24, 0.72)
      carveRingMesh.setEnabled(true)
    } else {
      carveRingMesh.setEnabled(false)
    }

    // HUD & audio updates.
    hudState.lap = Math.min(laps, Math.floor(Math.max(0, drive[0].total) / gpLength) + 1)
    hudState.laps = laps
    let placeNow = 1
    for (let i = 1; i < activeCount; i++) if (drive[i].total > drive[0].total) placeNow++
    if (placeNow < lastPlace && drive[0].total > 15) {
      raceAudioListener?.('overtake')
      showCallout('overtake', now, 1100)
    }
    lastPlace = placeNow
    hudState.place = placeNow
    hudState.total = activeCount
    hudState.sector = sectorAt(drive[0].total)
    for (let i = 0; i < racers.length; i++) {
      hudState.progress[i] = i < activeCount ? Math.max(0, Math.min(1, drive[i].total / raceDistance)) : 0
    }

    let leaderProg = 0
    for (let i = 0; i < activeCount; i++) leaderProg = Math.max(leaderProg, drive[i].total / raceDistance)
    if (!finalStretchTriggered && leaderProg >= 0.85) {
      finalStretchTriggered = true
      raceAudioListener?.('finalStretch')
    }
    hudState.finalStretch = finalStretchTriggered

    hudState.edge = drive[0].rumble || drive[0].stuck
    hudState.guide = rockGuide(wrappedNow(drive[0].total), gpRocks)
    hudState.rock = playerRockHit
    hudState.underwater = pointAt(drive[0].total, grandPrixPath, driveSampleB).y < SEA_Y
    hudState.boost = (now < drive[0].boostUntil || now < drive[0].kiteUntil) && drive[0].speed > 4.5
    hudState.carveLevel = drive[0].carve.level
    hudState.carveSign = drive[0].carve.active ? drive[0].carve.sign : 0
    hudState.drafting = drive[0].drafting
    hudState.wobble = now < drive[0].wobbleUntil
    hudState.xuCount = Math.min(10, drive[0].xuCount)
    hudState.trickOpen = inTrickZone(((drive[0].total % gpLength) + gpLength) % gpLength, gpTricks, gpLength) >= 0 && drive[0].trickLeftSec <= 0
    hudState.item = drive[0].item
    hudState.itemCharges = drive[0].itemCharges
    hudState.itemSpinning = drive[0].item !== null && now < drive[0].itemSpinUntil
    hudState.incomingThreat = shuttlePool.some(
      (sh) => sh.active && sh.owner !== 0 && drive[0].total - sh.s > 0 && drive[0].total - sh.s < 16,
    )
    hudState.callout = now < calloutUntil ? calloutText : ''
    hudState.speed = drive[0].speed
    hudState.elapsedSec = Math.max(0, (now - raceStartAt) / 1000)

    raceRollListener?.(drive[0].speed, true, finalStretchTriggered)

    for (let i = 0; i < activeCount; i++) {
      const wheels = racerWheels[i]
      const angle = drive[i].total / 0.34
      for (let w = 0; w < wheels.length; w++) wheels[w].rotation.x = angle
    }
  }

  function wrappedNow(total: number) {
    return ((total % gpLength) + gpLength) % gpLength
  }

  function resetGrid(opts: RaceStartOptions = {}) {
    raceMode = opts.mode ?? 'quick'
    paceClass = opts.paceClass ?? 'brisk'
    laps = Math.max(1, opts.laps ?? 1)
    raceDistance = laps * gpLength
    extraLanternRace = opts.extraLanterns === true
    classicEdge = opts.classicEdge === true
    steadyHands = opts.steadyHands === true
    podiumEnabled = opts.podium === true && !reducedMotion && raceMode !== 'timeTrial'
    ghostSamples = opts.ghostSamples ?? null
    recordedGhost = []
    nextGhostAt = 0
    raceSeed = opts.seed ?? 73129

    // Apply player's equipped chair parts and Character Studio appearance.
    applyEquippedParts(opts.equippedParts ?? activeEquippedParts)
    if (opts.playerAppearance || opts.playerColors) {
      const nextLook = lookFromAppearance(
        opts.playerAppearance,
        opts.playerColors?.jersey ?? RACER_PROFILES[0].jersey,
        RACER_PROFILES[0].ink,
      )
      if (opts.playerColors?.skin && !opts.playerAppearance) nextLook.skin = opts.playerColors.skin
      racerSlots[0].look = nextLook
      populateRacerVisuals(racerSlots[0])
    }

    const activeCount = raceMode === 'timeTrial' ? 1 : racers.length
    const stagger = [-9.5, -8.5, -6.5, -5.5, -3.5, -2.5]
    const gridLats = [-1.05, 1.05, -1.05, 1.05, -1.05, 1.05]
    drive.forEach((d, i) => {
      racers[i].setEnabled(i < activeCount)
      d.total = stagger[i] ?? -6
      d.lat = raceMode === 'timeTrial' ? 0 : (gridLats[i] ?? 0)
      d.speed = 0
      d.stuck = false
      d.visYaw = 0
      d.yawTrack = pointAt(d.total).yaw
      d.xuCount = 0
      d.boostUntil = 0
      d.wobbleUntil = 0
      d.wobbleCooldownUntil = 0
      d.kiteUntil = 0
      d.draftTimer = 0
      d.draftBoostUntil = 0
      d.drafting = false
      d.rumble = false
      d.rumbleClock = 0
      d.trickLeftSec = 0
      d.pushOffLeftSec = 0
      d.lastTrickZone = -1
      d.lastStripIdx = -1
      d.item = raceMode === 'timeTrial' && i === 0 ? 'thermos3' : null
      d.itemCharges = raceMode === 'timeTrial' && i === 0 ? 3 : 0
      d.itemSpinUntil = 0
      d.botItemWaitUntil = 0
      resetCarveState(d.carve)
      d.finishPlace = 0
    })

    for (const slot of allLanternSlots) slot.respawnAt = 0
    for (const sh of shuttlePool) { sh.active = false; sh.mesh?.setEnabled(false) }
    for (const p of peelPool) { p.active = false; p.mesh?.setEnabled(false) }
    podiumMesh?.setEnabled(false)
    carveRingMesh.setEnabled(false)
    ghostRoot.setEnabled(false)
    playerKiteMesh?.setEnabled(false)

    hudState.lap = 1
    hudState.laps = laps
    hudState.place = 1
    hudState.total = activeCount
    hudState.sector = 0
    hudState.progress.fill(0)
    hudState.guide = ''
    hudState.edge = false
    hudState.rock = false
    hudState.underwater = false
    hudState.pushOffOpen = false
    hudState.flyover = false
    hudState.finalStretch = false
    hudState.podium = false
    hudState.boost = false
    hudState.carveLevel = 0
    hudState.carveSign = 0
    hudState.drafting = false
    hudState.trickOpen = false
    hudState.wobble = false
    hudState.xuCount = 0
    hudState.item = drive[0].item
    hudState.itemCharges = drive[0].itemCharges
    hudState.itemSpinning = false
    hudState.incomingThreat = false
    hudState.callout = ''
    hudState.speed = 0
    hudState.elapsedSec = 0

    finishingStage = 'none'
    stageUntil = 0
    lastCountdownSent = 0
    pushOffAttempted = false
    queuedPushOff = 'none'
    finalStretchTriggered = false
    pinkCarvesCount = 0
    tricksLandedCount = 0
    coinCombo = 0
    lastPlace = 1
    calloutText = ''
    calloutUntil = 0

    setStartLights(0)
    clearRaceFx()
    raceFxPool.setEnabled(false)
    crossedOrder = []
    lapTimes.length = 0
    playerLap = 0
    lapStartAt = performance.now()
    resetCoins()
    steerInput = 0
    lastBoostPad = false
    for (let i = 0; i < activeCount; i++) poseDrive(i)
  }
  resetGrid()

  let pendingResult: RaceResult | null = null

  function finalizeRaceResult() {
    racing = false
    finishingStage = 'none'
    pausedAt = 0
    flyoverUntil = 0
    countdownUntil = 0
    hudState.countdown = 0
    hudState.podium = false
    hudState.boost = false
    hudState.edge = false
    hudState.rock = false
    hudState.speed = 0
    podiumMesh?.setEnabled(false)
    ghostRoot.setEnabled(false)
    playerKiteMesh?.setEnabled(false)
    raceRollListener?.(0, false, false)
    const result = pendingResult
    pendingResult = null
    const done = settle
    settle = undefined
    racePromise = undefined
    if (result) done?.(result)
  }

  function arrangePodium(order: readonly number[]) {
    podiumMesh?.setEnabled(true)
    const spots = [
      { x: ARENA.x, y: ARENA.floorTop + 1.48, z: ARENA.z },
      { x: ARENA.x - 1.48, y: ARENA.floorTop + 1.02, z: ARENA.z },
      { x: ARENA.x + 1.48, y: ARENA.floorTop + 0.72, z: ARENA.z },
    ]
    for (let pos = 0; pos < 3 && pos < order.length; pos++) {
      const idx = order[pos]
      const spot = spots[pos]
      drive[idx].finishPlace = pos + 1
      racers[idx].position.set(spot.x, spot.y, spot.z)
      Quaternion.RotationAxisToRef(Vector3.Up(), Math.PI, poseYawQuat)
      const rotation = racers[idx].rotationQuaternion ?? (racers[idx].rotationQuaternion = Quaternion.Identity())
      rotation.copyFrom(poseYawQuat)
      sampleRacerRig(0, 0, false, reducedMotion, 0, false, 0, (performance.now() / 1000) + pos, 0, 0, pos + 1)
      rigs[idx].torso.rotation.set(racerRigPose.leanX, 0, 0)
      rigs[idx].shoulders[0].rotation.x = racerRigPose.leftShoulder
      rigs[idx].elbows[0].rotation.x = racerRigPose.leftElbow
      rigs[idx].shoulders[1].rotation.x = racerRigPose.rightShoulder
      rigs[idx].elbows[1].rotation.x = racerRigPose.rightElbow
    }
  }

  function finishRace(now: number) {
    hudState.countdown = 0
    hudState.boost = false
    hudState.edge = false
    hudState.rock = false
    hudState.speed = 0
    raceRollListener?.(0, false, false)

    const seam = pointAt(gpLength + 2.2)
    if (!raceFxSuppressed) emitFinishConfetti(seam.x, seam.y + 1.5, seam.z, seam.yaw)
    setStartLights(0)
    const activeCount = raceMode === 'timeTrial' ? 1 : racers.length
    const activeIndices = Array.from({ length: activeCount }, (_, i) => i)
    const rest = activeIndices.filter((i) => !crossedOrder.includes(i)).sort((a, b) => drive[b].total - drive[a].total)
    const order = [...crossedOrder, ...rest]
    if (lapTimes.length > playerLap) lapTimes.length = playerLap
    const finishLap = (now - lapStartAt) / 1000
    const bestLap = Math.round((lapTimes.length ? Math.min(...lapTimes) : finishLap) * 10) / 10
    const place = order.indexOf(0) + 1

    const result: RaceResult = {
      seconds: Math.round(((now - raceStartAt) / 1000) * 10) / 10,
      place,
      total: activeCount,
      bestLap,
      coins: coinsCollected,
      order,
      pinkCarves: pinkCarvesCount,
      tricksLanded: tricksLandedCount,
      xuCount: drive[0].xuCount,
      ghostSamples: raceMode === 'timeTrial' ? recordedGhost : undefined,
    }
    raceAudioListener?.('finish', place)
    pendingResult = result

    if (podiumEnabled) {
      finishingStage = 'slowmo'
      stageUntil = now + 600
      return
    }
    racing = false
    pausedAt = 0
    countdownUntil = 0
    const complete = () => {
      pendingResult = null
      racePromise = undefined
      const done = settle
      settle = undefined
      done?.(result)
    }
    if (reducedMotion) complete()
    else setTimeout(complete, 600)
  }

  function quitRace() {
    if (!racing) return
    racing = false
    finishingStage = 'none'
    pausedAt = 0
    flyoverUntil = 0
    countdownUntil = 0
    hudState.countdown = 0
    hudState.boost = false
    hudState.flyover = false
    hudState.podium = false
    setStartLights(0)
    clearRaceFx()
    if (raceFxPool.isEnabled()) raceFxPool.setEnabled(false)
    podiumMesh?.setEnabled(false)
    ghostRoot.setEnabled(false)
    playerKiteMesh?.setEnabled(false)
    for (const sh of shuttlePool) { sh.active = false; sh.mesh?.setEnabled(false) }
    for (const p of peelPool) { p.active = false; p.mesh?.setEnabled(false) }
    for (let i = 0; i < racers.length; i++) racers[i].setEnabled(true)
    raceRollListener?.(0, false, false)
    steerInput = 0
    lastBoostPad = false
    const activeCount = raceMode === 'timeTrial' ? 1 : racers.length
    const activeIndices = Array.from({ length: activeCount }, (_, i) => i)
    const rest = activeIndices.filter((i) => !crossedOrder.includes(i)).sort((a, b) => drive[b].total - drive[a].total)
    const order = [...crossedOrder, ...rest]
    const result: RaceResult = {
      seconds: Math.round(((performance.now() - raceStartAt) / 1000) * 10) / 10,
      place: order.indexOf(0) + 1,
      total: activeCount,
      coins: coinsCollected,
      aborted: true,
    }
    pendingResult = null
    const done = settle
    settle = undefined
    racePromise = undefined
    done?.(result)
  }

  function setUnderwaterQuality(level: number) {
    uwQuality = Math.max(0, Math.min(3, Math.floor(level)))
  }

  // Underwater atmosphere + sea-life animation.
  let uwBlend = 0
  let uwFogApplied = false
  let seaHidden = false
  let wasChairUnder = false
  let lastUwAt = 0
  const baseFogColor = scene.fogColor.clone()
  let baseFogDensity = scene.fogDensity
  const baseClearColor = scene.clearColor.clone()
  const shallowFog = Color3.FromHexString('#2e8fa3')
  const deepFog = Color3.FromHexString('#0a3a5c')
  const shallowClear = new Color4(0.25, 0.66, 0.72, 1)
  const deepClear = new Color4(0.04, 0.21, 0.32, 1)
  const tmpFog = new Color3()
  const tmpClearDeep = new Color4()
  const clamp01 = (v: number) => Math.max(0, Math.min(1, v))
  function updateUnderwaterFx(now: number) {
    const dt = lastUwAt ? Math.min(0.1, Math.max(0.001, (now - lastUwAt) / 1000)) : 0.016
    lastUwAt = now
    const camY = scene.activeCamera ? scene.activeCamera.position.y : playerPose.y + 3.2
    if (uwBlend <= 0.001 && camY >= SEA_Y) {
      baseFogColor.copyFrom(scene.fogColor)
      baseFogDensity = scene.fogDensity
      baseClearColor.copyFrom(scene.clearColor)
    }
    const chairUnder = racing && playerPose.y < SEA_Y
    const touched = chairUnder && !wasChairUnder
    wasChairUnder = chairUnder
    const alpha = racing ? seaSurfaceAlpha(playerPose.y, camY) : 1
    if (seaHidden !== (alpha === 0)) {
      seaHidden = alpha === 0
      onSeaSurfaceAlpha?.(alpha)
    }
    if (touched && !raceFxSuppressed) triggerFoam()
    stepFoam(dt)
    const target = camY < SEA_Y || chairUnder ? 1 : 0
    uwBlend += (target - uwBlend) * Math.min(1, dt * 3.2)
    if (touched) uwBlend = 0.65
    if (Math.abs(target - uwBlend) < 0.002) uwBlend = target
    if (uwBlend > 0) {
      const depthT = clamp01((SEA_Y - camY) / 4.5)
      Color3.LerpToRef(shallowFog, deepFog, depthT, tmpFog)
      Color3.LerpToRef(baseFogColor, tmpFog, uwBlend, scene.fogColor)
      scene.fogDensity = baseFogDensity + (0.041 + 0.026 * depthT - baseFogDensity) * uwBlend
      Color4.LerpToRef(shallowClear, deepClear, depthT, tmpClearDeep)
      Color4.LerpToRef(baseClearColor, tmpClearDeep, uwBlend, scene.clearColor)
      uwFogApplied = true
    } else if (uwFogApplied) {
      scene.fogColor.copyFrom(baseFogColor)
      scene.fogDensity = baseFogDensity
      scene.clearColor.copyFrom(baseClearColor)
      uwFogApplied = false
    }
    for (const ray of uwGodrays) ray.setEnabled(uwBlend > 0.05 && uwQuality < 2)
    if (uwGodrayMat) uwGodrayMat.alpha = 0.055 + 0.03 * (0.5 + 0.5 * Math.sin(now / 900))
    const nearWater = camY < SEA_Y + 3.5
    uwCausticMesh?.setEnabled(nearWater && uwQuality < 3)
    uwSnellMesh?.setEnabled(nearWater && uwBlend > 0.05)
    let anySplash = false
    for (const drop of splashes) {
      if (drop.life <= 0) continue
      anySplash = true
      drop.life -= dt
      drop.vel.y -= 9 * dt
      drop.mesh.position.addInPlace(drop.vel.scale(dt))
      if (drop.life <= 0 || drop.mesh.position.y < SEA_Y - 0.25) {
        drop.life = 0
        drop.mesh.setEnabled(false)
      }
    }
    if (!nearWater) return
    const t = now / 1000
    if (uwQuality < 2) {
      for (const plant of uwPlants) {
        plant.node.rotation.set(
          Math.sin(t * 1.3 + plant.phase) * plant.amp,
          0,
          Math.cos(t * 1.1 + plant.phase * 1.7) * plant.amp,
        )
      }
      for (const anemone of uwAnemones) {
        const pulse = 1 + 0.16 * Math.sin(t * 2.2 + anemone.phase)
        anemone.node.scaling.set(2 - pulse, pulse, 2 - pulse)
      }
    }
    const fishBudget = uwQuality === 0 ? uwFish.length : uwQuality === 1 ? 16 : uwQuality === 2 ? 8 : 0
    uwFish.forEach((fish, i) => {
      const enabled = i < fishBudget
      fish.node.setEnabled(enabled)
      if (!enabled) return
      const angle = t * fish.speed + fish.phase
      let fx = fish.cx + Math.cos(angle) * fish.r
      const fy = fish.cy + Math.sin(t * 1.7 + fish.bobPhase) * 0.35
      let fz = fish.cz + Math.sin(angle) * fish.r
      const dx = fx - playerPose.x
      const dz = fz - playerPose.z
      const dist = Math.hypot(dx, dz)
      if (dist < 6 && dist > 0.001) {
        const push = (6 - dist) * 0.9
        fx += (dx / dist) * push
        fz += (dz / dist) * push
      }
      fish.node.position.set(fx, fy, fz)
      const dirSign = fish.speed >= 0 ? 1 : -1
      const vx = -Math.sin(angle) * dirSign
      const vz = Math.cos(angle) * dirSign
      fish.node.rotation.set(0, Math.atan2(vx, vz), 0)
      fish.tail.rotation.y = Math.sin(t * 9 + fish.bobPhase * 3) * 0.45
    })
    if (uwRay) {
      const angle = t * 0.22 + 1.2
      const rx = 18 + Math.cos(angle) * 5
      const rz = 55 + Math.sin(angle) * 5
      uwRay.node.position.set(rx, -3.3 + Math.sin(t * 0.5) * 0.3, rz)
      uwRay.node.rotation.set(0, Math.atan2(-Math.sin(angle), Math.cos(angle)) + Math.PI / 2, 0)
      const flap = Math.sin(t * 1.6) * 0.35
      uwRay.wingL.rotation.z = flap
      uwRay.wingR.rotation.z = -flap
    }
    if (uwTurtle) {
      const angle = -t * 0.12 + 0.6
      const tx = -28 + Math.cos(angle) * 3
      const tz = 47 + Math.sin(angle) * 3
      uwTurtle.position.set(tx, SEABED_TOP + 1.9 + Math.sin(t * 0.4) * 0.15, tz)
      uwTurtle.rotation.set(0, Math.atan2(Math.sin(angle), -Math.cos(angle)), 0)
    }
    for (const jelly of uwJellies) {
      const angle = t * 0.3 + jelly.phase
      jelly.node.position.set(
        jelly.cx + Math.cos(angle) * jelly.r,
        jelly.cy + Math.sin(t * 0.7 + jelly.phase) * 0.5,
        jelly.cz + Math.sin(angle) * jelly.r,
      )
      const pulse = 1 + 0.18 * Math.sin(t * 2.6 + jelly.phase * 2)
      jelly.node.scaling.set(2 - pulse, pulse, 2 - pulse)
    }
    for (const crab of uwCrabs) {
      const dx = crab.x - playerPose.x
      const dz = crab.z - playerPose.z
      const dist = Math.hypot(dx, dz)
      let tx = crab.hx
      let tz = crab.hz
      if (dist < 4 && dist > 0.001) {
        tx = crab.x + (dx / dist) * Math.min(2.5, (4 - dist) * 1.4)
        tz = crab.z + (dz / dist) * Math.min(2.5, (4 - dist) * 1.4)
      }
      crab.x += (tx - crab.x) * Math.min(1, dt * 6)
      crab.z += (tz - crab.z) * Math.min(1, dt * 6)
      crab.node.position.set(crab.x, SEABED_TOP + 0.02, crab.z)
      if (dist < 4 && dist > 0.001) crab.node.rotation.y = Math.atan2(dx, dz)
    }
    if (uwQuality < 2 && uwCausticTex) {
      uwCausticTex.uOffset = (t * 0.008) % 1
      uwCausticTex.vOffset = Math.sin(t * 0.11) * 0.05
    }
    if (uwSnellTex) {
      uwSnellTex.uOffset = (t * 0.015) % 1
      uwSnellTex.vOffset = (t * 0.006) % 1
    }
    const interval = bubbleInterval(hudState.speed, uwQuality)
    if (racing && playerPose.y < SEA_Y && !raceFxSuppressed && interval < Infinity) {
      bubbleTimer += dt
      while (bubbleTimer > interval) {
        bubbleTimer -= interval
        const bubble = bubbles[bubbleCursor++ % bubbles.length]
        const fx = Math.sin(playerPose.yaw)
        const fz = Math.cos(playerPose.yaw)
        const side = bubbleCursor % 2 ? 0.58 : -0.58
        bubble.maxLife = 0.65 + Math.random() * 0.35
        bubble.life = bubble.maxLife
        bubble.vel.set(-fx * 0.8 + (Math.random() - 0.5) * 0.4, 0.7, -fz * 0.8 + (Math.random() - 0.5) * 0.4)
        bubble.mesh.position.set(
          playerPose.x - fx * 0.6 + fz * side,
          playerPose.y + 0.45,
          playerPose.z - fz * 0.6 - fx * side,
        )
        bubble.mesh.scaling.setAll(0.4 + Math.random() * 0.45)
        bubble.mesh.setEnabled(true)
      }
    }
    for (const bubble of bubbles) {
      if (bubble.life <= 0) continue
      bubble.life -= dt
      bubble.vel.y += 1.1 * dt
      bubble.vel.scaleAndAddToRef(dt, bubble.mesh.position)
      bubble.mesh.position.x += Math.sin(t * 6 + bubble.seed) * 0.003
      if (bubble.life <= 0 || bubble.mesh.position.y > SEA_Y - 0.15) {
        bubble.life = 0
        bubble.mesh.setEnabled(false)
      }
    }
    void anySplash
  }
  const uwObserver = scene.onBeforeRenderObservable.add(() => updateUnderwaterFx(performance.now()))
  scene.onDisposeObservable.addOnce(() => scene.onBeforeRenderObservable.remove(uwObserver))

  function stepRaceFrame() {
    if (!racing) {
      stepRaceFxIdle()
      return
    }
    if (pausedAt) return
    const now = performance.now()

    if (finishingStage === 'slowmo') {
      const dt = Math.min(0.02, Math.max(0.001, (now - lastFrameAt) / 1000)) * 0.35
      lastFrameAt = now
      stepDrive(dt)
      stepRaceParticles(dt, now)
      if (now >= stageUntil) {
        finishingStage = 'podium'
        stageUntil = now + 3000
        hudState.podium = true
        arrangePodium(pendingResult?.order ?? [0, 1, 2])
      }
      return
    }

    if (finishingStage === 'podium') {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastFrameAt) / 1000))
      lastFrameAt = now
      arrangePodium(pendingResult?.order ?? [0, 1, 2])
      stepRaceParticles(dt, now)
      if (now >= stageUntil) finalizeRaceResult()
      return
    }

    if (flyoverUntil > 0) {
      if (now < flyoverUntil) {
        hudState.flyover = true
        lastFrameAt = now
        return
      }
      skipFlyover()
      return
    }

    if (countdownUntil > 0) {
      if (now < countdownUntil) {
        const rem = countdownUntil - now
        const sec = countdownSeconds(rem)
        hudState.countdown = sec
        hudState.pushOffOpen = isPushOffWindowOpen(rem)
        if (sec !== lastCountdownSent) {
          lastCountdownSent = sec
          raceAudioListener?.('countdown')
        }
        lastFrameAt = now
        return
      }
      // Green light: release the pack and apply queued push-off result.
      countdownUntil = 0
      hudState.countdown = 0
      hudState.pushOffOpen = false
      raceAudioListener?.('go')
      if (queuedPushOff === 'boost') {
        drive[0].boostUntil = extendBoostUntil(0, now, PUSH_OFF_BOOST_MS)
        drive[0].pushOffLeftSec = 0.65
        raceAudioListener?.('boost', 2)
        showCallout('pushOff', now, 1100)
      } else if (queuedPushOff === 'wobble') {
        drive[0].wobbleUntil = now + PUSH_OFF_EARLY_WOBBLE_MS
        raceAudioListener?.('rock')
      }
      raceStartAt = now
      lapStartAt = now
      lastFrameAt = now
    }

    setStartLights(2)
    const dt = Math.min(0.05, Math.max(0.001, (now - lastFrameAt) / 1000))
    lastFrameAt = now
    stepDrive(dt)
    stepRaceParticles(dt, now)
    if (drive[0].total < raceDistance) return
    finishRace(now)
    stepRaceParticles(0, now)
  }

  function setRacePaused(paused: boolean) {
    if (!racing) return
    if (paused) {
      if (!pausedAt) {
        pausedAt = performance.now()
        raceRollListener?.(0, false, false)
      }
      return
    }
    if (!pausedAt) return
    const now = performance.now()
    const span = now - pausedAt
    clock.pausedAt = pausedAt
    clock.lastFrameAt = lastFrameAt
    clock.raceStartAt = raceStartAt
    clock.lapStartAt = lapStartAt
    clock.countdownUntil = countdownUntil
    clock.boostUntil = drive[0].boostUntil
    clock.wobbleUntil = drive[0].wobbleUntil
    clock.kiteUntil = drive[0].kiteUntil
    clock.draftBoostUntil = drive[0].draftBoostUntil
    shiftRaceClock(clock, pausedAt, now)
    pausedAt = 0
    lastFrameAt = clock.lastFrameAt
    raceStartAt = clock.raceStartAt
    lapStartAt = clock.lapStartAt
    countdownUntil = clock.countdownUntil
    drive[0].boostUntil = clock.boostUntil
    drive[0].wobbleUntil = clock.wobbleUntil ?? 0
    drive[0].kiteUntil = clock.kiteUntil ?? 0
    drive[0].draftBoostUntil = clock.draftBoostUntil ?? 0
    if (flyoverUntil > 0) flyoverUntil += span
    if (stageUntil > 0) stageUntil += span
    for (let i = 1; i < drive.length; i++) {
      if (drive[i].boostUntil > 0) drive[i].boostUntil += span
      if (drive[i].wobbleUntil > 0) drive[i].wobbleUntil += span
      if (drive[i].kiteUntil > 0) drive[i].kiteUntil += span
      if (drive[i].draftBoostUntil > 0) drive[i].draftBoostUntil += span
    }
    for (const slot of allLanternSlots) if (slot.respawnAt > 0) slot.respawnAt += span
  }

  function startRace(opts?: RaceStartOptions): Promise<RaceResult> {
    if (racePromise) return racePromise
    resetGrid(opts)
    pausedAt = 0
    const now = performance.now()
    raceStartAt = now
    lastFrameAt = now
    if (opts?.flyover && !reducedMotion) {
      flyoverUntil = now + 3000
      countdownUntil = 0
      hudState.flyover = true
      hudState.countdown = 0
    } else {
      flyoverUntil = 0
      countdownUntil = now + 3000
      hudState.countdown = countdownSeconds(3000)
      lastCountdownSent = hudState.countdown
      raceAudioListener?.('countdown')
    }
    setStartLights(1)
    clearRaceFx()
    raceFxPool.setEnabled(false)
    racing = true
    racePromise = new Promise<RaceResult>((resolve) => { settle = resolve })
    return racePromise
  }

  // Cemetery animation: a soft veil of scene fog settles over the island as a
  // visitor walks in, banks of mist hang over the walks ahead and melt away as
  // the visitor comes near, the oil lanterns gutter, planted incense smokes,
  // the rite markers pulse and go out one by one, the chapel spirit drifts,
  // and paper lanterns float out from the bridge head into the channel. No
  // chase and no panel: the scene answers at the objects themselves.
  let cemeteryFog = 0
  let cemeteryFogAt = 0
  // The untouched city fog while the plot is under its spell. It is captured
  // before the first change and restored exactly once both the haze and the
  // gloom have lifted, so stepping off the bridge gives the city back as it
  // was.
  let cemeteryFogBase: Color3 | undefined
  let cemeteryFogBaseDensity = 0.0044
  const cemeteryFogTint = Color3.FromHexString('#9fb4be')
  const cemeteryHazeDensity = 0.024
  const cemeteryFogMix = new Color3()
  // The gloom that settles over the plot: a cold dusk tint and a thicker
  // haze, eased in as the visitor crosses the bridge (see cemeteryGloom).
  let cemeteryGloomNow = 0
  const cemeteryGloomTint = Color3.FromHexString('#0c161d')
  const cemeteryGloomDensity = 0.038
  const cemeteryGloomSky = Color3.FromHexString('#0d1822')
  // How solid the ring of cloud round the island can read from afar.
  const cemeteryShroudOpacity = 0.6
  let cemeteryShroudOn = false
  function rebaseCemeteryFog() {
    // The city atmosphere changed (day/dusk/night) while the plot was veiled:
    // take the fresh base so the veil keeps tinting the right fog and hands
    // the new one back on the way out.
    if (!cemeteryFogBase) return
    cemeteryFogBase.copyFrom(scene.fogColor)
    cemeteryFogBaseDensity = scene.fogDensity
  }
  // The Forma models arrive after the first frame; until then (or if a GLB is
  // missing) the procedural keeper, incense stick, shade planes and no charm stay.
  async function upgradeNightModels() {
    const [keeper, stick, ghost, charm] = await Promise.all([
      loadCemeteryModel(scene, 'gravekeeper'), loadCemeteryModel(scene, 'incense-stick'),
      loadCemeteryModel(scene, 'restless-ghost'), loadCemeteryModel(scene, 'spirit-charm'),
    ])
    if (scene.isDisposed) return
    if (keeper) {
      const root = new TransformNode('gravekeeper model', scene)
      root.position.set(cemeteryKeeper.x, walkSurfaceY(cemeteryKeeper.x, cemeteryKeeper.z), cemeteryKeeper.z)
      for (const node of keeper.instantiateModelsToScene((name) => `gravekeeper ${name}`, false).rootNodes) node.parent = root
      for (const mesh of root.getChildMeshes()) {
        mesh.isPickable = false
        const lamp = mesh.material
        if (lamp && lamp.name === 'keeper lantern glow' && 'emissiveColor' in lamp && 'albedoColor' in lamp) {
          ;(lamp as { emissiveColor: Color3 }).emissiveColor = (lamp as unknown as { albedoColor: Color3 }).albedoColor.clone()
        }
      }
      for (const mesh of nightKeeperFallback) mesh.setEnabled(false)
    }
    if (stick) {
      const root = new TransformNode('night incense stick model', scene)
      for (const node of stick.instantiateModelsToScene((name) => `night stick ${name}`, false).rootNodes) node.parent = root
      for (const mesh of root.getChildMeshes()) mesh.isPickable = false
      root.setEnabled(false)
      nightStickModel = root
    }
    if (ghost) {
      for (const shade of cemeteryGhosts) {
        if (!shade.nightOnly) continue
        const entries = ghost.instantiateModelsToScene((name) => `restless ghost ${name}`, false, { doNotInstantiate: true })
        const holder = new TransformNode('restless ghost model', scene)
        holder.parent = shade.mesh
        holder.position.y = -1.1
        for (const node of entries.rootNodes) node.parent = holder
        for (const mesh of holder.getChildMeshes()) { mesh.isPickable = false; mesh.visibility = 0; shade.modelMeshes.push(mesh) }
        shade.mesh.isVisible = false
      }
    }
    if (ghost) {
      for (const spook of nightSpooks) {
        const entries = ghost.instantiateModelsToScene((name) => `night spook ${spook.kind} ${spook.index} ${name}`, false, { doNotInstantiate: true })
        const holder = new TransformNode('night spook model', scene)
        holder.parent = spook.mesh
        holder.position.y = -1.1
        for (const node of entries.rootNodes) node.parent = holder
        for (const mesh of holder.getChildMeshes()) { mesh.isPickable = false; mesh.visibility = 0; spook.modelMeshes.push(mesh) }
        spook.mesh.isVisible = false
      }
    }
    if (charm) {
      const root = new TransformNode('spirit charm model', scene)
      root.scaling.setAll(1.5)
      for (const node of charm.instantiateModelsToScene((name) => `spirit charm ${name}`, false).rootNodes) node.parent = root
      for (const mesh of root.getChildMeshes()) mesh.isPickable = false
      root.setEnabled(false)
      nightCharmModel = root
    }
  }
  void upgradeNightModels()

  function animateCemetery(now: number, x: number, z: number, still: boolean) {
    const inZone = x >= cemeteryZone.x0 && x <= cemeteryZone.x1 && z >= cemeteryZone.z0 && z <= cemeteryZone.z1
    const fogTarget = inZone ? 1 : 0
    const dt = cemeteryFogAt ? Math.min(0.1, Math.max(0.001, (now - cemeteryFogAt) / 1000)) : 0.016
    cemeteryFogAt = now

    // The gate fright: one scare on the step in from the bridge, latched until
    // the visitor crosses back out, so it never repeats among the graves.
    const prevX = cemeteryPrevX
    const prevZ = cemeteryPrevZ
    cemeteryPrevX = x
    cemeteryPrevZ = z
    if (z > cemeteryLand.z1 + 0.5) cemeteryScareArmed = true
    if (cemeteryScareArmed && prevZ !== undefined && cemeteryGateCrossed(prevZ, z, x)) {
      cemeteryScareArmed = false
      cemeteryScareAt = now
      const dx = x - (prevX ?? x)
      const dz = z - prevZ
      const len = Math.hypot(dx, dz)
      if (len > 1e-4) {
        cemeteryScareDirX = dx / len
        cemeteryScareDirZ = dz / len
      }
    }

    // Gloom: the plot sags into a cold dusk as the visitor crosses the
    // bridge, and lifts again as soon as they step off it back to the city.
    const gloomTarget = cemeteryGloom(x, z)
    const atmosphereActive = fogTarget > 0 || cemeteryFog > 0 || gloomTarget > 0 || cemeteryGloomNow > 0 || cemeteryFogBase !== undefined || nightDawnAt > 0
    const dawn = nightDawnAt > 0 ? dawnLevel((now - nightDawnAt) / 1000) : 0
    if (nightDawnAt > 0 && now - nightDawnAt > 12000) nightDawnAt = 0
    if (atmosphereActive) {
      if (!cemeteryFogBase) {
        cemeteryFogBase = scene.fogColor.clone()
        cemeteryFogBaseDensity = scene.fogDensity
      }
      if (still) {
        cemeteryFog = fogTarget
        cemeteryGloomNow = gloomTarget
      } else {
        cemeteryFog += (fogTarget - cemeteryFog) * Math.min(1, dt * 2.2)
        if (Math.abs(fogTarget - cemeteryFog) < 0.002) cemeteryFog = fogTarget
        cemeteryGloomNow += (gloomTarget - cemeteryGloomNow) * Math.min(1, dt * 2.2)
        if (Math.abs(gloomTarget - cemeteryGloomNow) < 0.002) cemeteryGloomNow = gloomTarget
      }
      // Mist over the walks first, then the cold dusk over the whole plot;
      // both are measured from the stored city fog, never from the last frame.
      Color3.LerpToRef(cemeteryFogBase, cemeteryFogTint, cemeteryFog * 0.9, cemeteryFogMix)
      let density = cemeteryFogBaseDensity + (cemeteryHazeDensity - cemeteryFogBaseDensity) * cemeteryFog
      Color3.LerpToRef(cemeteryFogMix, cemeteryGloomTint, cemeteryGloomNow * 0.72, scene.fogColor)
      density += (cemeteryGloomDensity - density) * cemeteryGloomNow * 0.8
      scene.fogDensity = density
      if (fogTarget === 0 && cemeteryFog === 0 && gloomTarget === 0 && cemeteryGloomNow === 0) {
        scene.fogColor.copyFrom(cemeteryFogBase)
        scene.fogDensity = cemeteryFogBaseDensity
        cemeteryFogBase = undefined
      }
    }

    // The overcast veil tinting the sky above the plot while the gloom holds.
    if (cemeterySkyVeil && cemeterySkyMat) {
      const veilOn = cemeteryGloomNow > 0.002
      if (veilOn) {
        cemeterySkyMat.emissiveColor.copyFrom(cemeteryGloomSky)
        // At dawn the veil lifts and warms toward a pale gold.
        if (dawn > 0) cemeterySkyMat.emissiveColor.set(cemeteryGloomSky.r + (1 - cemeteryGloomSky.r) * dawn * 0.9, cemeteryGloomSky.g + (0.85 - cemeteryGloomSky.g) * dawn * 0.9, cemeteryGloomSky.b + (0.55 - cemeteryGloomSky.b) * dawn * 0.9)
        cemeterySkyMat.alpha = Math.min(0.82, cemeteryGloomNow * 0.8) * (1 - dawn * 0.7)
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
    if (!visible) {
      // Park every animated cemetery mesh once the visitor is well clear, so
      // the transparent mist and smoke cost nothing from across the channel.
      if (cemeteryActive) {
        for (const mesh of [
          ...cemeteryMistMeshes, ...cemeteryPoolMeshes, ...cemeterySmoke,
          ...cemeteryMarkers, ...cemeteryWispMeshes, ...cemeteryRewardParts,
        ]) mesh.setEnabled(false)
        cemeteryRewardPlane?.setEnabled(false)
        cemeteryLight?.setEnabled(false)
        for (const ghost of cemeteryGhosts) {
          ghost.lungeAt = 0
          ghost.wake = 0
          ghost.mesh.setEnabled(false)
          ghost.mat.alpha = 0
        }
        if (cemeteryScareAt > 0) {
          cemeteryScareAt = 0
          cemeteryScareDark = 0
          cemeteryScareFace?.setEnabled(false)
          cemeteryScareFlash?.setEnabled(false)
          if (cemeteryScareFaceMat) cemeteryScareFaceMat.alpha = 0
          if (cemeteryScareFlashMat) cemeteryScareFlashMat.alpha = 0
        }
        for (let i = 0; i < cemeteryFloatRoots.length; i++) {
          if (cemeteryFloatAt[i] === 0) cemeteryFloatRoots[i].setEnabled(false)
        }
        cemeteryActive = false
      }
      return atmosphereActive || cemeteryScareAt > 0 || (shroudDrawn && !still)
    }
    const shroudMoving = shroudDrawn && !still
    if (now - cemeteryFrameAt < 33) return atmosphereActive || cemeteryScareAt > 0 || shroudMoving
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
    // Oil lanterns: the flame tilts and dies as the visitor walks up and
    // flares back once they walk away; it flickers the rest of the time.
    for (let i = 0; i < cemeteryFlames.length; i++) {
      const base = cemeteryLanternBase[i]
      const lit = still ? 1 : Math.max(dawn, Math.max(0, Math.min(1, (Math.hypot(x - base[0], z - base[1]) - 1.8) / 2.2)))
      const flame = cemeteryFlames[i]
      const flicker = still ? 1 : 0.86 + 0.14 * Math.sin(now / 74 + i * 1.9) + 0.06 * Math.sin(now / 23 + i)
      flame.setEnabled(lit > 0.02)
      flame.scaling.set(0.62 + lit * 0.38, Math.max(0.06, lit) * (0.72 + lit * 0.28) * flicker, 0.62 + lit * 0.38)
      flame.rotation.z = still ? 0 : (1 - lit) * (i % 2 ? 0.46 : -0.46) * (0.6 + 0.4 * Math.sin(now / 190 + i))
      const glow = (0.16 + lit * 0.9) * flicker
      cemeteryFlameMats[i].emissiveColor.set(glow, glow * 0.58, glow * 0.22)
    }
    // A planted incense stick smokes: three pale puffs climb from its grave
    // and thin out as they rise into the mist.
    for (let i = 0; i < cemeterySmoke.length; i++) {
      const grave = (i / 3) | 0
      const puff = i - grave * 3
      const mesh = cemeterySmoke[i]
      const lit = visible && (cemeteryIncense & (1 << grave)) !== 0
      mesh.setEnabled(lit)
      if (!lit) continue
      const base = cemeterySmokeBase[i]
      const rise = still ? 0.45 : (t * 0.42 + puff / 3 + grave * 0.21) % 1
      mesh.position.set(
        base[0] + Math.sin(t * 1.4 + puff * 2.1 + grave) * 0.16 * rise,
        base[1] + rise * 2.1,
        base[2] + Math.cos(t * 1.1 + puff * 1.7) * 0.12 * rise,
      )
      mesh.scaling.setAll(0.5 + rise * 0.9)
      mesh.visibility = (1 - rise) * (still ? 0.32 : 0.5)
    }
    // Rite markers: an ember ring breathes over the bowl and the old family
    // graves; each goes out once its stick is planted. The bowl marker fades
    // as soon as the visitor takes a stick.
    for (let i = 0; i < cemeteryMarkers.length; i++) {
      const base = cemeteryMarkerBase[i]
      const slot = base[3]
      const spent = (cemeteryIncense & 128) === 0 || (slot < cemeteryNightGraves.length ? (cemeteryIncense & (1 << slot)) !== 0 : (cemeteryIncense & 64) !== 0)
      const mesh = cemeteryMarkers[i]
      if (spent) {
        mesh.setEnabled(false)
        continue
      }
      mesh.setEnabled(true)
      const pulse = 0.62 + 0.38 * Math.sin(t * 1.7 + slot * 1.3)
      mesh.visibility = pulse * (i % 2 ? 0.55 : 0.9)
      if (i % 2 === 0 && !still) mesh.rotation.z = t * 0.5 + slot
      if (i % 2 === 1) mesh.scaling.y = 0.86 + pulse * 0.2
    }
    // The chapel spirit: a pale wisp that breathes over the steps until the
    // rite settles, then lifts away.
    {
      const spent = (cemeteryIncense & 63) === 63
      const lift = spent ? Math.min(1, (now - cemeteryRewardTime) / 6000) : 0
      const baseY = 2.0 + Math.sin(t * 0.8) * 0.22
      for (let i = 0; i < cemeteryWispMeshes.length; i++) {
        const mesh = cemeteryWispMeshes[i]
        if (spent && lift >= 1) {
          mesh.setEnabled(false)
          continue
        }
        mesh.setEnabled(true)
        mesh.position.y = (i === 0 ? baseY : baseY - 0.6) + (spent ? lift * 3.2 : 0)
        mesh.visibility = (i === 0 ? 0.34 : 0.22) * (1 - lift) * (still ? 1 : 0.8 + 0.2 * Math.sin(t * 1.1 + i))
      }
    }
    // Restless shades at the graves: each surfaces as the visitor comes near,
    // sways and flickers, drifts after them, and if walked through dives at the
    // eye with a scream before fading back into the dark.
    for (const ghost of cemeteryGhosts) {
      const d = Math.hypot(x - ghost.homeX, z - ghost.homeZ)
      const lunging = ghost.lungeAt > 0
      const lungeAge = lunging ? (now - ghost.lungeAt) / 1000 : 0
      if (lunging && lungeAge > 1.15) {
        ghost.lungeAt = 0
        ghost.coolUntil = now + 6000
        ghost.wake = 0
        ghost.mesh.setEnabled(false)
        ghost.mat.alpha = 0
        continue
      }
      if (ghost.nightOnly && !(nightOn && bitersAwake(nightEmber))) {
        ghost.lungeAt = 0
        ghost.wake = 0
        ghost.mesh.setEnabled(false)
        ghost.mat.alpha = 0
        continue
      }
      if (!visible || (d > 18 && !lunging)) {
        ghost.wake = 0
        ghost.mesh.setEnabled(false)
        ghost.mat.alpha = 0
        continue
      }
      if (lunging) {
        // The dive is framed by the eye, not the grave, so it fills the view.
        const cam = scene.activeCamera
        const dir = cam ? cam.getDirection(Vector3.Forward()) : new Vector3(0, 0, -1)
        const origin = cam ? cam.position : new Vector3(x, 1.7, z)
        const k = Math.min(1, lungeAge / 0.16)
        const dist = 3.2 - k * 2.1
        ghost.mesh.setEnabled(true)
        ghost.mesh.position.set(origin.x + dir.x * dist, origin.y + dir.y * dist - 0.2, origin.z + dir.z * dist)
        ghost.mesh.scaling.setAll(0.85 + k * 1.15)
        ghost.mat.diffuseTexture = cemeteryGhostScreamTex ?? cemeteryGhostTex ?? null
        const fade = lungeAge < 0.72 ? 1 : Math.max(0, 1 - (lungeAge - 0.72) / 0.43)
        ghost.mat.alpha = fade * (still ? 0.7 : 0.95)
        continue
      }
      ghost.mat.diffuseTexture = cemeteryGhostTex ?? null
      ghost.wake = Math.max(0, Math.min(1, ghost.wake + dt * (d < 15 ? 1.4 : -1.6)))
      if (ghost.wake <= 0.01) {
        ghost.mesh.setEnabled(false)
        ghost.mat.alpha = 0
        continue
      }
      ghost.mesh.setEnabled(true)
      const baseX = ghost.homeX + (still ? 0 : Math.sin(t * 0.6 + ghost.phase) * 0.55)
      const baseZ = ghost.homeZ + (still ? 0 : Math.cos(t * 0.45 + ghost.phase) * 0.55)
      const pull = Math.max(0, Math.min(1, (9 - d) / 7)) * 0.85
      const len = Math.max(0.001, Math.hypot(baseX - x, baseZ - z))
      const keepX = x + ((baseX - x) / len) * 2.2
      const keepZ = z + ((baseZ - z) / len) * 2.2
      ghost.mesh.position.set(
        baseX + (keepX - baseX) * pull,
        1.2 + ghost.wake * 0.25 + (still ? 0 : Math.sin(t * 1.3 + ghost.phase) * 0.16) - pull * 0.15,
        baseZ + (keepZ - baseZ) * pull,
      )
      ghost.mesh.scaling.setAll(0.85 + ghost.wake * 0.2)
      const flicker = still ? 1 : 0.7 + 0.3 * Math.sin(t * 2.1 + ghost.phase * 3)
      ghost.mat.alpha = ghost.wake * 0.5 * flicker
      if (!still && d < 1.7 && now > ghost.coolUntil) {
        ghost.lungeAt = now
        if (nightOn) nightTouch?.(0)
      }
    }
    // The night clock and the portraits: the giant stick shortens and its ember
    // reddens as time runs out; a headstone portrait clears once wiped, and the
    // unwiped ones turn hollow-eyed after half the night.
    if (nightStick && nightEmberTip) {
      const on = nightOn && visible
      nightStick.setEnabled(on && !nightStickModel)
      nightStickModel?.setEnabled(on)
      nightEmberTip.setEnabled(on)
      if (on) {
        const h = Math.max(0.2, 4.4 * nightEmber)
        nightStick.scaling.y = h / 4.4
        nightStick.position.set(cemeteryGateX - 3.4, h / 2, -21.4)
        if (nightStickModel) {
          nightStickModel.scaling.y = h / 4.47
          nightStickModel.position.set(cemeteryGateX - 3.4, 0, -21.4)
        }
        nightEmberTip.position.set(cemeteryGateX - 3.4, h + 0.05, -21.4)
        const flicker = still ? 1 : 0.8 + 0.2 * Math.sin(now / 80) + 0.1 * Math.sin(now / 27)
        nightEmberTip.scaling.setAll((0.9 + nightHurt * 0.1) * flicker)
      }
    }
    if (nightCharmModel) {
      const show = nightOn && nightCharm && visible
      nightCharmModel.setEnabled(show)
      if (show) {
        const cam = scene.activeCamera
        // A reused scratch vector: nothing is allocated per frame for the charm.
        if (cam) cam.getDirectionToRef(Vector3.RightReadOnly, nightScratch)
        else nightScratch.copyFrom(Vector3.RightReadOnly)
        nightCharmModel.position.set(x + nightScratch.x * 0.5, 1.15, z + nightScratch.z * 0.5)
        nightCharmModel.rotation.y = still ? 0 : Math.sin(t * 1.8) * 0.5
        nightCharmModel.rotation.z = still ? 0 : Math.sin(t * 2.3) * 0.12
      }
    }
    // Spooks: wanderers surface and fade between the rows, the chaser follows
    // a visitor who is out in the open, a riser lifts out of its mound.
    const night = nightOn && visible
    if (night && !nightWasOn) {
      for (const spook of nightSpooks) { spook.x = chaseHome.x; spook.z = chaseHome.z; spook.riseAt = 0; spook.coolUntil = now + 3000 }
    }
    nightWasOn = night
    const safe = night && smokeAtSteps(nightSteps, x, z)
    for (const spook of nightSpooks) {
      let alpha = 0
      if (night) {
        if (spook.kind === 'wander') {
          const p = wanderPoint(spook.index, t)
          spook.x = p.x
          spook.z = p.z
          alpha = wanderAlpha(spook.index, still ? 3 : t) * (safe ? 0.4 : 1)
          spook.mesh.position.set(p.x, 1.25 + (still ? 0 : Math.sin(t * 1.2 + spook.index) * 0.18), p.z)
        } else if (spook.kind === 'chase') {
          const d = Math.hypot(x - spook.x, z - spook.z)
          if (d < 16 && !safe && now > spook.coolUntil) {
            const step = Math.min(d, chaseSpeed(nightHurt, bitersAwake(nightEmber)) * dt)
            spook.x += ((x - spook.x) / Math.max(0.001, d)) * step
            spook.z += ((z - spook.z) / Math.max(0.001, d)) * step
            alpha = Math.min(0.8, (16 - d) / 9)
            if (d < 1.4) {
              nightTouch?.(0)
              spook.coolUntil = now + 7000
              spook.x = chaseHome.x
              spook.z = chaseHome.z
            }
          } else if (now <= spook.coolUntil) {
            alpha = 0
          } else {
            alpha = safe ? 0.12 : 0
          }
          spook.mesh.position.set(spook.x, 1.2 + (still ? 0 : Math.sin(t * 1.6) * 0.15), spook.z)
        } else {
          const gx = nightGraveX(spook.index)
          const gz = nightGraveZ(spook.index) - 0.9
          if (spook.riseAt === 0 && now > spook.coolUntil && (nightSteps[spook.index] ?? 0) < 3 && Math.hypot(x - gx, z - gz) < 4.5) spook.riseAt = now
          const age = spook.riseAt > 0 ? (now - spook.riseAt) / 1000 : 0
          const h = riseHeight(age)
          if (spook.riseAt > 0 && h === 0 && age > 1) { spook.riseAt = 0; spook.coolUntil = now + 9000 }
          alpha = 0.8 * Math.min(1, h * 2)
          spook.mesh.position.set(gx, -1.3 + h * 2.5, gz)
        }
      }
      spook.mat.alpha = alpha
      spook.mesh.setEnabled(alpha > 0.01)
      if (spook.modelMeshes.length > 0) {
        const shown = Math.min(1, alpha * 1.7)
        for (const mesh of spook.modelMeshes) mesh.visibility = shown
      }
    }
    for (const ghost of cemeteryGhosts) {
      if (ghost.modelMeshes.length === 0) continue
      const shown = Math.min(1, ghost.mat.alpha * 1.7)
      for (const mesh of ghost.modelMeshes) mesh.visibility = shown
    }
    for (let i = 0; i < nightPortraits.length; i++) {
      const portrait = nightPortraits[i]
      const step = nightSteps[i] ?? 0
      portrait.mat.alpha = nightOn || step === 3 ? (step >= 1 ? 1 : 0.4) : 0.4
      const hollow = nightOn && step < 3 && (step === 0 && nightEmber < 0.5 || i === 1 || i === 4) && (step === 0)
      // A watcher's eyes follow the visitor once the headstone is wiped.
      const look = portrait.gaze && step >= 1 && step < 3 && Math.hypot(x - nightGraveX(i), z - nightGraveZ(i)) < 9
        ? portrait.gaze[gazeFor(nightGraveX(i), x) + 1] : portrait.calm
      portrait.mat.diffuseTexture = hollow ? portrait.hollow : look
    }
    // The rite is paid: a warm burst lifts off the old stone and the reward
    // floats in the air for a few seconds.
    if (cemeteryRewardTime > 0) {
      const age = (now - cemeteryRewardTime) / 1000
      const live = age < 4.2
      if (cemeteryRewardPlane && cemeteryRewardMat) {
        cemeteryRewardPlane.setEnabled(live)
        if (live) {
          const k = Math.min(1, age / 0.35)
          cemeteryRewardPlane.position.y = 2.0 + age * 0.42
          cemeteryRewardMat.alpha = age > 3.0 ? Math.max(0, (4.2 - age) / 1.2) : k
          cemeteryRewardPlane.scaling.setAll(0.7 + k * 0.3)
        }
      }
      for (let i = 0; i < cemeteryRewardParts.length; i++) {
        const mesh = cemeteryRewardParts[i]
        if (!live) {
          mesh.setEnabled(false)
          continue
        }
        mesh.setEnabled(true)
        const base = cemeteryRewardBase[i]
        const k = Math.min(1, age / 1.6)
        mesh.position.set(
          cemeteryRewardAt.x + base[0] * (0.4 + k * 1.4),
          0.9 + k * 1.6 + base[1] * 0.3,
          cemeteryRewardAt.z + base[2] * (0.4 + k * 1.4),
        )
        mesh.visibility = Math.max(0, 1 - k)
      }
    }
    // The gate fright plays out in front of the eye, not the feet: the face
    // rushes down the view ray out of the dark, swelling past the edges of the
    // screen while the view strobes black and red, then both melt away and the
    // lantern light comes back.
    if (cemeteryScareAt > 0 && cemeteryScareFace && cemeteryScareFaceMat) {
      const age = (now - cemeteryScareAt) / 1000
      const duration = still ? 1.8 : 2.5
      if (age > duration) {
        cemeteryScareAt = 0
        cemeteryScareDark = 0
        cemeteryScareFace.setEnabled(false)
        cemeteryScareFaceMat.alpha = 0
        cemeteryScareFlash?.setEnabled(false)
        if (cemeteryScareFlashMat) cemeteryScareFlashMat.alpha = 0
      } else {
        const cam = scene.activeCamera
        const dir = cam ? cam.getDirection(Vector3.Forward()) : new Vector3(cemeteryScareDirX, 0, cemeteryScareDirZ)
        const origin = cam ? cam.position : new Vector3(x, 1.68, z)
        const fov = cam ? cam.fov : 0.8
        const aspect = cam ? scene.getEngine().getAspectRatio(cam) : 1.7
        const viewHeight = (d: number) => 2 * Math.tan(fov / 2) * d
        const strike = Math.min(1, Math.max(0, (age - 0.05) / 0.2))
        const rush = strike * strike * (3 - 2 * strike)
        // It lunges in pulses: the face snaps a step closer, backs off a hair,
        // then comes again, so the eye never settles on it.
        const pulse = still ? 0 : Math.max(0, Math.sin(age * 8.6 - 1.1)) * 0.22
        const dist = 10 - rush * (5.6 + pulse * 2.4)
        const jitter = still ? 0 : 0.26 * (1 - rush) + 0.05
        cemeteryScareFace.position.set(
          origin.x + dir.x * dist + (still ? 0 : Math.sin(age * 151) * jitter),
          origin.y + dir.y * dist + (still ? 0 : Math.sin(age * 127 + 1.3) * jitter * 0.7),
          origin.z + dir.z * dist,
        )
        // Size against the view itself, so the fright overfills the screen on
        // any window shape: a small far face that swells past the frame edges.
        cemeteryScareFace.scaling.setAll(viewHeight(dist) * (0.42 + rush * 2.1) / 3.4)
        cemeteryScareFace.setEnabled(true)
        // Hard on/off bursts once it arrives, slowing as it fades.
        const strobe = still ? 0.8 : age < 1.25 ? (Math.sin(age * 68) > -0.55 ? 1 : 0.06) : 1
        const fade = age < 1.3 ? 1 : Math.max(0, 1 - (age - 1.3) / (duration - 1.3))
        cemeteryScareFaceMat.alpha = (strike <= 0 ? 0 : 1) * strobe * fade
        if (cemeteryScareFlash && cemeteryScareFlashMat) {
          const flashDist = 1.5
          const flashHeight = viewHeight(flashDist) * 1.5
          cemeteryScareFlash.position.set(
            origin.x + dir.x * flashDist,
            origin.y + dir.y * flashDist,
            origin.z + dir.z * flashDist,
          )
          cemeteryScareFlash.scaling.set(flashHeight * aspect, flashHeight, 1)
          cemeteryScareFlash.setEnabled(true)
          // Red-black pulses at the start, then one long red-out that melts.
          const strobe = still
            ? Math.max(0, 0.6 * (1 - age / 1.4))
            : age < 0.7
              ? (Math.sin(age * 52) > 0 ? 0.95 : 0.12)
              : Math.max(0, 0.9 * (1 - (age - 0.7) / 1.2))
          cemeteryScareFlashMat.alpha = strobe
        }
        cemeteryScareDark = still
          ? age < 0.3 ? 0.7 : Math.max(0, 0.7 - (age - 0.3))
          : age < 0.5 ? 1 : Math.max(0, 1 - (age - 0.5) / 0.9)
      }
    }
    // Floating lanterns: each drifts out from the bridge head along the sea
    // channel and fades into the mist; with the motion reduced they drift
    // level, without bobbing or spinning.
    for (let i = 0; i < cemeteryFloatRoots.length; i++) {
      const at = cemeteryFloatAt[i]
      if (at === 0) continue
      if (now - at >= cemeteryFloatLife * 1000) {
        cemeteryFloatAt[i] = 0
        cemeteryFloatRoots[i].setEnabled(false)
        continue
      }
      if (!cemeteryFloatRoots[i].isEnabled()) cemeteryFloatRoots[i].setEnabled(true)
      const lane = cemeteryFloatLanes[i]
      const k = floatDrift(at, now)
      const bob = still ? 0 : Math.sin(now / 900 + i * 1.3) * 0.05
      const fade = floatFade(at, now)
      const root = cemeteryFloatRoots[i]
      root.position.set(
        lane[0] + (cemeteryFloatEnd.x - lane[0]) * k,
        SEA_Y + 0.02 + bob - (1 - fade) * 0.12,
        lane[1] + (cemeteryFloatEnd.z - lane[1]) * k,
      )
      if (!still) root.rotation.y = (now * 0.0006 + i * 0.9) % (Math.PI * 2)
      const parts = cemeteryFloatParts[i]
      for (let p = 0; p < parts.length; p++) parts[p].visibility = fade
    }
    // A warm lantern light that follows the visitor down the avenue.
    if (cemeteryLight) {
      cemeteryLight.setEnabled(visible)
      if (visible) {
        cemeteryLight.position.set(x, 3.1, z)
        cemeteryLight.intensity = (still ? 0.62 : 0.6 + 0.16 * Math.sin(now / 80) + 0.07 * Math.sin(now / 23)) * (1 - cemeteryScareDark * 0.97) * (1 + dawn * 1.6)
      }
    }
    return visible || atmosphereActive || cemeteryScareAt > 0 || shroudMoving
  }

  return { ground, windows, signs, extra, raceTrim, raceLights, coinMeshes, racers, raceRoot, landing: cityLanding, startRace, quitRace, setRacePaused, boostRace, triggerRaceAction, useRaceItem, skipFlyover, setSteer, setBoost, setRaceEquippedParts: applyEquippedParts, racerPose, stepRaceFrame, setCoinListener, setRaceAudioListener, raceHud, setUnderwaterQuality, setRaceFxEnabled, clearRaceFx: clearRaceParticles, stepRaceFxIdle, animateCemetery, rebaseCemeteryFog, setCemeteryIncense, setCemeteryNight, setCemeteryTouchListener, releaseCemeteryFloat, grandPrix: gpStats }
}
