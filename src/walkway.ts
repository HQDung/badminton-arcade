import { Material } from '@babylonjs/core/Materials/material'
import {
  festivalProgressEvent,
  festivalReturnEvent,
  fishingPhotosEvent,
  fishingStore,
  loadFestival,
} from './games/sunset-catch'
import { buildAquarium } from './aquarium'
import { animateFestivalDock, bindFestivalJoint, type DockMotion } from './festivalDock.hot'
import { makeMooredShip, shipWaterline } from './mooredShip'
import { OceanSunGlint, type ShoreBounds } from './oceanSunGlint'
import { stepFlocks, stepSeaBreeze } from './seaBreeze.hot'
import { floraPieces } from './safariShapes'
import { dressCoast } from './coastalDetails'
import { buildCoastalLight } from './coastalLight'
import { makeMountainBackdrop } from './mountainRange'
import { DynamicTexture } from '@babylonjs/core/Materials/Textures/dynamicTexture'
import { CreatePlane } from '@babylonjs/core/Meshes/Builders/planeBuilder'
import { loadCopy, type Locale } from './i18n'
import { Texture } from '@babylonjs/core/Materials/Textures/texture'
import { Constants } from '@babylonjs/core/Engines/constants'
import { Color3 } from '@babylonjs/core/Maths/math.color'
import { GlowLayer } from '@babylonjs/core/Layers/glowLayer'
import '@babylonjs/core/Layers/effectLayerSceneComponent'
import { Matrix, Quaternion, Vector3 } from '@babylonjs/core/Maths/math.vector'
import type { DirectionalLight } from '@babylonjs/core/Lights/directionalLight'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import { Mesh } from '@babylonjs/core/Meshes/mesh'
import type { AbstractMesh } from '@babylonjs/core/Meshes/abstractMesh'
import { VertexBuffer } from '@babylonjs/core/Buffers/buffer'
import { CreateGround } from '@babylonjs/core/Meshes/Builders/groundBuilder'
import { RegisterThinInstanceMesh } from '@babylonjs/core/Meshes/thinInstanceMesh.pure'
import type { Scene } from '@babylonjs/core/scene'
import { makeCourtyard, type StallFallback } from './courtyard'
import { makeCity } from './city'
import { concertBridge, concertStageAnchor, concertStageLot } from './games/tuan-tour/layout'
import { casiloSite } from './casiloLayout'
import { makeCasiloCity } from './casiloCity'
import { makeGate, makeGateDeck } from './farGate'
import { farGate } from './gateLayout'
import { cityOnly } from './otherSide'
import { makeFolkStage, type FolkEvents } from './folkStage'
import type { ParkPlantId } from './friends'
import { makeParkStage, type ParkAct, type ParkSpot } from './parkStage'
import { makeConcertStage } from './games/tuan-tour/rendering/stage'
import { makeDuck } from './lobbyAvatar'
import { gymSign } from './games/badminton/rendering/court/gym'
import { writeVisitorPose, writeButterflyPose } from './outdoor.hot'
import { butterflyOffset, lanternGlowLevel, sailboatX, visitorStateAt, type VisitorPath } from './outdoor'
import { deckColors, makeOceanRippleTexture, makePlazaPaverTexture, makeStadiumSky, plazaPaverUv, sunDisc } from './sunsetSky'
import { boostLanternMaterials } from './lanternGlow'
import { skyVisible } from './skyVisibility.hot'
import { NEON_SKY_WIDTH, neonRaceViewLayer, paintNeonSkyDome, type SkyCanvas } from './games/wheelchair-race/rendering/neon/raceNeon'
import type { CupRaceVariant } from './games/wheelchair-race/modes/raceModes'
import { ShadowGenerator } from '@babylonjs/core/Lights/Shadows/shadowGenerator'
import { circusTent, tentThings } from './circusLayout'
import { boxingRing, boxingThings } from './boxingLayout'
import { buildCityBoxingRing } from './games/boxing/rendering/boxingRingMeshes'
import { standingTent } from './circusShapes'
import { flightRing } from './flightLayout'
import { flightLandmark } from './flightShapes'
import { makeFlightSign } from './flightSign'
import { MirrorTexture } from '@babylonjs/core/Materials/Textures/mirrorTexture'
import { Plane } from '@babylonjs/core/Maths/math.plane'
import { FresnelParameters } from '@babylonjs/core/Materials/fresnelParameters'
import { blockPattern, isLeafClump, patternIndex, type BlockPattern } from './blockStyle'
import { makeBlockAtlas } from './blockAtlas'
import { attachBlockMaterial } from './blockMaterial'
import { attachFlatTone, flatTone } from './flatTone'
import { clubLink } from './cityPlan'
import { adoptThings, dimGlow, setGhostMaker } from './seeThrough'
import { setMeshExcluded } from './activeCandidates'
import { blockBounds, groupBlocks } from './sceneObjects'
import type { ShaderFx } from './perf'
import { stadiumFrontRim, stadiumHalfWidth, stadiumSideStart } from './stadiumLayout'
import { fxBumps, fxClouds, fxUniforms, stepShaderFx } from './shaderFx.hot'
import type { EntryModule } from './entryModuleModels'
import type { StaticPlacement } from './staticPlacement'
import { vector, type makeGeometry } from './geometry'
import { aisleEndZ, cityEnterables, cityKitePark, dockSurfaceY, setFestivalCrane, balconyOffset, clubStops, cityGate, plaza, roof, roofHeight, scenery, shelter, sideAisles, stalls, terrace, shipGangway, shipMooring, shipDeckY, mooredShipHeightScale, mooredShipWidthScale, gangwayStartX, gangwayEndX, gangwaySlope, walkSurfaceY, wallZ, doorHalf, type Rect, type Stall, parkPlan,
} from './walkmap'
import { buildFishingWharf } from './fishingWharf'
import * as items from './itemShapes'
import * as club from './clubShapes'
import * as build from './buildingShapes'
import { cutIntoCells, thinAfar } from './meshCells'
import { keepStillShadows } from './stillShadows'
import { forTheWorld, placed, ringData, roundedRect } from './roundShapes'
import * as scenes from './sceneryShapes'
import type { Piece } from './peopleShapes'
import { dockOrigin, dockTurn, fromWharf, originalWharfGate, wharfBridge, wharfTurn, toDockX, toDockZ, wharfLamps } from './wharfLayout'

export type ParkEvents = { spot(spot: ParkSpot | null): void; done(plant: ParkPlantId, act: ParkAct): void; sound(kind: 'shake' | 'water' | 'fill' | 'please' | 'heart'): void }
const quietFolk: FolkEvents = { cured() {}, near() {}, sound() {} }
const quietPark: ParkEvents = { spot() {}, done() {}, sound() {} }
// Everything outside the foyer plus the foyer furniture. Built only when the player first picks "Đi dạo".
export function buildWalkway(scene: Scene, geometry: ReturnType<typeof makeGeometry>, sunsetKey: DirectionalLight, onShipLoaded: () => void, neonTrack = false, folkEvents?: FolkEvents, parkEvents?: ParkEvents) {
  // Block repeated scene-wide material invalidation during construction. Restoring
  // the caller's setting keeps Babylon's normal dirty-update behavior.
  const previousBlockMaterialDirtyMechanism = scene.blockMaterialDirtyMechanism
  scene.blockMaterialDirtyMechanism = true
  try {
    return forTheWorld(() => buildWalkwayContents(scene, geometry, sunsetKey, onShipLoaded, neonTrack, folkEvents, parkEvents))
  } finally {
    scene.blockMaterialDirtyMechanism = previousBlockMaterialDirtyMechanism
  }
}

function buildWalkwayContents(scene: Scene, geometry: ReturnType<typeof makeGeometry>, sunsetKey: DirectionalLight, onShipLoaded: () => void, neonTrack = false, folkEvents: FolkEvents = quietFolk, parkEvents: ParkEvents = quietPark) {
  RegisterThinInstanceMesh()
  const { box, prop, leaves: leafClump, paint } = geometry
  const solid = paint('walkway solid', '#ffffff')
  const blockAtlas = makeBlockAtlas(scene)
  attachBlockMaterial(solid, blockAtlas)
  attachFlatTone(solid)
  const glow = paint('walkway glow', '#ffffff', 1)
  setGhostMaker(solid, () => {
    const ghost = paint('walkway see-through', '#ffffff')
    attachBlockMaterial(ghost, blockAtlas)
    attachFlatTone(ghost)
    return ghost
  })
  const fillers: Mesh[] = []
  const lamps: Mesh[] = []
  const props = new TransformNode('club decorations', scene)
  // The parent controls scene visibility without re-enabling fallback meshes that have been replaced.
  const entryFallback = new TransformNode('entrance module fallback', scene)
  const entryModules = new Map<EntryModule['name'], EntryModule>()
  const originalParts = new Map<EntryModule['name'], Mesh[]>()
  function addModule(name: EntryModule['name'], placement: StaticPlacement) {
    const module = entryModules.get(name) ?? { name, placements: [], fallback: [] }
    module.placements.push(placement)
    entryModules.set(name, module)
    const originals = originalParts.get(name) ?? []
    originalParts.set(name, originals)
    return originals
  }

  function tint(mesh: Mesh, hex: string, pat: BlockPattern = blockPattern(hex), flutter = 0) {
    const { r, g, b } = Color3.FromHexString(hex)
    const count = mesh.getTotalVertices()
    const colors = new Float32Array(count * 4)
    for (let i = 0; i < colors.length; i += 4) colors.set([r, g, b, 1], i)
    mesh.setVerticesData(VertexBuffer.ColorKind, colors)
    // Pattern id per vertex in UV2.u — UV2 survives Mesh.MergeMeshes, custom kinds do not.
    const uv2 = new Float32Array(count * 2)
    const index = patternIndex(pat)
    for (let i = 0; i < count; i++) {
      uv2[i * 2] = index
      uv2[i * 2 + 1] = flutter
    }
    mesh.setVerticesData(VertexBuffer.UV2Kind, uv2)
    return mesh
  }
  const block = (hex: string, x: number, y: number, z: number, w: number, h: number, d: number, into = fillers, pat?: BlockPattern) => {
    const shape = !pat && isLeafClump(hex, w, h, d) ? leafClump : prop
    const mesh = tint(shape('walkway block', x, y, z, w, h, d, solid), hex, pat)
    into.push(mesh)
    return mesh
  }
  // Things with a shape of their own, in the same batches as the blocks.
  const put = (pieces: readonly Piece[], x: number, y: number, z: number, yaw = 0, into = fillers) => {
    const mesh = geometry.item('walkway block', yaw ? items.move(pieces, 0, 0, 0, yaw) : pieces, x, y, z, solid)
    into.push(mesh)
    return mesh
  }
  const centre = (r: Rect) => ({ x: (r.x0 + r.x1) / 2, z: (r.z0 + r.z1) / 2, hx: (r.x1 - r.x0) / 2, hz: (r.z1 - r.z0) / 2 })

  const teal = '#587e78'
  // Railings match the city's floor: a warm grey stone foot under charcoal metal.
  const railStone = '#a49a9b'
  const railMetal = '#403b42'
  const edge = '#284c53'
  function profile(x: number, y: number, z: number, width: number, height: number, depth: number, axis: 'x' | 'y' | 'z') {
    // The model is extruded along local Y. Align it to the original frame or rail span.
    const placement: StaticPlacement = { position: [x, y, z], scale: [width, height, depth] }
    if (axis === 'x') {
      placement.scale = [height, width, depth]
      placement.roll = Math.PI / 2
    } else if (axis === 'z') {
      placement.scale = [height, depth, width]
      placement.roll = placement.rotation = Math.PI / 2
    }
    block(edge, x, y, z, width, height, depth, addModule('profile', placement))
  }

  function signFrame(x: number, y: number, z: number, width: number, height: number, depth: number) {
    put([build.panel(edge, roundedRect(width, height, Math.min(width, height) * 0.16, 5), 0, 0, 0, depth)], x, y, z, 0, addModule('sign', {
      position: [x, y, z], scale: [width / 4.52, height / 1.075, depth / 0.12],
    }))
  }
  const copper = '#a66b50'
  const timber = '#b58360'
  const glazing = paint('club doorway glass', '#85babb', 0.14)
  glazing.alpha = 0.40
  const glass: Mesh[] = []
  for (const side of [-1, 1]) {
    glass.push(box('open glazed door leaf', side * 1.28, 1.30, 18.5, 0.06, 2.6, 1.3, glazing))
    for (const z of [17.88, 19.12]) profile(side * 1.28, 1.30, z, 0.06, 2.6, 0.06, 'y')
    for (const y of [0.035, 2.565]) profile(side * 1.28, y, 18.5, 0.06, 0.07, 1.3, 'z')
    put([items.bar('#eac786', [[0, 0, 0, 0.075, 0.055], [0, 2.66, 0, 0.075, 0.055]], { sides: 10, square: 4, ends: 0.1 })], side * (doorHalf + 0.06), 0, wallZ + 0.30)
  }
  profile(0, 2.71, wallZ + 0.33, 2.92, 0.14, 0.16, 'x')
  block('#f0d27a', 0, 2.65, wallZ + 0.32, 2.44, 0.035, 0.12, lamps)
  // The canopy has its own posts and front-facing sign.
  const entry = centre(roof)
  const [wide, deep] = [entry.hx * 2, entry.hz * 2]
  put([build.layer(edge, roundedRect(wide, deep, 0.24, 4), 0, 0, 0, 0.18), build.layer('#eac786', roundedRect(wide + 0.1, deep + 0.02, 0.26, 4), 0, 0.12, 0, 0.09)], entry.x, roofHeight, entry.z)
  put([items.bar(edge, [[-wide / 2 - 0.06, 0, 0, 0.13, 0.19], [wide / 2 + 0.06, 0, 0, 0.13, 0.19]], { sides: 14, square: 3.4, ends: 0.3 })], 0, roofHeight + 0.04, roof.z1)
  signFrame(0, roofHeight + 0.28, roof.z1 + 0.12, 4.18, 0.70, 0.24)
  const sign = gymSign(scene, geometry, 'Neighborhood Badminton Club', '#ffe3a0', 0, roofHeight + 0.28, roof.z1 + 0.25, 3.98, 0.54)
  for (const post of scenery.posts) {
    const { x, z, hx } = centre(post)
    put(build.column(hx * 0.62, roofHeight - 0.08, edge, '#d4a47c'), x, 0, z)
  }
  for (const z of [20.5, 22.15]) put([items.bar('#ffe5af', [[-1.2, 0, 0, 0.04], [1.2, 0, 0, 0.04]], { sides: 10, ends: 0.8 })], 0, roofHeight - 0.25, z, 0, lamps)

  const pavilion = centre(shelter)
  put([build.layer(edge, roundedRect(pavilion.hx * 2, pavilion.hz * 2, 0.2, 4), 0, 3, 0, 0.18), build.layer(copper, roundedRect(pavilion.hx * 2 + 0.14, pavilion.hz * 2 + 0.14, 0.24, 4), 0, 3.12, 0, 0.09)], pavilion.x, 0, pavilion.z)
  for (const post of scenery.shelterPosts) {
    const { x, z, hx } = centre(post)
    put(build.column(hx * 0.6, 2.94, timber, copper), x, 0, z)
  }
  const records = clubStops.records
  const replay = clubStops.replay
  const recordsBoard = centre(records.bounds)
  const replayBoard = centre(replay.bounds)
  // Each board stands on a moulded foot: round corners, a raised rim, worn edges.
  put([build.panel(edge, roundedRect(recordsBoard.hx * 2, 1.2, 0.14, 5), 0, 1.04, 0, 0.2), items.bar(copper, [[0, 0, 0, 0.86, 0.2], [0, 0.08, 0, 0.86, 0.2], [0, 0.13, 0, 0.8, 0.16], [0, 0.46, 0, 0.78, 0.15], [0, 0.53, 0, 0.83, 0.18]], { sides: 24, square: 8, smooth: 1, ends: 0.05 })], records.x, 0, recordsBoard.z)
  put([build.panel(edge, roundedRect(2.36, 1.31, 0.14, 5), 0, 1.67, 0, 0.19), items.bar(timber, [[0, 0, 0, 1.02, 0.17], [0, 0.1, 0, 1.02, 0.17], [0, 0.16, 0, 0.94, 0.12], [0, 0.9, 0, 0.92, 0.11], [0, 1.0, 0, 1.0, 0.13]], { sides: 24, square: 8, smooth: 1, ends: 0.05 })], replay.x, 0, replayBoard.z)
  const recordsFace = records.bounds.z1 - 0.15
  signFrame(records.x, 1.21, recordsFace - 0.040, 1.73, 0.65, 0.074)
  const recordsSign = gymSign(scene, geometry, 'Records', '#f5d69c', records.x, 1.21, recordsFace, 1.62, 0.54)
  const replayFace = replay.bounds.z1 - 0.18
  signFrame(replay.x, 1.72, replayFace - 0.040, 2.28, 1.19, 0.074)
  const replaySign = gymSign(scene, geometry, 'Highlights', '#b8d6c7', replay.x, 1.72, replayFace, 2.15, 0.99)

  // High-res 128x128 Sunset Resort pixel-art cobblestone/brick paving texture (NEAREST_SAMPLINGMODE, 1 draw call).
  const paverTex = makePlazaPaverTexture(scene)
  const paverMat = attachFlatTone(paint('sunset plaza pavers', '#ffffff'))
  paverMat.diffuseTexture = paverTex
  paverMat.specularColor = Color3.Black()

  // The stone spine reaches the court gate. The plaza shares the city's light stone slabs.
  const plot = centre(plaza)
  block('#e3c19a', 0, -0.018, 14.52, 2.08, 0.032, 10.42)
  block('#d1ab85', 0, -0.015, 8.47, 2.08, 0.032, 1.9)
  for (const x of [-0.95, 0.95]) block('#e4b371', x, 0.001, 15.15, 0.035, 0.014, 8.95)

  // Build plaza and aisles in one mesh, with UVs anchored in world space across every join.
  const positions: number[] = []
  const normals: number[] = []
  const uvs: number[] = []
  const indices: number[] = []
  const pavement = (left: number, right: number, backLeft: number, backRight: number, front: number) => {
    const first = positions.length / 3
    for (const [x, z] of [[left, front], [right, front], [left, backLeft], [right, backRight]]) {
      positions.push(x, -0.001, z)
      normals.push(0, 1, 0)
      uvs.push(...plazaPaverUv(x, z))
    }
    indices.push(first + 3, first + 1, first, first + 2, first + 3, first)
  }
  const rimX = stadiumFrontRim.map(([x]) => x)
  const plazaCuts = [plaza.x0, ...rimX.map((x) => -x), ...rimX.reverse(), plaza.x1]
  for (let i = 1; i < plazaCuts.length; i++) {
    pavement(plazaCuts[i - 1], plazaCuts[i], plaza.z0, plaza.z0, plaza.z1)
  }
  pavement(plaza.x0, -stadiumHalfWidth, aisleEndZ, aisleEndZ, plaza.z0)
  pavement(stadiumHalfWidth, plaza.x1, aisleEndZ, aisleEndZ, plaza.z0)
  for (let i = 1; i < stadiumFrontRim.length; i++) {
    const [outerX, outerZ] = stadiumFrontRim[i - 1]
    const [innerX, innerZ] = stadiumFrontRim[i]
    pavement(innerX, outerX, innerZ, outerZ, plaza.z0)
    pavement(-outerX, -innerX, outerZ, innerZ, plaza.z0)
  }
  pavement(-doorHalf, doorHalf, wallZ, wallZ, plaza.z0)
  pavement(concertStageLot.x0, concertStageLot.x1, concertStageLot.z0, concertStageLot.z0, concertStageLot.z1)
  const plazaFloor = new Mesh('sunset plaza pavers', scene)
  plazaFloor.setVerticesData(VertexBuffer.PositionKind, positions)
  plazaFloor.setVerticesData(VertexBuffer.NormalKind, normals)
  plazaFloor.setVerticesData(VertexBuffer.UVKind, uvs)
  plazaFloor.setIndices(indices)
  plazaFloor.material = paverMat
  plazaFloor.isPickable = false
  plazaFloor.freezeWorldMatrix()
  // The way in from the sea is laid with the city's streets (city.ts). Its inlaid
  // sandstone borders stop short of the terrace court, and open for the street
  // that comes in from the bridge.
  for (const side of [-1, 1]) {
    const x = side * 1.64
    const runs = side < 0 ? [[23.1, cityGate.z0], [cityGate.z1, 33.5]] : [[23.1, 33.5]]
    for (const [from, to] of runs) {
      block('#995e46', x, 0.011, (from + to) / 2, 0.19, 0.008, to - from, fillers, 'plain')
      block('#f3c58b', x, 0.016, (from + to) / 2, 0.09, 0.004, to - from, fillers, 'plain')
    }
    for (let i = 0; i < 9; i++) {
      const z = 23.5 + i * 1.2
      if (!runs.some(([from, to]) => z > from && z < to)) continue
      block('#ffe1ac', x, 0.019, z, 0.21, 0.006, 0.21, fillers, 'plain').rotation.y = Math.PI / 4
      block(i % 2 ? '#428e89' : '#c45c45', x, 0.023, z, 0.13, 0.005, 0.13, fillers, 'plain').rotation.y = Math.PI / 4
    }
  }
  for (const sx of [-9.3, 9.3]) {
    block('#4d6e38', sx, 0.003, 28.5, 12.9, 0.018, 7.6, fillers, 'grass')
    block('#688c46', sx, 0.014, 28.5, 12.3, 0.012, 7, fillers, 'grass')
  }
  // 3-tone stepped voxel hedges framing the flower beds & coastal rail edges.
  for (const bed of scenery.flowerBeds) {
    const { x, z, hx, hz } = centre(bed)
    put(club.hedge(hx * 1.9, 0.32, 0.27), x, 0.16, z - hz + 0.14)
  }
  for (const planter of scenery.planters) {
    const { x, z, hx, hz } = centre(planter)
    const width = hx * 2 + 0.11
    const depth = hz * 2 + 0.11
    const backup = addModule('planter', { position: [x, 0, z], scale: [width, 1, depth] })
    put([items.bar('#bc7b5b', [[0, 0, 0, hx * 0.94, hz * 0.9], [0, 0.42, 0, hx, hz]], { sides: 28, square: 7, ends: 0.08 }), items.bar('#efbb8c', [[0, 0.38, 0, width / 2, depth / 2], [0, 0.48, 0, width / 2, depth / 2]], { sides: 28, square: 7, ends: 0.05 })], x, 0, z, 0, backup)
    put([build.layer('#746349', roundedRect(hx * 1.76, hz * 1.76, 0.12), 0, 0.5, 0, 0.05)], x, 0, z)
  }
  for (const bed of scenery.flowerBeds) {
    const { x, z, hx, hz } = centre(bed)
    put([items.bar('#b97c60', [[0, 0, 0, hx, hz], [0, 0.17, 0, hx * 0.98, hz * 0.98]], { sides: 32, square: 9, ends: 0.03 }), build.layer('#e2ad83', roundedRect(hx * 2 + 0.06, hz * 2 + 0.06, 0.16, 5), 0, 0.17, 0, 0.09)], x, 0, z)
    // The soil is heaped a little in the middle.
    put([{ hex: '#65754c', shape: scenes.sheetData((u, v) => [(u - 0.5) * (hx * 2 - 0.2), 0.21 + 0.05 * Math.sin(u * Math.PI) * Math.sin(v * Math.PI), (0.5 - v) * (hz * 2 - 0.2)], 10, 4, 0.02) }], x, 0, z)
  }
  // Keep rail and camera boundaries at the same site edge, with a gap for the balcony.
  const railPost = [items.spun(railMetal, [[0, 0], [0.07, 0], [0.065, 0.025], [0.04, 0.05], [0.034, 0.12], [0.032, 0.42], [0.05, 0.47], [0.05, 0.53], [0, 0.53]])]
  // A low wall of stone: an eased body under a rounded coping, `long` metres along x.
  const lowWall = (long: number, high: number, deep: number) => [items.bar(railStone, [[-long / 2, high / 2 - 0.03, 0, deep / 2 - 0.03, high / 2 - 0.03], [long / 2, high / 2 - 0.03, 0, deep / 2 - 0.03, high / 2 - 0.03]], { sides: 16, square: 7, ends: 0.04 }),
    items.bar('#b3a9aa', [[-long / 2 - 0.02, high - 0.04, 0, deep / 2 + 0.015, 0.055], [long / 2 + 0.02, high - 0.04, 0, deep / 2 + 0.015, 0.055]], { sides: 14, square: 3, ends: 0.2 })]
  const sideRail = (x: number, from: number, to: number) => {
    const z = (from + to) / 2
    const depth = to - from
    put(lowWall(depth, 0.6, 0.35), x, 0, z, Math.PI / 2)
    profile(x, 1.16, z, 0.115, 0.11, depth, 'z')
    for (let postZ = from + 0.45; postZ < to; postZ += 1.19) {
      put(railPost, x, 0.6, postZ)
    }
  }
  const rightRailX = plaza.x1 - 0.18
  // The left railing opens for the bridge to the city.
  sideRail(-rightRailX, aisleEndZ, cityGate.z0)
  sideRail(-rightRailX, cityGate.z1, plaza.z1)
  for (const [z0, z1] of [[aisleEndZ, shipMooring.z - 3.6], [shipMooring.z + 3.6, wharfBridge.z0], [wharfBridge.z1, plaza.z1]]) sideRail(rightRailX, z0, z1)
  // Everything on the dock is placed in its own old frame, turned to its new edge
  // (see dockTurn in wharfLayout.ts).
  const dockDetails = new TransformNode('festival dock details', scene)
  dockDetails.position.set(dockOrigin.x, 0, dockOrigin.z)
  dockDetails.rotation.y = dockTurn
  const dockPaint = paint('festival dock items', '#ffffff', 0.15)
  const dockItem = (name: string, pieces: readonly Piece[], x: number, y: number, z: number) => {
    const mesh = geometry.item(name, pieces, x, y, z, dockPaint)
    mesh.parent = dockDetails
    mesh.isPickable = false
    return mesh
  }
  const puff = (hex: string, w: number, h: number, d: number, sides = 8) => [items.pebble(hex, 0, 0, 0, w * 1.15, h * 1.15, d * 1.15, undefined, sides)]
  dockItem('festival flag pole', [items.bar('#a47856', [[0, 0, 0, 0.042], [0, 2.14, 0, 0.032]], { sides: 10 }), items.pebble('#ffdc99', 0, 2.18, 0, 0.1, 0.1, 0.1)], -19.54, 0, 33.4)
  const flag = dockItem('festival flag', club.smallFlag('#45958b', '#ed906b'), -19.85, 1.95, 33.4)
  flag.setPivotPoint(vector(0.31, 0, 0))
  const festivalDuck = new TransformNode('festival slipper duck', scene)
  festivalDuck.parent = dockDetails
  festivalDuck.scaling.setAll(0.38)
  const dockDuck = makeDuck(scene, geometry, festivalDuck, ['#f3c657', '#ffdf9c'])
  const slipper = dockItem('festival coral slipper', club.clog('#f98974'), 0, 1.08, -0.69)
  slipper.parent = festivalDuck
  const fallbackRod = new TransformNode('festival backup rod pivot', scene)
  fallbackRod.parent = dockDetails
  fallbackRod.position.set(-30.42, 0.9, 26.68)
  const rodStaff = dockItem('festival backup fishing rod', [items.bar('#c58b51', [[0.02, 0, 0, 0.024], [-0.24, 0.08, 0, 0.018], [-0.5, 0.17, 0, 0.01]], { sides: 9 })], 0, 0, 0)
  rodStaff.parent = fallbackRod
  const rodHand = dockItem('festival backup hand', [items.bar('#d9a778', [[0.28, -0.03, 0, 0.055], [0.06, -0.02, 0, 0.042], [0, -0.01, 0, 0.05], [-0.05, 0, 0, 0.035]], { sides: 11, smooth: 3 })], 0, 0, 0)
  rodHand.parent = fallbackRod
  const bobberZ = 27.44
  const lineFish = dockItem('angler catch', items.fish('#ffd269', '#ff945a').map(({ hex, shape }) => ({ hex, shape: placed(shape, 0, 0, 0, [0, Math.PI / 2, 0]) })), -32.1, 0.15, bobberZ)
  lineFish.rotation.y = Math.PI / 2
  const dockMotion: DockMotion = {
    swimmers: buildAquarium(dockDetails, geometry, tint),
    lineFish, gateNear: false, lastGateX: NaN, lastGateZ: NaN, blinkUntil: 0,
    rodArm: fallbackRod,
    droppedSlipper: dockItem('returned coral slipper', club.clog('#f98974'), -28.97, 0.133, 29.43),
    pupilZ: 0, paperY: 0, paperZ: 0, fishY: 0, flag, duck: festivalDuck, slipper,
    float: dockItem('angler bobber', [items.spun('#f47767', [[0, 0], [0.06, 0], [0.05, 0.05], [0.015, 0.08], [0.008, 0.13], [0, 0.13]]), items.spun('#fff5dc', [[0, -0.07], [0.04, -0.055], [0.061, -0.02], [0.061, 0], [0, 0]])], -32.1, 0.04, bobberZ),
    line: dockItem('angler line', [items.bar('#e7d6a5', [[0, -0.5, 0, 0.005], [0, 0.5, 0, 0.005]], { sides: 5 })], -32.1, 0.48, 26.68),
    ripple: dockItem('angler ripple', [{ hex: '#8eaead', shape: ringData(0.2, 0.009, 24, 5) }, { hex: '#8eaead', shape: ringData(0.12, 0.006, 20, 5) }], -32.1, 0.002, bobberZ),
    jump: dockItem('jumping coastal fish', items.fish('#679c9a').map(({ hex, shape }) => ({ hex, shape: { ...placed(shape, 0, 0, 0, [0, Math.PI / 2, 0]), positions: placed(shape, 0, 0, 0, [0, Math.PI / 2, 0]).positions.map((v) => v * 0.6) } })), -33, 0, 27.85),
    flame: dockItem('festival grill ember', [[-0.16, 0.13, -0.03], [-0.05, 0.19, 0.04], [0.06, 0.15, -0.05], [0.16, 0.12, 0.03]].map(([x, h, z]) => items.bar('#ffac62', [[x, -0.05, z, 0.045], [x + 0.012, h * 0.35, z, 0.036], [x - 0.008, h, z, 0.004]], { sides: 7, smooth: 3 })), -27.25, 1.12, 33.02),
    smoke: Array.from({ length: 3 }, (_, i) => dockItem('grill smoke', puff('#9f9485', 0.1, 0.1, 0.1), -27, 1.4 + i * 0.18, 33)),
    sparks: Array.from({ length: 3 }, (_, i) => dockItem('festival reaction', puff('#ffdd92', 0.09, 0.09, 0.09), -28.8 - i * 0.2, 1.6, 27.6 + i * 0.22)),
  }
  const boardInk = new DynamicTexture('festival photo board', { width: 512, height: 256 }, scene, false)
  const photoBoard = box('festival photo board', -27.1, 1.38, 25.62, 1.62, 0.81, 0.12, dockPaint)
  photoBoard.parent = dockDetails
  photoBoard.isPickable = false
  const boardMaterial = paint('festival photo display', '#ffffff', 0.45)
  boardInk.vScale = -1
  boardInk.vOffset = 1
  boardMaterial.diffuseTexture = boardInk
  photoBoard.material = boardMaterial
  let boardRevision = 0
  function refreshPhotos(sessionPhotos?: Record<string, string>) {
    const revision = ++boardRevision
    const ctx = boardInk.getContext()
    ctx.fillStyle = '#57413a'
    ctx.fillRect(0, 0, 512, 256)
    ctx.fillStyle = '#ffdc99'
    ctx.font = 'bold 32px sans-serif'
    ctx.fillText('FESTIVAL PHOTOS', 26, 47)
    const photos = sessionPhotos ?? fishingStore.read().photos
    const kinds = ['grouper', 'balloon', 'tuna', 'whale', 'shark']
    kinds.forEach((kind, i) => {
      const width = i < 2 ? 222 : 144
      const x = 26 + (i < 2 ? i * 236 : (i - 2) * 157)
      const y = 59 + Math.floor(i / 2) * 92
      ctx.fillStyle = '#bc9872'
      ctx.fillRect(x, y, width, 82)
      const src = photos?.[kind]
      if (typeof src !== 'string' || !src.startsWith('data:image/jpeg;base64,')) return
      const image = new Image()
      image.onload = () => {
        if (scene.isDisposed || revision !== boardRevision) return
        const height = Math.round((width - 6) * image.height / image.width)
        ctx.drawImage(image, x + 3, y + (82 - height) / 2, width - 6, height)
        boardInk.update()
      }
      image.src = src
    })
    boardInk.update()
  }
  refreshPhotos()
  let dockReaction = 0
  let reactAt = 0
  let dockActive = false
  let previousDockFrame = -Infinity
  let previousDockReaction = 0
  let previousDockStill = false
  function onFestivalReturn(event: Event) {
    dockReaction = (event as CustomEvent).detail === 'splash' ? 2 : 1
    reactAt = performance.now() + 200
  }
  function onFestivalPhotos(event: Event) {
    refreshPhotos((event as CustomEvent<Record<string, string>>).detail)
  }
  window.addEventListener(fishingPhotosEvent, onFestivalPhotos)
  scene.onDisposeObservable.addOnce(() => window.removeEventListener(fishingPhotosEvent, onFestivalPhotos))
  window.addEventListener(festivalReturnEvent, onFestivalReturn)
  scene.onDisposeObservable.addOnce(() => window.removeEventListener(festivalReturnEvent, onFestivalReturn))
  const festivalAnglers: Mesh[] = []
  // Fishing bench, grill and dockside crane.
  put([items.bar('#765038', [[0, 0.47, -1.1, 0.325, 0.09], [0, 0.47, 1.1, 0.325, 0.09]], { sides: 18, square: 5, ends: 0.2 })], -29.8, 0, 27.15, 0, festivalAnglers)
  for (const z of [26.45, 27.85]) {
    put(items.angler(z < 27 ? '#35696b' : '#b85842', z), -29.8, 0.08, z, -Math.PI / 2, festivalAnglers)
  }
  const festivalGrill: Mesh[] = []
  put(items.barbecue(), -27, 0, 33.35, 0, festivalGrill)
  put(items.cook(), -27.1, 0, 34.12, Math.PI, festivalGrill)
  const crane = [put(items.dockCrane(), -29.66, 0, 33.4, 0, [])]

  const seaY = shipDeckY + shipWaterline * mooredShipHeightScale
  const foundationY = seaY - 0.18
  const fishingGateParts: Mesh[] = []
  buildFishingWharf(
    (hex, x, y, z, w, h, d) => block(hex, x, y, z, w, h, d),
    (pieces, x, y, z, yaw = 0) => {
      const at = fromWharf({ x, z })
      put(pieces, at.x, y, at.z, yaw + wharfTurn, lamps)
    },
    (pieces, x, y, z, yaw = 0) => {
      const at = fromWharf({ x, z })
      put(pieces, at.x, y, at.z, yaw + wharfTurn)
    },
    seaY,
    (pieces, x, y, z, yaw = 0) => {
      const at = fromWharf({ x, z })
      put(pieces, at.x, y, at.z, yaw + wharfTurn, fishingGateParts)
    },
  )
  const fishingGate = Mesh.MergeMeshes(fishingGateParts, true, true, undefined, false, true)!
  fishingGate.name = 'fishing gate and sign'
  fishingGate.isPickable = false
  const fishingSignTexture = new DynamicTexture('fishing gate text', { width: 1024, height: 256 }, scene, false)
  const fishingSignMaterial = paint('fishing gate text', '#ffffff')
  fishingSignMaterial.disableLighting = true
  fishingSignMaterial.emissiveTexture = fishingSignTexture
  fishingSignMaterial.backFaceCulling = false
  const fishingSign = CreatePlane('fishing gate text', { width: 1.42, height: 0.50 }, scene)
  const fishingSignAt = fromWharf({ x: -70.76, z: originalWharfGate.z + 0.165 })
  fishingSign.position.set(fishingSignAt.x, 3.12, fishingSignAt.z)
  fishingSign.rotation.y = wharfTurn
  fishingSign.material = fishingSignMaterial
  fishingSign.isPickable = false
  let signRevision = 0
  const updateFishingSign = () => {
    const locale: Locale = document.documentElement.lang === 'vi' ? 'vi' : 'en'
    const revision = ++signRevision
    void loadCopy(locale).then((copy) => {
      if (scene.isDisposed || revision !== signRevision) return
      fishingSignTexture.drawText(copy.city.map.places.fish, null, 207, 'bold 220px system-ui, sans-serif', '#fff0d2', '#2f6fa8')
    })
  }
  updateFishingSign()
  const fishingLocaleObserver = new MutationObserver(updateFishingSign)
  fishingLocaleObserver.observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] })
  scene.onDisposeObservable.addOnce(() => { fishingLocaleObserver.disconnect(); fishingSignTexture.dispose() })

  // Coastal lookout balcony extending out over the ocean on the right side.
  block('#c49368', 19.3 + balconyOffset, -0.025, shipMooring.z, 5.2, 0.14, 7.4)
  for (let i = 0; i < 6; i++) {
    block(i % 2 ? '#b6835a' : '#cfa074', 17.15 + balconyOffset + i * 0.84, 0.05, shipMooring.z, 0.78, 0.024, 7.2)
  }
  for (const pz of [shipMooring.z - 3.4, shipMooring.z, shipMooring.z + 3.4]) {
    put(club.pile('#8c6b51', -foundationY, 0.2), 21.65 + balconyOffset, -0.05, pz)
  }
  // Leave a boarding gap in the outer dock rail.
  sideRail(21.82 + balconyOffset, shipMooring.z - 3.7, shipMooring.z - 1.58)
  sideRail(21.82 + balconyOffset, shipMooring.z + 1.58, shipMooring.z + 3.7)
  const gangwayX = (gangwayStartX + gangwayEndX) / 2
  const gangwayY = walkSurfaceY(gangwayX, shipMooring.z)
  const pitch = Math.atan(gangwaySlope)
  const slopedLength = Math.hypot(gangwayEndX - gangwayStartX, gangwaySlope * (gangwayEndX - gangwayStartX))
  // The walking surface stays opaque even when nearby rails fade for the camera.
  const boardingFloorParts: Mesh[] = []
  const surface = block('#ac7a52', gangwayX + 0.09 * Math.sin(pitch), gangwayY - 0.09 * Math.cos(pitch), shipMooring.z, slopedLength, 0.18, 2.8, boardingFloorParts)
  surface.rotation.z = pitch
  const landingLength = shipGangway.x1 - gangwayEndX
  block('#ac7a52', gangwayEndX + landingLength / 2, shipDeckY - 0.09, shipMooring.z, landingLength, 0.18, 2.8, boardingFloorParts)
  for (let x = gangwayStartX + 0.15; x < gangwayEndX - 0.14; x += 0.31) {
    const plank = block('#d1a375', x, walkSurfaceY(x, shipMooring.z) + 0.008, shipMooring.z, 0.29, 0.018, 2.8, boardingFloorParts)
    plank.rotation.z = pitch
  }
  for (const z of [shipMooring.z - 1.4, shipMooring.z + 1.4]) {
    put(club.ropeRail([23.6, 25.2, 26.85, 27.75].map((x) => [x, walkSurfaceY(x, shipMooring.z) - 0.04] as const)), 0, 0, z)
  }
  for (const bz of [shipMooring.z - 3.7, shipMooring.z + 3.7]) {
    put(lowWall(5.2, 0.64, 0.3), 19.3 + balconyOffset, 0, bz)
    profile(19.3 + balconyOffset, 1.16, bz, 5.2, 0.11, 0.11, 'x')
    for (let x = 17.4 + balconyOffset; x <= 21.3 + balconyOffset; x += 1.2) put(railPost, x, 0.6, bz)
  }
  // A lookout telescope mounted on the balcony edge facing the ocean & mountains.
  put(club.telescope(), 21.25 + balconyOffset, 0, shipMooring.z + 2.5)

  // Sunset Resort coastal peninsula seawall, animated pixel-ripple ocean with white foam,
  // a glowing voxel sun, and layered coastal mountains.
  const islandBack = aisleEndZ - 0.6
  const islandFront = plaza.z1 + 1.5
  const islandLength = islandFront - islandBack
  const islandCentre = (islandFront + islandBack) / 2
  const seawallTop = -0.14
  block('#d6c6b2', 0, (foundationY + seawallTop) / 2, islandCentre,
    2 * (plaza.x1 + 1.1), seawallTop - foundationY, islandLength)
  const westBank: ShoreBounds = [-(plaza.x1 + 3.5), 14.5, 2.6, 26.5]
  const eastBank: ShoreBounds = [plaza.x1 + 3.5, 8, 2.6, 19]
  for (const [x, z, halfWidth, halfDepth] of [westBank, eastBank]) {
    block('#8f7566', x, (foundationY - 0.52) / 2, z, halfWidth * 2, -0.52 - foundationY, halfDepth * 2)
    block('#4f7842', x, -0.34, z, halfWidth * 2, 0.36, halfDepth * 2)
  }

  // Animated pixel-art deep sunset ocean surface (1 draw call).
  const ship = makeMooredShip(scene, geometry, onShipLoaded)
  ship.position.set(shipMooring.x, shipDeckY, shipMooring.z)
  ship.scaling.set(mooredShipWidthScale, mooredShipHeightScale, mooredShipWidthScale)
  ship.rotation.y = Math.PI
  const oceanMat = paint('sunset ocean surface', '#ffffff')
  // Do not draw the old reflection shader after its mirror texture is removed.
  oceanMat.allowShaderHotSwapping = false
  oceanMat.diffuseTexture = makeOceanRippleTexture(scene, 34, 30).texture
  oceanMat.specularColor = Color3.Black()
  // Wide enough that the sky track's west hairpin and north sea leg never
  // look past the edge of the water into empty clear colour.
  const oceanMesh = CreateGround('sunset ocean surface', { width: 560, height: 340 }, scene)
  const oceanSunGlint = new OceanSunGlint(oceanMat,
    [[0, islandCentre, plaza.x1 + 1.1, islandLength / 2], westBank, eastBank], 21.65 + balconyOffset)
  oceanMesh.position.set(-80, seaY, 30)
  oceanMesh.material = oceanMat
  oceanMesh.isPickable = false
  oceanMesh.layerMask |= neonRaceViewLayer
  oceanMesh.freezeWorldMatrix()

  // Glowing octagonal voxel sun low on the coastal horizon with multi-layer orange-gold halo (1 draw call, no fog).
  const sunGlowMat = paint('sunset voxel sun', '#ffffff', 1)
  sunGlowMat.disableLighting = true
  sunGlowMat.fogEnabled = false
  const sunParts: Mesh[] = [
    tint(sunDisc(scene, 'sun core', 10.5, 2.0, 0, sunGlowMat), '#fff9cc'),
    tint(sunDisc(scene, 'sun inner halo', 15.2, 1.4, 1.5, sunGlowMat), '#ffd066'),
    tint(sunDisc(scene, 'sun outer halo', 21.5, 1.0, 3, sunGlowMat), '#ff8f45'),
  ]
  const sunMesh = Mesh.MergeMeshes(sunParts, true, true)!
  sunMesh.name = 'sunset voxel sun'
  sunMesh.material = sunGlowMat
  sunMesh.isPickable = false
  sunMesh.freezeWorldMatrix()
  sunMesh.layerMask = cityOnly

  // Only a few mountains remain: two distant horizon silhouettes that
  // never cross a moving sightline, plus one low cone at the spiral's
  // centre (-120, 96) whose peak sits below the lowest loop of the sky
  // spiral, so the ribbon circles the mountain without it ever blocking
  // the chase view. The nearer ranges that crowded the district and
  // the race corridors were removed.
  // The far hills have a paint of their own, so that night can darken them with the sky.
  const backdropMaterial = paint('sea side mountains', '#ffffff')
  const backdropMesh = makeMountainBackdrop(scene, backdropMaterial, 'sea side mountain backdrop', [
    { x: -53, z: -98, width: 85, depth: 53, height: 46, turn: -0.12, haze: 0.58 },
    { x: -6, z: 121, width: 103, depth: 62, height: 48, turn: -0.35, haze: 0.62 },
    { x: -120, z: 96, width: 56, depth: 44, height: 15, turn: 0.3, haze: 0.25 },
  ])

  const endRailWidth = plaza.x1 - stadiumHalfWidth
  for (const side of [-1, 1]) {
    sideRail(side * (stadiumHalfWidth - 0.075), aisleEndZ, stadiumSideStart)
    const x = side * (stadiumHalfWidth + endRailWidth / 2)
    put(lowWall(endRailWidth, 0.6, 0.2), x, 0, aisleEndZ)
    profile(x, 1.16, aisleEndZ, endRailWidth, 0.11, 0.115, 'x')
    for (let postX = stadiumHalfWidth; postX < rightRailX; postX += 1.19) {
      put(railPost, side * postX, 0.6, aisleEndZ)
    }
  }
  const railZ = plaza.z1 - 0.18
  for (const [x0, x1] of [[-plot.hx, concertBridge.x0], [concertBridge.x1, plot.hx]]) {
    put(lowWall(x1 - x0, 0.62, 0.35), (x0 + x1) / 2, 0, railZ)
    profile((x0 + x1) / 2, 1.20, railZ, x1 - x0, 0.11, 0.11, 'x')
  }
  for (let i = -20; i <= 20; i++) {
    const pier = i % 5 === 0
    const x = i * (plot.hx - 0.35) / 20
    if (x > concertBridge.x0 && x < concertBridge.x1) continue
    // Every fifth post is a stone pier with a ball on its cap.
    if (pier) put([items.bar('#b8aeae', [[0, 0, 0, 0.2, 0.235], [0, 0.12, 0, 0.2, 0.235], [0, 0.18, 0, 0.17, 0.205], [0, 1.22, 0, 0.16, 0.195], [0, 1.26, 0, 0.205, 0.235], [0, 1.35, 0, 0.205, 0.235]], { sides: 20, square: 6, smooth: 1, ends: 0.05 }), items.spun('#b8aeae', [[0, 1.34], [0.09, 1.34], [0.06, 1.39], [0.1, 1.45], [0.105, 1.51], [0.07, 1.58], [0, 1.6]], 0, 0, 0, 16)], x, 0, railZ)
    else put(railPost, x, 0.62, railZ)
  }
  const stallParts: Record<StallFallback, Mesh[]> = { juice: [], strings: [], stringMachine: [] }
  let courtyardParts = fillers
  const courtyard = makeCourtyard(scene, geometry,
    (hex, x, y, z, w, h, d) => block(hex, x, y, z, w, h, d, courtyardParts),
    (mesh, hex) => { courtyardParts.push(tint(mesh, hex)) },
    (stall) => { courtyardParts = stall ? stallParts[stall] : fillers },
    (pieces, x, y, z, yaw) => put(pieces, x, y, z, yaw, courtyardParts))

  // Khu phố Bình Minh: the city district across the footbridge, led by the nursing home.
  const city = makeCity(scene, geometry,
    (hex, x, y, z, w, h, d, into, pat) => block(hex, x, y, z, w, h, d, into, pat),
    (alpha) => { oceanMat.alpha = alpha },
    fillers,
    (pieces, x, y, z, yaw) => put(pieces, x, y, z, yaw), neonTrack)
  for (const { x0, x1, z0, z1 } of [concertStageLot, concertBridge]) {
    const width = x1 - x0
    const depth = z1 - z0
    const floating = z0 === concertStageLot.z0
    const top = roundedRect(width, depth, floating ? 0.18 : 0.06, 4)
    const hullDepth = floating ? -seaY + 0.2 : 0.24
    put([
      build.layer('#50394e', roundedRect(width - 0.12, depth - 0.12, 0.22, 4), 0, -hullDepth / 2 - 0.06, 0, hullDepth),
      build.layer(floating ? '#bc8e71' : deckColors.frame, top, 0, -0.066, 0, 0.08),
    ], (x0 + x1) / 2, 0, (z0 + z1) / 2)
  }
  const bridgeLength = concertBridge.z1 - concertBridge.z0
  const plankStart = plaza.z1
  const plankCount = Math.ceil((concertStageLot.z0 - plankStart) / 0.32)
  const plankDepth = (concertStageLot.z0 - plankStart) / plankCount
  const plankWidth = concertBridge.x1 - concertBridge.x0
  const plankShape = roundedRect(plankWidth, plankDepth - 0.012, 0.02, 2)
  for (let i = 0; i < plankCount; i++) {
    put([build.layer(i % 2 ? deckColors.light : deckColors.dark, plankShape, 0, -0.012, 0, 0.024)], 0, 0, plankStart + (i + 0.5) * plankDepth)
  }
  for (const x of [concertBridge.x0, concertBridge.x1]) {
    put(club.railing(bridgeLength, '#57475b'), x, 0, (concertBridge.z0 + concertBridge.z1) / 2, Math.PI / 2)
  }
  const concert = makeConcertStage(scene, geometry)
  const gate = makeGate(scene, geometry, farGate, 1), gateThings = makeGateDeck(scene, geometry)
  scene.onDisposeObservable.addOnce(() => concert.dispose())
  // Casilô, the Forma games house on its approved mainland parcel. The
  // procedural shell stands at once and the exterior GLB replaces it when it
  // loads; both join the shared see-through system.
  const casilo = makeCasiloCity(scene)
  scene.onDisposeObservable.addOnce(() => casilo.dispose())

  // Foyer furniture.
  for (const column of scenery.columns) {
    const { x, z } = centre(column)
    put([items.bar('#dadad4', [[0, 0, 0, 0.27], [0, 0.1, 0, 0.27], [0, 0.17, 0, 0.225], [0, 0.88, 0, 0.21], [0, 0.96, 0, 0.25]], { sides: 24, square: 6, smooth: 1, ends: 0.04 }), build.layer('#eac786', roundedRect(0.56, 0.56, 0.1, 4), 0, 1.03, 0, 0.14)], x, 0, z)
  }
  for (const bench of scenery.benches) {
    const { x, z, hx, hz } = centre(bench)
    const outside = z > wallZ
    const seat = outside ? '#b77252' : '#b98173'
    const batch = outside ? addModule('bench', {
      position: [x, 0, z], scale: [hx * 2 / 2.2, 1, hz * 2 / 0.57], rotation: Math.PI,
    }) : fillers
    put(club.slatBench(hx * 2, hz * 2, seat), x, 0, z, 0, batch)
  }
  for (const chair of scenery.chairs) {
    const { x, z } = centre(chair)
    put(club.cafeChair(), x, 0, z, Math.PI)
  }

  // Outdoor mini voxel badminton practice wall (flush at rear fence x=12.4, z=38.92; zero walkmap obstruction).
  const wallX = 12.4
  const wallBackZ = 38.92
  put([build.panel('#2d7d63', roundedRect(3.24, 2.94, 0.1, 4), 0, 1.47, 0, 0.24)], wallX, 0, wallBackZ)
  put([items.bar('#1f4d43', [[-1.76, 0, 0, 0.17, 0.1], [1.76, 0, 0, 0.17, 0.1]], { sides: 14, square: 3, ends: 0.4 })], wallX, 2.98, wallBackZ)
  for (const side of [-1, 1]) put([items.bar('#1f4d43', [[0, 0, 0, 0.13, 0.18], [0, 0.12, 0, 0.13, 0.18], [0, 0.18, 0, 0.09, 0.15], [0, 2.92, 0, 0.09, 0.15]], { sides: 14, square: 4, smooth: 1, ends: 0.05 })], wallX + side * 1.64, 0, wallBackZ)
  // Net-height white service stripe + target square on the practice wall + mini painted court pad.
  block('#f4f9ef', wallX, 1.55, wallBackZ - 0.13, 3.06, 0.055, 0.025)
  block('#ffe27a', wallX, 2.08, wallBackZ - 0.13, 0.72, 0.05, 0.025)
  block('#ffe27a', wallX, 1.72, wallBackZ - 0.13, 0.72, 0.05, 0.025)
  for (const side of [-1, 1]) block('#ffe27a', wallX + side * 0.34, 1.90, wallBackZ - 0.13, 0.05, 0.40, 0.025)
  block('#4ea88a', wallX, -0.005, wallBackZ - 1.35, 3.1, 0.024, 2.3)
  block('#f4f9ef', wallX, 0.009, wallBackZ - 2.48, 3.1, 0.012, 0.04)

  // 3-tone stepped hedges framing the court's plaza side (gap over the stone spine).
  for (const hedge of terrace.hedges) {
    const { x, z, hx, hz } = centre(hedge)
    put(club.hedge(hx * 2, 0.55, hz * 2), x, 0, z)
  }

  // Stone lanterns flanking the hedges (cores + glow pools come from lanternSpots).
  const terraceLanternSpots: { x: number; z: number; y: number; post: boolean }[] = []
  for (const rect of terrace.lanterns) {
    const { x, z } = centre(rect)
    put(club.plinth(0.76, 0.27, '#cdbb9c'), x, 0, z)
    terraceLanternSpots.push({ x, z, y: 0.98, post: false })
  }

  // Three rackets leaning back against the hedge.
  for (const [i, hex] of ['#d9483b', '#2f9c95', '#2b3f6b'].entries()) {
    put(club.racketOnEnd(hex).map(({ hex: tone, shape }) => ({ hex: tone, shape: placed(shape, 0, 0, 0, [Math.PI / 12, 0, 0]) })), 2.4 + (i - 1) * 0.45, 0.02, 32.98)
  }
  put(club.chalkBoard(), 6.25, 0, 32.85)

  // Two market carts with fruit, and stools for their guests.
  for (const [cx, cz, canopy] of [[8.4, 35.2, '#d9483b'], [-9.0, 35.6, '#2f9c95']] as const) {
    put(club.marketCart(canopy), cx, 0, cz)
    // The lantern on the front post hangs by a chain.
    put(club.chain(0.24), cx - 1.05, 2.18, cz - 0.62)
  }
  for (const rect of terrace.stools) {
    const { x, z } = centre(rect)
    put(items.stool(0.22, 0.55, '#6b4a32', '#b77a4c'), x, 0, z)
  }
  put(club.juiceSign(), -7.4, 0, 34.3)
  // Hanging chain under the remaining coastal hero tree.
  put(club.chain(0.4), -12.35, 3.45, 29.77)

  // Dark-wood signboard on both faces of the badminton gate top crossbeam:
  // two voxel racket heads with string grids flanking a white voxel shuttlecock.
  // Own batch: the gate has no procedural fallback, so the sign only appears once the GLB is placed.
  const gateSignParts: Mesh[] = []
  const signPut = (pieces: readonly Piece[], x: number, y: number, z: number, yaw = 0) => put(pieces, x, y, z, yaw, gateSignParts)
  for (const side of [-1, 1]) {
    // A dark board in a round frame: two rackets that lean outward and a shuttle between them.
    const leaning = (hex: string, x: number) => items.move(club.racketOnEnd(hex), 0, 0, 0, 0, 0.56).map((piece) => ({ hex: piece.hex, shape: placed(piece.shape, x, -0.33, 0.075, [0, 0, -x * 0.42]) }))
    signPut([build.panel('#4a3526', roundedRect(2.4, 0.75, 0.16, 6), 0, 0, 0, 0.08),
      items.bar('#6b4a32', [...roundedRect(2.4, 0.75, 0.16, 6), roundedRect(2.4, 0.75, 0.16, 6)[0]].map(([x, y]) => [x, y, 0.03, 0.028]), { sides: 8, ends: 0 }),
      ...leaning('#d9483b', -0.6), ...leaning('#2f9c95', 0.6), ...items.move(club.shuttleBadge('#f6efe2', '#d9483b'), 0, 0.01, 0.07, 0, 0.66)], 0, 2.95, 26.6 + side * 0.38, side > 0 ? 0 : Math.PI)
  }

  // The two strings share the gate batch, so missing gate art never leaves floating flags.
  const pennants = ['#f96d56', '#ffe5a2', '#41b9ae', '#ffc04c']
  for (const lamp of scenery.lamps.slice(0, 2)) {
    const { x, z } = centre(lamp)
    const side = Math.sign(x)
    const gateX = side * 1.25
    const mast = (h: number) => items.spun('#67473b', [[0, -h / 2], [0.055, -h / 2], [0.05, -h / 2 + 0.05], [0.036, h / 2 - 0.04], [0.05, h / 2], [0, h / 2 + 0.03]], 0, 0, 0, 12)
    signPut([mast(0.85)], gateX, 3.38, 26.6)
    signPut([mast(0.84), items.pebble('#ffc04c', 0, 0.46, 0, 0.15, 0.15, 0.15)], x, 3.12, z)
    const at = (t: number) => vector(gateX + (x - gateX) * t, 3.77 - 0.27 * t - 1.26 * t * (1 - t), 26.6 + (z - 26.6) * t)
    signPut([items.bar('#67473b', Array.from({ length: 19 }, (_, i) => { const p = at(i / 18); return [p.x, p.y, p.z, 0.018] }), { sides: 7, ends: 0 })], 0, 0, 0)
    // Leave the sightlines to the juice and stringing signs clear.
    for (let i = 3; i < 8; i++) {
      const a = at((i + 0.1) / 9), b = at((i + 0.9) / 9)
      signPut([{ hex: pennants[(i + 1 + side) % pennants.length], shape: scenes.sheetData((u, v) => { const k = 0.5 + (u - 0.5) * (1 - v * 0.94); return [a.x + (b.x - a.x) * k, a.y + (b.y - a.y) * k - v * 0.34, a.z + (b.z - a.z) * k] }, 6, 6, 0.014) }], 0, 0, 0)
      // The further below the string, the more it flutters.
      const flag = gateSignParts[gateSignParts.length - 1], uv2 = flag.getVerticesData(VertexBuffer.UV2Kind)!, points = flag.getVerticesData(VertexBuffer.PositionKind)!, high = Math.max(a.y, b.y)
      for (let k = 0; k < uv2.length / 2; k++) uv2[k * 2 + 1] = Math.max(0, high - points[k * 3 + 1]) / 0.36
      flag.setVerticesData(VertexBuffer.UV2Kind, uv2)
    }
  }

  // Blocky Minecraft sunset lanterns mounted along lamp posts, entrance archway, seawall rail & balcony corners.
  const lanternMaterial = paint('walkway lantern cores', '#ffd884', 0.9)
  lanternMaterial.disableLighting = true
  const lanternCores: Mesh[] = []
  const lanternSpots = [
    ...scenery.lamps.map((rect) => {
      const { x, z } = centre(rect)
      return { x, z, y: 2.55, post: true }
    }),
    { x: -2.45, z: 24.4, y: 3.18, post: false },
    { x: 2.45, z: 24.4, y: 3.18, post: false },
    // Entrance doorway gate lanterns
    { x: -1.48, z: 19.65, y: 2.48, post: false },
    { x: 1.48, z: 19.65, y: 2.48, post: false },
    // Seawall front rail piers
    { x: -17.4, z: railZ, y: 1.56, post: false },
    { x: -13.05, z: railZ, y: 1.56, post: false },
    { x: -8.7, z: railZ, y: 1.56, post: false },
    { x: -4.35, z: railZ, y: 1.56, post: false },
    { x: 4.35, z: railZ, y: 1.56, post: false },
    { x: 8.7, z: railZ, y: 1.56, post: false },
    { x: 13.05, z: railZ, y: 1.56, post: false },
    { x: 17.4, z: railZ, y: 1.56, post: false },
    // Cart front-post hanging lanterns
    { x: 8.4 - 1.05, z: 35.2 - 0.5, y: 2.0, post: false },
    { x: -9.0 - 1.05, z: 35.6 - 0.5, y: 2.0, post: false },
    // Coastal hero tree hanging lanterns
    { x: -12.35, z: 29.77, y: 2.95, post: false },
    // Coastal lookout balcony rail corners
    { x: 21.82 + balconyOffset, z: shipMooring.z - 3.4, y: 1.52, post: false },
    { x: 21.82 + balconyOffset, z: shipMooring.z + 3.4, y: 1.52, post: false },
    ...terraceLanternSpots,
  ]
  for (const spot of lanternSpots) {
    if (spot.post) {
      put(club.lanternPost(), spot.x, 0, spot.z)
    }
    put(club.lanternFrame(), spot.x, spot.y, spot.z)
    lanternCores.push(geometry.shaped('walkway lantern core', spot.x, spot.y, spot.z, club.lampGlass('#ffd884', 0.135, 0.29)[0].shape, lanternMaterial))
  }
  // The circus tent beside the concert stage. It is wider than one thing may be when things are told apart by touch,
  // so it is a mesh of its own that brings its outline. Its bulbs go with the lanterns that glow at night.
  const circus = standingTent()
  const circusParts: Mesh[] = []
  put(circus.pieces, circusTent.x, 0, circusTent.z, 0, circusParts)
  put(circus.carpet, circusTent.x, 0, circusTent.z)
  for (const bulb of circus.bulbs) lanternCores.push(geometry.shaped('circus bulb', circusTent.x, 0, circusTent.z, bulb, lanternMaterial))
  // Flappy Bird, behind the pho shop.
  put(flightLandmark(), flightRing.x, 0, flightRing.z)
  const flightSign = makeFlightSign(scene, geometry, solid)
  const lanternMesh = Mesh.MergeMeshes(lanternCores, true, true)!
  lanternMesh.name = 'walkway lantern cores'
  lanternMesh.material = lanternMaterial
  lanternMesh.isPickable = false
  lanternMesh.freezeWorldMatrix()
  const sunsetLanternColor = Color3.FromHexString('#ffbe4f')
  const nightLanternColor = Color3.FromHexString('#ffe07a')
  let glbLanternMeshes: AbstractMesh[] = []

  // Seamless spherical sunset sky dome (CreateSphere BACKSIDE — eliminates cylinder cap seam).
  const skyDome = makeStadiumSky(scene, geometry)
  skyDome.mesh.layerMask = cityOnly | neonRaceViewLayer
  skyDome.stars.layerMask = cityOnly

  let enabled = false
  let currentNight = 0
  let skyHidden = false
  let raceSkyHidden = false
  // Neon Circuit (phase 3): the race swaps the sunset dome for the variant's
  // own painted sky; the dome stays opaque while it is shown.
  let neonSkyVariant: CupRaceVariant | null = null
  let neonSkyTexture: DynamicTexture | null = null
  function syncOceanMirror() {
    oceanMat.reflectionTexture = fxState.reflections && enabled && !neonSkyVariant ? oceanMirror : null
  }
  function setNeonSky(variant: CupRaceVariant | null) {
    const wasNeon = neonSkyVariant !== null
    neonSkyVariant = variant
    if (wasNeon === (variant !== null)) return
    if (variant) {
      const texture = new DynamicTexture('neon city skyline', { width: NEON_SKY_WIDTH, height: 512 }, scene, false, Texture.BILINEAR_SAMPLINGMODE)
      texture.wrapU = Texture.WRAP_ADDRESSMODE
      texture.wrapV = Texture.CLAMP_ADDRESSMODE
      paintNeonSkyDome(texture.getContext() as unknown as SkyCanvas, NEON_SKY_WIDTH, 512, 'lanternNight')
      texture.update()
      neonSkyTexture = texture
      skyDome.setSkyTexture(texture)
      const seaHex = variant === 'seaBreeze' ? '#234F6B' : variant === 'dawn' ? '#3A3550' : '#0E2438'
      oceanMat.diffuseColor.copyFrom(Color3.FromHexString(seaHex))
      oceanMat.emissiveColor.copyFrom(Color3.FromHexString('#061826'))
    } else {
      skyDome.setSkyTexture(null)
      neonSkyTexture?.dispose()
      neonSkyTexture = null
      oceanMat.diffuseColor.copyFrom(Color3.White())
      oceanMat.emissiveColor.setAll(0)
      oceanMat.alpha = 1
    }
    haloWidth()
    glowLayer.intensity = variant ? 0.95 : 0.38
    apply()
  }
  const [dayTint, nightHills, nightClouds, neonNightClouds] = ['#ffffff', '#4a5a8c', '#46548a', '#141c2e'].map((hex) => Color3.FromHexString(hex))
  const cloudMaterial = courtyard.sunsetClouds[0].material as ReturnType<typeof paint>
  function setLanternGlow(nightFactor: number) {
    currentNight = nightFactor
    const villagePaneGain = neonSkyVariant === 'lanternNight' ? 0.28 : 1
    courtyard.winMat.emissiveColor.copyFromFloats(villagePaneGain, 0.82 * villagePaneGain, 0.40 * villagePaneGain)
    const glowAmount = lanternGlowLevel(nightFactor)
    Color3.LerpToRef(sunsetLanternColor, nightLanternColor, glowAmount, lanternMaterial.emissiveColor)
    lanternMaterial.emissiveColor.scaleInPlace(neonSkyVariant ? 0.22 : 0.95 + glowAmount * 0.55)
    skyDome.setNight(neonSkyVariant ? 0 : nightFactor, enabled)
    // Clouds and far hills lose the sunset with the sky behind them.
    Color3.LerpToRef(dayTint, nightHills, nightFactor, backdropMaterial.diffuseColor)
    if (neonSkyVariant) cloudMaterial.emissiveColor.copyFrom(neonNightClouds)
    else Color3.LerpToRef(dayTint, nightClouds, nightFactor, cloudMaterial.emissiveColor)
    sunGlowMat.alpha = oceanSunGlint.strength = neonSkyVariant ? 0 : Math.max(0, 1 - nightFactor * 1.45)
    if (glbLanternMeshes.length) boostLanternMaterials(glbLanternMeshes, nightFactor)
  }
  setLanternGlow(0)

  const merge = (parts: Mesh[], material: Mesh['material']) => {
    // 32-bit indices: the merged filler batch passes 65536 vertices, where
    // the default 16-bit merge fails and returns null.
    const mesh = Mesh.MergeMeshes(parts, true, true)!
    mesh.material = material
    mesh.isPickable = false
    mesh.freezeWorldMatrix()
    return mesh
  }
  for (const [name, module] of entryModules) {
    const fallback = merge(originalParts.get(name)!, solid)
    fallback.name = `${name} entrance fallback`
    fallback.parent = entryFallback
    module.fallback.push(fallback)
  }
  function stallModule(name: EntryModule['name'], part: StallFallback, stall: Stall, y = 0): EntryModule {
    const backup = merge(stallParts[part], solid)
    backup.name = `${part} stall fallback`
    backup.parent = entryFallback
    return {
      name,
      placements: [{ position: [stalls[stall].x, y, stalls[stall].counterZ] }],
      fallback: [backup],
    }
  }
  const stallModules = {
    juice: [stallModule('juiceStand', 'juice', 'juice')],
    strings: [
      stallModule('stringCounter', 'strings', 'strings'),
      stallModule('stringMachine', 'stringMachine', 'strings', 1.03),
    ],
  }
  const festivalModels = [
    { name: 'anglers', x: -29.8, y: dockSurfaceY, z: 27.15, url: new URL('./assets/festival/soft/anglers.glb', import.meta.url).href, fallback: merge(festivalAnglers, solid) },
    { name: 'grill', x: -27, y: dockSurfaceY, z: 33.35, url: new URL('./assets/festival/soft/grill.glb', import.meta.url).href, fallback: merge(festivalGrill, solid) },
    { name: 'crane', x: -29.8, y: dockSurfaceY, z: 33.4, url: new URL('./assets/festival/soft/crane.glb', import.meta.url).href, fallback: merge(crane, solid) },
  ].map(piece => {
    piece.fallback.name = `festival ${piece.name} fallback`
    piece.fallback.unfreezeWorldMatrix()
    piece.fallback.parent = dockDetails
    piece.fallback.freezeWorldMatrix()
    return { ...piece, model: null as TransformNode | null }
  })

  dressCoast(
    (pieces, x, y, z, yaw) => put(pieces, x, y, z, yaw),
    (pieces, x, y, z, yaw) => put(pieces, x, y, z, yaw, lamps),
  )
  const gateSignMesh = merge(gateSignParts, solid)
  gateSignMesh.name = 'gate sign'
  // Reserve a negative atlas index for distance-faded plain race markings.
  for (const part of city.raceTrim) {
    const uv = part.getVerticesData(VertexBuffer.UV2Kind)!
    for (let i = 0; i < uv.length; i += 2) uv[i] = -1
    part.setVerticesData(VertexBuffer.UV2Kind, uv)
  }
  const raceTrim = merge(city.raceTrim, solid)
  // Lamp heads, lit windows and signs belong to the posts and houses they sit on.
  const things = groupBlocks(blockBounds([...fillers, ...lamps, ...city.windows, ...city.signs, ...courtyard.villageWindows]),
    undefined, cityEnterables.map(({ outer }) => outer))
  const boardingFloor = merge(boardingFloorParts, solid)
  boardingFloor.name = 'ship boarding floor'
  boardingFloor.receiveShadows = true
  const fillersMerged = cutIntoCells(merge(fillers, solid))
  const reef: Mesh[] = []
  const beacon = buildCoastalLight(
    (hex, x, y, z, w, h, d, pat) => block(hex, x, y, z, w, h, d, reef, pat),
    (pieces, x, y, z) => put(pieces, x, y, z, 0, reef),
    seaY,
  )
  oceanSunGlint.beaconX = beacon.x
  oceanSunGlint.beaconZ = beacon.z
  // A warm daytime beacon between the red bands, below the elevated deck.
  put([items.spun('#ffdf82', [[0, 0], [0.86, 0], [0.96, 0.12], [0.96, 0.88], [0.86, 1], [0, 1]].map(([r, y]) => [r * beacon.width / 1.92, y * beacon.height] as const))], beacon.x, beacon.y - beacon.height / 2, beacon.z, 0, lamps)
  const lampsMerged = merge(lamps, glow)
  const lighthouse = merge(reef, solid)
  lighthouse.name = 'festival headland lighthouse'
  const villageWindowsMerged = merge(courtyard.villageWindows, courtyard.winMat)
  const cityWindowsMerged = merge(city.windows, glow)
  const circusMesh = merge(circusParts, solid)
  circusMesh.name = 'circus tent'
  const cloudMeshes = [
    merge(courtyard.sunsetClouds, courtyard.sunsetClouds[0].material),
    merge(courtyard.horizonClouds, courtyard.horizonClouds[0].material),
  ]
  const rendered: Mesh[] = [
    skyDome.mesh, plazaFloor, boardingFloor, oceanMesh, sunMesh, backdropMesh,
    raceTrim, fillersMerged, circusMesh, lampsMerged, gateSignMesh,
    villageWindowsMerged, city.ground, cityWindowsMerged, ...city.signs, ...city.extra, lighthouse,
    lanternMesh, ...flightSign.lights, flightSign.beams, ...flightSign.coins, flightSign.sparks, sign, recordsSign, replaySign, ...glass, ...courtyard.signs,
    ...cloudMeshes,
  ]
  thinAfar(scene, city.extra.filter((mesh): mesh is Mesh => mesh instanceof Mesh && /^(resident|elder) part$/.test(mesh.name)))
  // Clouds drift together and appear in the ocean reflection.
  const summitCloudRoot = new TransformNode('summit cloud drift', scene)
  for (const cloud of courtyard.summitCloud) cloud.parent = summitCloudRoot
  rendered.push(...courtyard.summitCloud)
  for (const cloud of cloudMeshes) {
    cloud.unfreezeWorldMatrix()
    fxClouds.push(cloud)
  }
  fxClouds.push(summitCloudRoot)
  cloudMeshes.push(...courtyard.summitCloud)

  // Selective sunset bloom: only lanterns, the voxel sun, village windows and lamps glow.
  const glowLayer = new GlowLayer('lobby sunset glow', scene, { mainTextureRatio: 0.25, blurKernelSize: 28 })
  // Keep Neon Sync's broader halo during neon races, while capping lobby blur on high-DPR/mobile views.
  const coarseGlow = typeof window !== 'undefined' && typeof window.matchMedia === 'function' && window.matchMedia('(pointer: coarse)').matches
  const haloWidth = () => {
    const scale = Math.min(1, scene.getEngine().getHardwareScalingLevel())
    glowLayer.blurKernelSize = neonSkyVariant
      ? Math.min(84, 68 / scale)
      : coarseGlow ? 16 : Math.min(32, Math.round(24 / scale))
  }
  haloWidth()
  const halo = scene.getEngine().onResizeObservable.add(haloWidth)
  scene.onDisposeObservable.addOnce(() => { scene.getEngine().onResizeObservable.remove(halo) })
  glowLayer.intensity = 0.38
  for (const mesh of [lanternMesh, sunMesh, villageWindowsMerged, lampsMerged, cityWindowsMerged]) {
    glowLayer.addIncludedOnlyMesh(mesh)
  }
  // Per-mesh bloom strength: keep the sun from blowing out into a white disc.
  const glowFactors = new Map<AbstractMesh, number>([
    [sunMesh, 0.22],
    [lampsMerged, 0.5],
    [lanternMesh, 1.0],
    [villageWindowsMerged, 0.8],
    [cityWindowsMerged, 0.75],
  ])
  function addGlow(mesh: Mesh, factor: number) {
    glowLayer.addIncludedOnlyMesh(mesh)
    glowFactors.set(mesh, factor)
  }
  addGlow(raceTrim, 0.11)
  for (const mesh of flightSign.lights) addGlow(mesh, 0.7)
  for (const light of city.raceLights) addGlow(light, 0.65)
  for (const coin of city.coinMeshes) addGlow(coin, neonTrack ? 0.42 : 0.55)
  // The lazily built Neon Circuit trial layer registers its emissive skin,
  // chevrons and wheel rings with the same selective glow layer.
  city.setGlowHook(addGlow, (mesh) => {
    glowLayer.removeIncludedOnlyMesh(mesh)
    glowFactors.delete(mesh)
  })
  const glowWhite = Color3.White()
  glowLayer.customEmissiveColorSelector = (mesh, _subMesh, material, result) => {
    const factor = glowFactors.get(mesh) ?? 1
    const emissive = (material as { emissiveColor?: Color3 } | null)?.emissiveColor ?? glowWhite
    if (mesh === raceTrim) {
      result.set(factor * 0.8, factor, factor * 0.35, 1)
      return
    }
    if (mesh === lampsMerged) {
      const lampGain = neonSkyVariant ? 0.25 : 1
      result.set(factor * lampGain, factor * 0.64 * lampGain, factor * 0.24 * lampGain, 1)
      return
    }
    const cityGain = neonSkyVariant && mesh === cityWindowsMerged ? 0.25 : 1
    result.set(emissive.r * factor * cityGain, emissive.g * factor * cityGain, emissive.b * factor * cityGain, 1)
  }
  dimGlow(scene, glowLayer, [lanternMesh, villageWindowsMerged, lampsMerged, cityWindowsMerged],
    (mesh, result) => glowLayer.customEmissiveColorSelector(mesh, mesh.subMeshes[0], mesh.material!, result))

  const lite: Mesh[] = []

  // Three stepped Minecraft voxel tree shapes, each one mesh drawn once for all its instances.
  function shape(name: string, parts: [Mesh, string, BlockPattern?, number?][]) {
    for (const [mesh, hex, pat, flutter] of parts) tint(mesh, hex, pat, flutter)
    const mesh = Mesh.MergeMeshes(parts.map(([part]) => part), true)!
    mesh.name = name
    mesh.material = solid
    mesh.isPickable = false
    return mesh
  }
  // One mesh of real shapes; `flutter` marks the parts the wind or a wing beat moves.
  const pieced = (name: string, still: readonly Piece[], moving: readonly Piece[] = [], flutter = 0) => {
    const parts = [geometry.item(name, still, 0, 0, 0, solid)]
    if (moving.length) {
      const mesh = geometry.item(name, moving, 0, 0, 0, solid)
      const uv2 = mesh.getVerticesData(VertexBuffer.UV2Kind)!
      for (let i = 1; i < uv2.length; i += 2) uv2[i] = flutter
      mesh.setVerticesData(VertexBuffer.UV2Kind, uv2)
      parts.push(mesh)
    }
    const mesh = parts.length > 1 ? Mesh.MergeMeshes(parts, true)! : parts[0]
    mesh.name = name
    mesh.isPickable = false
    return mesh
  }
  const shapes = {
    round: pieced('round tree', scenes.roundTree()),
    conifer: pieced('conifer', scenes.conifer()),
    slender: pieced('slender tree', scenes.slenderTree()),
  }
  const place = (mesh: Mesh, items: { x: number; y?: number; z: number; scale: number[]; turn?: number }[], ground = false) => {
    const data = new Float32Array(items.length * 16)
    items.forEach(({ x, y = ground ? 0.012 : 0, z, scale, turn = 0 }, i) => {
      const m = Matrix.Scaling(scale[0], scale[1], scale[2]).multiply(Matrix.RotationY(turn))
      m.setTranslationFromFloats(x, y, z)
      m.copyToArray(data, i * 16)
    })
    mesh.thinInstanceSetBuffer('matrix', data, 16, true)
    mesh.alwaysSelectAsActiveMesh = true
    mesh.isPickable = false
    return mesh
  }
  for (const kind of ['round', 'conifer', 'slender'] as const) {
    const trees = scenery.trees.filter((tree) => tree.kind === kind).map((tree, i) => ({
      x: tree.x, z: tree.z, scale: [tree.size, tree.size * (0.92 + (i % 3) * 0.06), tree.size], turn: i * 1.7 }))
    rendered.push(place(shapes[kind], trees))
  }
  const blooms = ['#fff1bd', '#f6a089', '#c6a4e6']
  const flowerMeshes: Mesh[] = []
  for (const [color, hex] of blooms.entries()) {
    const flowers = pieced('flower clump', [
      ...[[0, 0.05, 0, 0.5, 0.17, 0.38], [0.12, 0.09, 0.05, 0.3, 0.18, 0.27], [-0.14, 0.08, -0.05, 0.26, 0.17, 0.25]].map(([x, y, z, w, h, d], i) => items.pebble(i ? '#91a94f' : '#657f45', x, y, z, w, h, d, [0, i, 0], 9)),
      ...scenes.flower(hex, 0.2, '#e5a341', -0.06, 0.02, 2), ...scenes.flower(hex, 0.16, '#e5a341', 0.13, -0.07, 1.6), ...scenes.flower(hex, 0.15, '#e5a341', 0.05, 0.13, 1.5),
    ])
    const clumps = scenery.flowerBeds.flatMap((bed, index) => {
      const { x, z, hx, hz } = centre(bed)
      return Array.from({ length: 12 }, (_, i) => ({
        x: x + (i % 4 - 1.5) * hx * 0.47 + Math.sin(i * 2.7 + index) * 0.13,
        y: 0.224,
        z: z + (Math.floor(i / 4) - 1) * hz * 0.50 + Math.cos(i * 3.2 + index) * 0.12,
        scale: [1, 0.75 + 0.20 * ((i + index) % 4), 1],
        turn: i * 1.7,
      })).filter((_, i) => (i + index) % blooms.length === color)
    })
    const placed = place(flowers, clumps)
    flowerMeshes.push(placed)
    rendered.push(placed)
  }

  // Small tufts outside the planters, independent of the loaded flower models.
  const sedge = pieced('plaza border sedge', scenes.tuft())
  const tufts = scenery.flowerBeds.flatMap((bed, i) => {
    const { x, z, hx, hz } = centre(bed)
    return Array.from({ length: 10 }, (_, j) => {
      const size = 0.65 + (j * 7 + i) % 5 * 0.18
      return {
        x: x + (j % 2 ? 1 : -1) * (hx - 0.23 + 0.045 * Math.sin(j + i)),
        y: 0.218, z: z + (Math.floor(j / 2) - 2) * (hz - 0.25) * 0.46,
        scale: [size, size, size], turn: j * 2.4 + i,
      }
    })
  })
  lite.push(place(sedge, tufts))

  // Tall grass on the two lawns, clear of everything that stands there and of the street.
  const grass = new Mesh('lawn grass', scene)
  {
    let seed = 73129
    const next = () => { seed = seed * 16807 % 2147483647; return seed / 2147483647 }
    const taken = [...scenery.benches, ...scenery.chairs, ...scenery.flowerBeds, ...scenery.planters, ...scenery.lamps, ...scenery.shelterPosts, scenery.bike, clubLink]
    const at: number[] = []
    const up: number[] = []
    const tint: number[] = []
    const order: number[] = []
    for (let i = 0; i < 9000; i++) {
      const x = (i % 2 ? 1 : -1) * (3.3 + next() * 12)
      const z = 25.15 + next() * 6.7
      if (taken.some((r) => x > r.x0 - 0.22 && x < r.x1 + 0.22 && z > r.z0 - 0.22 && z < r.z1 + 0.22)) continue
      const turn = next() * Math.PI
      const height = 0.16 + next() * 0.24
      const width = 0.03 + next() * 0.028
      const first = at.length / 3
      at.push(x - Math.cos(turn) * width, 0, z - Math.sin(turn) * width, x + Math.cos(turn) * width, 0, z + Math.sin(turn) * width,
        x + (next() - 0.5) * 0.14, height, z + (next() - 0.5) * 0.14)
      const light = 0.75 + next() * 0.35
      for (const v of [0.5, 0.5, 1.15]) {
        up.push(0, 1, 0)
        tint.push(0.3 * v * light, 0.46 * v * light * (v > 1 ? 1 : 0.8), 0.13 * v * light, 1)
      }
      order.push(first, first + 1, first + 2)
    }
    grass.setVerticesData(VertexBuffer.PositionKind, at)
    grass.setVerticesData(VertexBuffer.NormalKind, up)
    grass.setVerticesData(VertexBuffer.ColorKind, tint)
    grass.setIndices(order)
    grass.material = flatTone(scene, 'lawn grass', { linear: true, sway: 1 })
    grass.material.backFaceCulling = false
    grass.hasVertexAlpha = false
    grass.position.y = 0.02
    grass.isPickable = false
    grass.receiveShadows = true
    grass.freezeWorldMatrix()
    adoptThings(scene, [grass], new Float32Array(0))
  }

  function radial(name: string, rgb: string, alpha: number) {
    const texture = new DynamicTexture(name, { width: 64, height: 64 }, scene, true)
    const ctx = texture.getContext()
    const gradient = ctx.createRadialGradient(32, 32, 2, 32, 32, 31)
    gradient.addColorStop(0, `rgba(${rgb},${alpha})`)
    gradient.addColorStop(1, `rgba(${rgb},0)`)
    ctx.fillStyle = gradient
    ctx.fillRect(0, 0, 64, 64)
    texture.hasAlpha = true
    texture.update()
    return texture
  }
  const quad = (name: string, texture: DynamicTexture, additive: boolean) => {
    const mesh = CreateGround(name, { width: 2, height: 2 }, scene)
    const material = paint(name, '#000000')
    material.backFaceCulling = false
    material.disableDepthWrite = true
    if (additive) {
      material.disableLighting = true
      material.emissiveTexture = texture
      material.opacityTexture = texture
      material.alphaMode = Constants.ALPHA_ADD
    } else {
      material.diffuseTexture = texture
      material.useAlphaFromDiffuseTexture = true
    }
    mesh.material = material
    return mesh
  }
  // Blob shadows under every standing object; one mesh, one draw.
  const blobs: { x: number; z: number; scale: number[] }[] = []
  const radius = { round: 1.2, conifer: 1, slender: 0.65 }
  for (const tree of scenery.trees.slice(0, -2)) blobs.push({ x: tree.x, z: tree.z, scale: Array(3).fill(radius[tree.kind] * tree.size) })
  for (const rect of [...scenery.benches, ...scenery.chairs, ...scenery.flowerBeds, ...scenery.planters, scenery.bike, stalls.juice.bounds, stalls.strings.bounds]) {
    const { x, z, hx, hz } = centre(rect)
    blobs.push({ x, z, scale: [hx + 0.35, 1, hz + 0.35] })
  }
  for (const rect of [...scenery.columns, ...scenery.posts, ...scenery.lamps, ...scenery.shelterPosts]) {
    const { x, z } = centre(rect)
    blobs.push({ x, z, scale: [0.6, 1, 0.6] })
  }
  const blobShadowMesh = place(quad('blob shadows', radial('blob shadow', '0,0,0', 0.42), false), blobs, true)
  lite.push(blobShadowMesh)
  const leaves = new DynamicTexture('projected leaf shadows', { width: 192, height: 192 }, scene, true)
  const ctx = leaves.getContext()
  leaves.hasAlpha = true
  for (let i = 0; i < 128; i++) {
    const angle = i * 2.399963
    const radius = 79 * Math.sqrt(i / 128)
    const x = 96 + Math.cos(angle) * radius
    const y = 96 + Math.sin(angle) * radius * 0.79
    const size = 4 + i % 12
    ctx.save()
    ctx.translate(x, y)
    ctx.rotate(angle)
    const fade = ctx.createRadialGradient(0, 0, size * 0.23, 0, 0, size)
    fade.addColorStop(0, 'rgba(16,40,33,0.46)')
    fade.addColorStop(1, 'rgba(16,40,33,0)')
    ctx.scale(1, 0.66 + (i % 4) * 0.1)
    ctx.fillStyle = fade
    ctx.fillRect(-size, -size, size * 2, size * 2)
    ctx.restore()
  }
  leaves.update()
  const leafShadowMesh = place(quad('leaf shadows', leaves, false), [
    { x: -6.15, z: 26.0, scale: [3.0, 1, 2.2], turn: 0.21 },
    { x: 8.55, z: 26.6, scale: [2.7, 1, 2.2], turn: -0.29 },
    { x: -5.85, z: 31.15, scale: [2.2, 1, 1.7] },
  ], true)
  lite.push(leafShadowMesh)
  // Warm honey-gold additive glow pools cast onto the cobblestone plaza around lanterns & the badminton gate (1 draw call).
  const lanternGlowSpots = [
    ...lanternSpots.map(({ x, y, z }) => ({ x, z, y: 0.018, scale: [y, 1, y] })),
    ...scenery.flowerBeds.flatMap(bed => [bed.x0 + 0.16, bed.x1 - 0.16].map(x =>
      ({ x, z: bed.z1 - 0.16, y: 0.018, scale: [1.12, 1, 1.12] }))),
    ...wharfLamps.map(({ x, z }) => ({ x, z, y: 0.07, scale: [2, 1, 2] })),
    { x: -1.4, z: 26.6, y: 0.018, scale: [1.85, 1, 1.85] },
    { x: 1.4, z: 26.6, y: 0.018, scale: [1.85, 1, 1.85] },
  ]
  rendered.push(place(quad('lantern honey glow pools', radial('lantern honey glow', '255,170,60', 0.3), true), lanternGlowSpots))

  // Small butterflies fluttering around the flower beds — 1 draw call via thinInstances.
  const butterflyMesh = pieced('walkway butterflies', scenes.butterflyBody(), scenes.butterflyWings(), -2)
  const butterflyAnchors = scenery.flowerBeds.flatMap((bed, idx) => {
    const { x, z } = centre(bed)
    return idx < 2 ? [{ x, z, seed: idx * 2 }, { x: x + 0.35, z: z - 0.3, seed: idx * 2 + 1 }] : [{ x, z, seed: idx + 3 }]
  })
  const butterflyMatrices = new Float32Array(butterflyAnchors.length * 16)
  const butterflyColors = new Float32Array(butterflyAnchors.length * 4)
  const butterflyPalette = ['#ffe47a', '#9ee8ff', '#ffb3d9', '#d3f65a']
  butterflyAnchors.forEach((_, i) => {
    const c = Color3.FromHexString(butterflyPalette[i % butterflyPalette.length])
    butterflyColors.set([c.r, c.g, c.b, 1], i * 4)
  })
  butterflyMesh.thinInstanceSetBuffer('color', butterflyColors, 4, true)
  const bfMat = Matrix.Identity()
  const bfScale = Vector3.One()
  const bfQuat = Quaternion.Identity()
  const bfPos = Vector3.Zero()
  const butterflyPose = butterflyOffset(0, 0)
  function updateButterflies(now: number) {
    for (let i = 0; i < butterflyAnchors.length; i++) {
      const anchor = butterflyAnchors[i]
      writeButterflyPose(butterflyPose, anchor.seed, now)
      const { dx, dy, dz, yaw, flap } = butterflyPose
      Quaternion.FromEulerAnglesToRef(flap * 0.25, yaw, flap * 0.35, bfQuat)
      Matrix.ComposeToRef(bfScale, bfQuat, bfPos.set(anchor.x + dx, 0.24 + dy, anchor.z + dz), bfMat)
      bfMat.copyToArray(butterflyMatrices, i * 16)
    }
    butterflyMesh.thinInstanceBufferUpdated('matrix')
  }
  butterflyMesh.alwaysSelectAsActiveMesh = true
  butterflyMesh.thinInstanceSetBuffer('matrix', butterflyMatrices, 16, false)
  updateButterflies(0)
  lite.push(butterflyMesh)

  // Three sailboats drifting on the coastal waters flanking the plaza — 1 draw call via thinInstances.
  const sailboatMesh = pieced('walkway sailboats', scenes.sailboat())
  const boatRoutes = [
    { z: 66, baseX: -20, speed: 0.45, scale: 1.25 },
    { z: 78, baseX: 10, speed: -0.36, scale: 1.4 },
    { z: 64, baseX: -34, speed: 0.38, scale: 1.1 },
  ]
  const boatMatrices = new Float32Array(boatRoutes.length * 16)
  const boatMat = Matrix.Identity()
  const boatScale = Vector3.One()
  const boatQuat = Quaternion.Identity()
  const boatPos = Vector3.Zero()
  let glbBoats: TransformNode[] = []
  function updateCoastalBoats(now: number) {
    if (glbBoats.length === boatRoutes.length) {
      for (let i = 0; i < boatRoutes.length; i++) {
        const b = boatRoutes[i]
        const x = sailboatX(b.baseX, b.speed, now, 40)
        const boat = glbBoats[i]
        boat.position.set(x, seaY + 0.02 + Math.sin(now * 0.002 + i * 1.3) * 0.08, b.z)
        boat.rotation.set(Math.sin(now * 0.0016 + i) * 0.04, b.speed > 0 ? Math.PI / 2 : -Math.PI / 2, Math.cos(now * 0.0013 + i) * 0.03)
        boat.scaling.setAll(b.scale)
      }
      return
    }
    for (let i = 0; i < boatRoutes.length; i++) {
      const b = boatRoutes[i]
      const x = sailboatX(b.baseX, b.speed, now, 40)
      Quaternion.FromEulerAnglesToRef(Math.sin(now * 0.0016 + i) * 0.04, b.speed > 0 ? 0 : Math.PI, 0, boatQuat)
      Matrix.ComposeToRef(boatScale.setAll(b.scale), boatQuat, boatPos.set(x, seaY + 0.02, b.z), boatMat)
      boatMat.copyToArray(boatMatrices, i * 16)
    }
    sailboatMesh.thinInstanceBufferUpdated('matrix')
  }
  sailboatMesh.alwaysSelectAsActiveMesh = true
  sailboatMesh.thinInstanceSetBuffer('matrix', boatMatrices, 16, false)
  updateCoastalBoats(0)
  rendered.push(sailboatMesh)

  function driftBatch(mesh: Mesh, anchors: { x: number; z: number }[]) {
    const data = new Float32Array(anchors.length * 16)
    // Moving instances range beyond the source mesh bounds.
    mesh.alwaysSelectAsActiveMesh = true
    mesh.thinInstanceSetBuffer('matrix', data, 16, false)
    lite.push(mesh)
    return { mesh, anchors, data }
  }
  const buoys = driftBatch(pieced('harbour channel markers', scenes.buoy()), [{ x: -36, z: 26 }, { x: -40, z: 34 }, { x: -48, z: 29 }, { x: 42, z: 23 }, { x: 44, z: 36 }])
  const petals = driftBatch(pieced('windblown petals', scenes.petal()), [...scenery.trees.slice(0, 5), ...scenery.flowerBeds.flatMap(bed => [
    { x: bed.x0 - 0.6, z: bed.z0 }, { x: bed.x0, z: bed.z1 },
  ])])
  stepSeaBreeze(0, seaY, buoys, petals)

  // Both flocks share one wing rig and one dynamic instance buffer.
  const birdMesh = pieced('walkway birds', scenes.flyingGull(), scenes.gullWings(), -1)
  const birdMatrices = new Float32Array(8 * 16)
  birdMesh.alwaysSelectAsActiveMesh = true
  birdMesh.thinInstanceSetBuffer('matrix', birdMatrices, 16, false)
  stepFlocks(0, birdMesh, birdMatrices)
  lite.push(birdMesh)

  // Club voxel duck visitors: two stop in front of the Juice & Stringing stalls and bob rhythmically.
  const visitors: (VisitorPath & { scale: number; colors: readonly [string, string] })[] = [
    { x: -5.3, z: 26.8, dx: stalls.juice.x + 5.3, dz: stalls.juice.z - 26.8, pause: 2.6, faceHeading: 0, scale: 0.74, pace: 0.9, colors: ['#e1b677', '#f6dcad'] },
    { x: 5.8, z: 26.2, dx: stalls.strings.x - 5.8, dz: stalls.strings.z - 26.2, pause: 2.8, faceHeading: 0, scale: 0.86, pace: 0.82, colors: ['#89a994', '#c6d9ae'] },
    { x: -14.3, z: 28.0, dx: 0, dz: 4.2, pause: 1.2, scale: 0.94, pace: 0.89, colors: ['#bb8167', '#ffccb1'] },
  ]
  const visitorNodes = visitors.map(({ colors, scale, ...path }, index) => {
    const root = new TransformNode('club visitor', scene)
    root.scaling.setAll(scale)
    const duck = makeDuck(scene, geometry, root, colors, index + 1)
    return { root, duck, path }
  })
  const folk = makeFolkStage(scene, geometry, { ...city.kept, ...Object.fromEntries(visitorNodes.map(({ root }, i) => [`vit-${i + 1}`, root])) }, folkEvents)
  const park = makeParkStage(scene, geometry, parkPlan, parkEvents)
  const pose = visitorStateAt(0, visitors[0], 0)
  let lastVisitorFrame = 0
  function animateVisitors(now: number, moving = true) {
    stepShaderFx(now, moving && !reduced && fxState.waving, oceanSunGlint)
    if (moving && now - lastVisitorFrame < 50) return false
    lastVisitorFrame = now
    const eye = scene.activeCamera?.globalPosition
    for (let index = 0; index < visitorNodes.length; index++) {
      const { root, duck, path } = visitorNodes[index]
      writeVisitorPose(pose, now, path, index, moving)
      root.rotation.y = pose.heading
      root.position.set(pose.x, 0, pose.z)
      const near = eye && (eye.x - pose.x) ** 2 + (eye.z - pose.z) ** 2 < 18 ** 2
      duck.walk(pose.stride, pose.moving, pose.bounceY, now * 0.001, moving && near)
    }
    if (moving) {
      if (butterflyMesh.isEnabled()) updateButterflies(now)
      updateCoastalBoats(now)
      if (birdMesh.isEnabled()) stepFlocks(fxUniforms.time, birdMesh, birdMatrices)
      stepSeaBreeze(fxUniforms.time, seaY, buoys, petals)
    }
    return true
  }
  animateVisitors(0, false)

  // --- Minecraft-shader effects: real shadows, god rays, mirror sea, warm grade ---
  // Soft PCF shadows from the low sunset key light, fixed ortho over the plaza + terrace.
  const shadowGen = new ShadowGenerator(1024, sunsetKey)
  shadowGen.filter = ShadowGenerator.FILTER_PCF
  shadowGen.filteringQuality = ShadowGenerator.QUALITY_MEDIUM
  shadowGen.setDarkness(0.3)
  shadowGen.bias = 0.0018
  shadowGen.normalBias = 0.02
  sunsetKey.autoUpdateExtends = false
  sunsetKey.position.set(12, 18, -35)
  sunsetKey.orthoLeft = -26
  sunsetKey.orthoRight = 26
  sunsetKey.orthoTop = 30
  sunsetKey.orthoBottom = -24
  sunsetKey.shadowMinZ = 1
  sunsetKey.shadowMaxZ = 130
  const stillShadows = keepStillShadows(scene, shadowGen)
  const addMover = (mesh: AbstractMesh) => {
    shadowGen.addShadowCaster(mesh, false)
    stillShadows.moves(mesh)
  }
  for (const racer of city.racers) {
    for (const mesh of racer.getChildMeshes()) {
      if (mesh.name !== "racer shadow" && mesh.name !== "racer player ring") addMover(mesh)
    }
  }
  shadowGen.addShadowCaster(fillersMerged, false)
  shadowGen.addShadowCaster(circusMesh, false)
  shadowGen.addShadowCaster(shapes.round, false)
  shadowGen.addShadowCaster(shapes.conifer, false)
  shadowGen.addShadowCaster(shapes.slender, false)
  shadowGen.addShadowCaster(gateSignMesh, false)
  for (const { root } of visitorNodes) for (const mesh of root.getChildMeshes()) addMover(mesh)
  for (const mesh of [...flightSign.bird.getChildMeshes(), ...flightSign.coins]) addMover(mesh)
  plazaFloor.receiveShadows = true
  fillersMerged.receiveShadows = true
  circusMesh.receiveShadows = true
  circusMesh.freezeWorldMatrix()
  adoptThings(scene, [fillersMerged, raceTrim, lampsMerged, cityWindowsMerged, villageWindowsMerged, lanternMesh, ...flightSign.lights, ...city.signs], things)
  adoptThings(scene, [fishingGate, fishingSign])
  adoptThings(scene, [circusMesh], new Float32Array(tentThings()))
  const cityBoxingMesh = buildCityBoxingRing(scene, solid)
  adoptThings(scene, [cityBoxingMesh], new Float32Array(boxingThings()))
  for (const mesh of [gateSignMesh, sign, recordsSign, replaySign, ...courtyard.signs]) adoptThings(scene, [mesh])
  for (const mesh of [shapes.round, shapes.conifer, shapes.slender]) adoptThings(scene, [mesh])
  shadowGen.getShadowMap()?.renderList?.push(lanternMesh)

  // Mirror the scenery. The water material handles the sun glint at every quality level.
  const oceanMirror = new MirrorTexture('sunset ocean mirror', { ratio: 0.25 }, scene)
  oceanMirror.mirrorPlane = new Plane(0, -1, 0, seaY)
  oceanMirror.renderList = [skyDome.mesh, backdropMesh, lighthouse, villageWindowsMerged, sailboatMesh, buoys.mesh, ...cloudMeshes]
  oceanMirror.level = 0.8
  const waveBump = new DynamicTexture('ocean wave normals', { width: 64, height: 64 }, scene, true)
  {
    const bctx = waveBump.getContext()
    for (let y = 0; y < 64; y++) {
      for (let x = 0; x < 64; x++) {
        const sx = Math.sin((x + y * 0.6) * 0.55) * 38
        const sy = Math.cos((y - x * 0.4) * 0.5) * 38
        bctx.fillStyle = `rgb(${Math.round(128 + sx)},${Math.round(128 + sy)},255)`
        bctx.fillRect(x, y, 1, 1)
      }
    }
    waveBump.update()
  }
  oceanMat.bumpTexture = waveBump
  fxBumps.push(waveBump)
  scene.onDisposeObservable.addOnce(() => {
    for (let i = fxClouds.length - 1; i >= 0; i--) {
      const cloud = fxClouds[i]
      if (cloud === summitCloudRoot || cloudMeshes.some(mesh => mesh === cloud)) fxClouds.splice(i, 1)
    }
    const index = fxBumps.indexOf(waveBump)
    if (index >= 0) fxBumps.splice(index, 1)
  })
  const oceanFresnel = new FresnelParameters()
  oceanFresnel.bias = 0.35
  oceanFresnel.power = 1.6
  oceanMat.reflectionFresnelParameters = oceanFresnel

  let hasCoastalTrees = false
  let hasVoxelFlowers = false
  let hasGlbBoats = false
  let reduced = false
  const fxState = { bloom: false, reflections: false, shadows: false, waving: false }
  let hasGate = false
  let craneUnlocked = false
  function showFestival() {
    dockDetails.setEnabled(enabled)
    fallbackRod.setEnabled(!festivalModels[0].model)
    for (const piece of festivalModels) {
      const visible = enabled && (piece.name !== 'crane' || craneUnlocked)
      piece.fallback.setEnabled(visible && !piece.model)
      piece.model?.setEnabled(visible)
    }
  }
  function refreshFestival() {
    craneUnlocked = (loadFestival().album & 7) === 7
    setFestivalCrane(craneUnlocked)
    showFestival()
  }
  const festivalLifetime = new AbortController()
  scene.onDisposeObservable.addOnce(() => festivalLifetime.abort())
  async function loadFestivalModels() {
    const { loadGlb } = await import('./loadGlb')
    await Promise.all(festivalModels.map(async piece => {
      try {
        const asset = await loadGlb(scene, piece.url, festivalLifetime.signal)
        if (scene.isDisposed || festivalLifetime.signal.aborted || !asset.meshes.some(mesh => mesh.getTotalVertices())) {
          asset.dispose()
          return
        }
        const model = new TransformNode(`festival ${piece.name}`, scene)
        model.parent = dockDetails
        model.position.set(piece.x, piece.y, piece.z)
        asset.addAllToScene()
        for (const root of asset.rootNodes) root.parent = model
        for (const mesh of asset.meshes) {
          mesh.isPickable = false
          mesh.receiveShadows = true
        }
        for (const node of [...asset.transformNodes, ...asset.meshes]) {
          switch (node.name) {
            case 'pupils': dockMotion.pupils = node; dockMotion.pupilZ = node.position.z; break
            case 'paperHands':
              dockMotion.paperHands = node
              dockMotion.paperY = node.position.y
              dockMotion.paperZ = node.position.z
              break
            case 'crest': case 'otterHead': case 'rodArm': case 'catHead':
            case 'flipArm': case 'plateArm': case 'bearHead': case 'cookHead':
            case 'cable': case 'frontAxle': case 'rearAxle':
              bindFestivalJoint(node)
              dockMotion[node.name] = node
              break
            case 'fish':
              bindFestivalJoint(node)
              dockMotion.fish = node
              dockMotion.fishY = node.position.y
              break
          }
        }
        piece.model = model
        showFestival()
      } catch (error) {
        if (!festivalLifetime.signal.aborted) console.warn(`Festival ${piece.name} model unavailable.`, error)
      }
    }))
  }
  refreshFestival()
  window.addEventListener(festivalProgressEvent, refreshFestival)
  scene.onDisposeObservable.addOnce(() => window.removeEventListener(festivalProgressEvent, refreshFestival))
  function apply() {
    const motion = fxState.waving && !reduced
    fxUniforms.wave = motion ? 1 : 0
    if (!motion) oceanSunGlint.time = 0
    glowLayer.isEnabled = fxState.bloom && enabled && !reduced
    const shadowsOn = fxState.shadows && enabled
    if (sunsetKey.shadowEnabled !== shadowsOn) {
      sunsetKey.shadowEnabled = shadowsOn
      // The light itself has every mesh it falls on rebuild its light defines, so that none keeps the shadow sampler.
      // Never markAllMaterialsAsDirty here: it goes through all meshes once for every material, and the game stood
      // still for that just when a weak phone was struggling.
      scene.resetCachedMaterial()
    }
    syncOceanMirror()
    const showTown = enabled
    const raceRiderMeshes = new Set(city.racers.flatMap((racer) => racer.getChildMeshes()))
    for (const mesh of rendered) {
      mesh.setEnabled(mesh === skyDome.mesh || raceRiderMeshes.has(mesh) ? enabled : showTown)
    }
    skyDome.mesh.setEnabled(skyVisible(enabled, skyHidden, raceSkyHidden))
    city.raceRoot.setEnabled(enabled)
    skyDome.setNight(neonSkyVariant ? 0 : currentNight, enabled)
    gateSignMesh.setEnabled(showTown && hasGate)
    showFestival()
    entryFallback.setEnabled(showTown)
    shapes.round.setEnabled(showTown && !hasCoastalTrees)
    for (const flower of flowerMeshes) flower.setEnabled(showTown && !hasVoxelFlowers)
    sailboatMesh.setEnabled(showTown && !hasGlbBoats)
    props.setEnabled(showTown)
    courtyard.demo.setEnabled(showTown)
    for (const { root } of visitorNodes) root.setEnabled(showTown)
    flightSign.bird.setEnabled(showTown)
    folk.setEnabled(showTown)
    park.setEnabled(showTown)
    concert.setEnabled(showTown)
    concert.setLite(reduced)
    casilo.setEnabled(showTown)
    casilo.setLite(reduced)
    cityBoxingMesh.setEnabled(enabled)
    if (reduced) animateVisitors(0, false)
    for (const mesh of lite) mesh.setEnabled(showTown && !reduced)
    grass.setEnabled(showTown && fxState.bloom)
    blobShadowMesh.setEnabled(showTown)
    // Tight ambient contact remains under the longer sunset shadows.
    blobShadowMesh.visibility = shadowsOn ? 0.52 : 1
    leafShadowMesh.setEnabled(showTown && !reduced && !fxState.shadows)
    // Race particles (boost trails, dust, finish confetti) switch off with the
    // light tier, same as the other optional effects (bloom is false from
    // quality level 2 up, and reduced motion always drops them).
    city.setRaceFxEnabled(enabled && fxState.bloom && !reduced, reduced)
  }
  function relight() {
    const loaded = props.getChildMeshes()
    const renderList = shadowGen.getShadowMap()?.renderList
    for (const mesh of loaded) {
      mesh.receiveShadows = true
      if (renderList && !renderList.includes(mesh)) shadowGen.addShadowCaster(mesh, false)
    }
  }
  apply()
  // Far in the west the sky would run into the safari island, so it goes along with
  // the walker (`share` 1) instead of standing over the club (0).
  let skyAt = 0
  let skyX = 0
  let skyZ = 0
  function followSky(x: number, z: number, share: number, hidden: boolean) {
    skyHidden = hidden
    skyDome.mesh.setEnabled(skyVisible(enabled, skyHidden, raceSkyHidden))
    sunMesh.setEnabled(enabled && !hidden)
    if (!share && !skyAt) return
    if (share === skyAt && Math.hypot(x - skyX, z - skyZ) < 0.01) return
    skyAt = share
    skyX = x
    skyZ = z
    for (const mesh of [skyDome.mesh, skyDome.stars]) {
      mesh.unfreezeWorldMatrix()
      mesh.position.set(x * share, 0, z * share)
      if (mesh === skyDome.mesh) mesh.scaling.setAll(1 + 0.75 * share)
      mesh.freezeWorldMatrix()
    }
  }

  // Distance-based zone culling (docs/LOOK.md section 6): switch far sub-scenes
  // off while the walker is on the other side of the city so Babylon skips them.
  let zoneX = Number.NaN
  let zoneZ = Number.NaN
  const parkMidX = (cityKitePark.x0 + cityKitePark.x1) * 0.5
  const parkMidZ = (cityKitePark.z0 + cityKitePark.z1) * 0.5
  const casiloMidX = (casiloSite.x0 + casiloSite.x1) * 0.5
  const casiloMidZ = (casiloSite.z0 + casiloSite.z1) * 0.5
  function updateCityZones(x: number, z: number) {
    if (!enabled) return
    if (Math.abs(x - zoneX) < 2 && Math.abs(z - zoneZ) < 2) return
    zoneX = x
    zoneZ = z
    const nearBox = Math.hypot(x - boxingRing.x, z - boxingRing.z) < 88
    const nearCasilo = Math.hypot(x - casiloMidX, z - casiloMidZ) < 88
    const nearPark = Math.hypot(x - parkMidX, z - parkMidZ) < 92
    const nearConcert = Math.hypot(x - concertStageAnchor.x, z - concertStageAnchor.z) < 95
    if (cityBoxingMesh.isEnabled(false) !== nearBox) {
      cityBoxingMesh.setEnabled(nearBox)
      setMeshExcluded(scene, cityBoxingMesh, !nearBox)
    }
    casilo.setEnabled(nearCasilo)
    park.setEnabled(nearPark)
    concert.setEnabled(nearConcert)
  }

  function setReflectionThrottle(rate: number) {
    if (oceanMirror.refreshRate !== rate) oceanMirror.refreshRate = rate
  }

  return {
    followSky,
    setReflectionThrottle,
    setRaceSkyHidden(hidden: boolean) {
      if (raceSkyHidden === hidden) return
      raceSkyHidden = hidden
      skyDome.mesh.setEnabled(skyVisible(enabled, skyHidden, raceSkyHidden))
    },
    updateCityZones,
    oceanMat,
    get hasPlazaGate() { return hasGate },
    shipRotation: ship.rotation,
    stringAt: courtyard.stringAt,
    animateVisitors,
    setLanternGlow,
    phoCarry: city.phoCarry,
    showPhoShift: city.showPhoShift,
    setPhoRoomActive: city.setPhoRoomActive,
    setNeonSky,
    startRace: city.startRace,
    quitRace: city.quitRace,
    setRacePaused: city.setRacePaused,
    boostRace: city.boostRace,
    triggerRaceAction: city.triggerRaceAction,
    useRaceItem: city.useRaceItem,
    skipFlyover: city.skipFlyover,
    setSteer: city.setSteer,
    setThrottle: city.setThrottle,
    setBrake: city.setBrake,
    setDrift: city.setDrift,
    resetDrift: city.resetDrift,
    isTrickZoneActive: city.isTrickZoneActive,
    setBoost: city.setBoost,
    setRaceEquippedParts: city.setRaceEquippedParts,
    racerPose: city.racerPose,
    stepRaceFrame: city.stepRaceFrame,
    setCoinListener: city.setCoinListener,
    setRaceAudioListener: city.setRaceAudioListener,
    raceHud: city.raceHud,
    setRaceFxEnabled: city.setRaceFxEnabled,
    clearRaceFx: city.clearRaceFx,
    stepRaceFxIdle: city.stepRaceFxIdle,
    setCityNeon: city.setCityNeon,
    stepCityNeon: city.stepCityNeon,
    setUnderwaterQuality(level: number) {
      city.setUnderwaterQuality(level)
    },
    cemetery: city.cemetery,
    gate, gateThings,
    folk,
    park,
    async loadDecorations() {
      const { loadClubProps, loadSunsetSailboats } = await import('./clubProps')
      if (scene.isDisposed) return
      await Promise.allSettled([
        loadFestivalModels(),
        loadClubProps(scene, props, {
          onGate: () => { hasGate = true; apply() },
          replaceTrees: () => { hasCoastalTrees = true },
          replaceFlowerBeds: () => { hasVoxelFlowers = true },
          onLanternMeshes: (meshes) => {
            glbLanternMeshes = meshes
            boostLanternMaterials(meshes, currentNight)
            for (const mesh of meshes) {
              glowLayer.addIncludedOnlyMesh(mesh as Mesh)
              glowFactors.set(mesh, 1.0)
            }
          },
        }),
        loadSunsetSailboats(scene, boatRoutes.length, props).then((boats) => {
          if (scene.isDisposed || boats.length !== boatRoutes.length) return
          glbBoats = boats
          hasGlbBoats = true
          updateCoastalBoats(performance.now())
        }),
      ])
      if (!scene.isDisposed) {
        relight()
        for (const boat of glbBoats) oceanMirror.renderList?.push(...boat.getChildMeshes())
        apply()
      }
    },
    async loadArchitecture(onLoaded: () => void) {
      const { loadEntryModules } = await import('./entryModuleModels')
      if (!scene.isDisposed) {
        await loadEntryModules(scene, Array.from(entryModules.values()), onLoaded, props)
        if (!scene.isDisposed) relight()
      }
    },
    async loadStall(stall: Stall, onLoaded: () => void) {
      const { loadEntryModules } = await import('./entryModuleModels')
      if (!scene.isDisposed) {
        await loadEntryModules(scene, stallModules[stall], onLoaded, props)
        if (!scene.isDisposed) relight()
      }
    },
    animateFlight(now: number, x: number, z: number, still: boolean) {
      return flightSign.step(now, x, z, still)
    },
    animateConcert(now: number, x: number, z: number, still: boolean) {
      return concert.update(now, x, z, still)
    },
    setConcertShowMode(mode: 'show' | 'idle') {
      concert.setShowMode(mode)
    },
    animateCemetery(now: number, x: number, z: number, still: boolean) {
      return city.animateCemetery(now, x, z, still)
    },
    liftCemetery() {
      city.liftCemetery()
    },
    rebaseCemeteryFog() {
      city.rebaseCemeteryFog()
    },
    animateFestival(now: number, x: number, z: number, still: boolean) {
      const visible = Math.abs(x - dockOrigin.x) < 32 && Math.abs(z - dockOrigin.z) < 30
      if (!visible && !dockActive) return false
      if (visible && dockActive && now - previousDockFrame < 33) return false
      if (dockReaction && now > reactAt + 2750) dockReaction = 0
      const reaction = now >= reactAt ? dockReaction : 0
      if (visible && dockActive && still && previousDockStill && previousDockReaction === reaction) return false
      dockActive = visible
      previousDockFrame = now
      previousDockReaction = reaction
      previousDockStill = still
      animateFestivalDock(dockMotion, now, still, visible, toDockX(x), toDockZ(z), reaction, now - reactAt, craneUnlocked)
      dockDuck.walk(now * 0.0014, !still && visible, 0, now * 0.001, !still && visible)
      return visible
    },
    setEnabled(on: boolean) {
      enabled = on
      apply()
    },
    setLite(on: boolean) {
      reduced = on
      apply()
    },
    setEffects(fx: ShaderFx) {
      fxState.bloom = fx.bloom
      fxState.reflections = fx.reflections
      fxState.shadows = fx.shadows
      fxState.waving = fx.waving
      apply()
    },
    addShadowCaster(node: TransformNode) {
      for (const mesh of node.getChildMeshes()) addMover(mesh)
    },
  }
}
