import { bubbleInterval, rockGuide, samplePush, pushPose } from './raceView.hot'
import { Color3, Color4 } from '@babylonjs/core/Maths/math.color'
import { Quaternion, Vector3 } from '@babylonjs/core/Maths/math.vector'
import { CreateGround } from '@babylonjs/core/Meshes/Builders/groundBuilder'
import { CreateCylinder } from '@babylonjs/core/Meshes/Builders/cylinderBuilder'
import { CreatePlane } from '@babylonjs/core/Meshes/Builders/planeBuilder'
import '@babylonjs/core/Meshes/thinInstanceMesh'
import { CreateTorus } from '@babylonjs/core/Meshes/Builders/torusBuilder'
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial'
import { PointLight } from '@babylonjs/core/Lights/pointLight'
import { DynamicTexture } from '@babylonjs/core/Materials/Textures/dynamicTexture'
import { Texture } from '@babylonjs/core/Materials/Textures/texture'
import { Mesh } from '@babylonjs/core/Meshes/mesh'
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import type { Scene } from '@babylonjs/core/scene'
import type { BlockPattern } from './blockStyle'
import { clearRaceFx, emitFinishConfetti, emitPickup, raceFxColors, raceFxMatrices, raceFxOrigin, stepRaceFx } from './raceFx.hot'
import { gymSign } from './gym'
import { copyFor, defaultLocale } from './i18n'
import { cemeteryFloatLife, cemeteryFloatMax, cemeteryGraveAt, cemeteryPlantedFromMask, floatDrift, floatFade, newSoulState, stepCemeterySoul } from './cemetery'
import { makePlazaPaverTexture } from './sunsetSky'
import { BEACH_RAMP, SEABED_RECT, SEABED_TOP, approachYaw, beachRampY, countdownSeconds, createRaceClock, driftLat, grandPrixPath, shiftRaceClock, nextEdgeStuck, pitchAt, pointAt, rockBlocks, rockObstacles, rollAt, SEA_Y, seaSurfaceAlpha, sectorAt, slopeFactor, streetHalfWidth, trackLength, turnDelta, validateTrackPath } from './grandPrix'
import type { TrackSample } from './grandPrix'
import type { makeGeometry } from './geometry'
import {
  cityBackLane, cityBridge, cityBuildings, cityEastLane, cityEnterables, cityGarden, cityGate,
  cityLand, cityLanding, cityNorthLand, cityNorthYard, cityPlayground, cityProps, citySquare, cityStreet, cityWestLand,
  allotmentPlots, cemeteryBridge, cemeteryBridgeRails, cemeteryCrypt, cemeteryCrypts, cemeteryDryWell, cemeteryFences, cemeteryFloatEnd, cemeteryFloatStart, cemeteryFogPools, cemeteryGatePosts, cemeteryGateX, cemeteryGraves, cemeteryIsland, cemeteryLand, cemeteryLanterns, cemeteryMistCurtains, cemeteryPath, cemeteryStele, cemeteryStoneFences, cemeteryTrees, cemeteryWalls, cemeteryWell, cemeteryWhisperSpots, cemeteryZone, festivalPier, festivalWalk, foodStalls, houseSolids, marketStalls, nursingHome, parkLake, pierDeck, pierRails, trackTerrain, wallThickness,
} from './walkmap'

type Block = (hex: string, x: number, y: number, z: number, w: number, h: number, d: number, into?: Mesh[], pat?: BlockPattern) => Mesh

// Scratch samples and quaternions for the per-frame drive loop: posing three
// racers must not allocate.
const driveSampleA: TrackSample = { x: 0, y: 0, z: 0, yaw: 0 }
const driveSampleB: TrackSample = { x: 0, y: 0, z: 0, yaw: 0 }
const poseSample: TrackSample = { x: 0, y: 0, z: 0, yaw: 0 }
const poseYawQuat = new Quaternion()
const posePitchQuat = new Quaternion()
const poseRollQuat = new Quaternion()

export type RaceResult = { seconds: number; place: number; total: number; bestLap?: number; coins?: number; aborted?: boolean }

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

export function makeCity(scene: Scene, geometry: ReturnType<typeof makeGeometry>, block: Block,
  // Sets the opacity of the ocean surface plane (built in walkway.ts).
  onSeaSurfaceAlpha?: (alpha: number) => void) {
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

  // Cemetery haunting state, animated by animateCemetery near the return:
  // the fog that closes over the plot, the wandering soul that drifts the dirt
  // track as its wisp and lunges at visitors who stir the graves, flickering
  // incense flames on the ritual graves, and a cold light that follows
  // visitors in.
  const cemeteryWispMeshes: Mesh[] = []
  const cemeteryWispOffsets: [number, number, number][] = []
  const cemeteryGlowMats: StandardMaterial[] = []
  let cemeteryLight: PointLight | undefined
  let cemeteryActive = false
  let cemeteryFrameAt = 0
  // The wandering soul's position and mood. Step rules live in ./cemetery;
  // animateCemetery drives them with the visitor's spot and reports a catch
  // to the lobby, which walks the visitor back to the gate.
  let cemeterySoul = newSoulState()
  let cemeterySoulAt = 0
  // White smoke plumes for the incense sticks planted at the ritual graves
  // (three puffs each); the bit mask comes from the UI through
  // setCemeteryIncense.
  const cemeterySmoke: Mesh[] = []
  const cemeterySmokeBase: [number, number, number][] = []
  let cemeteryIncense = 0
  function setCemeteryIncense(mask: number) {
    const next = mask & 7
    // Leaving the plot clears the sticks; the soul starts over from its grave.
    if (next === 0 && cemeteryIncense !== 0) cemeterySoul = newSoulState()
    cemeteryIncense = next
  }
  // Oil lanterns along the track, pools of mist on the ground and the faint
  // whispers at the gate, the old stone and the crypts. animateCemetery drives
  // all of them from the one clock, without allocating per frame.
  const cemeteryFlames: Mesh[] = []
  const cemeteryFlameMats: StandardMaterial[] = []
  const cemeteryLanternBase: [number, number][] = []
  const cemeteryPoolMeshes: Mesh[] = []
  const cemeteryPoolBase: [number, number][] = []
  const cemeteryWhisperPlanes: Mesh[] = []
  const cemeteryWhisperMats: StandardMaterial[] = []
  const cemeteryWhisperTextures: DynamicTexture[] = []
  const cemeteryWhisperLine: number[] = []
  const cemeteryWhisperAlpha: number[] = []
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

  // Nghĩa trang Bình Minh: the whole island walled off under the fog. An iron
  // gate hangs open between two stone posts; a dirt track winds between rows
  // of broken graves, past a crypt and on to the old well; dead cypresses
  // stand in the mist. The wisp, the cold light and the fog itself are driven
  // by animateCemetery.
  {
    const landX = (cemeteryLand.x0 + cemeteryLand.x1) / 2
    const landZ = (cemeteryLand.z0 + cemeteryLand.z1) / 2
    const landW = cemeteryLand.x1 - cemeteryLand.x0
    const landD = cemeteryLand.z1 - cemeteryLand.z0
    // Dark moss ground with a colder rim under the fence.
    block('#3f4a3a', landX, 0.015, landZ, landW, 0.02, landD)
    block('#35402f', landX, 0.028, landZ, landW - 1.4, 0.012, landD - 1.4)
    // Approach path on the west-land shore, the bridge deck, then the dirt
    // track winding in through the gate and round to the old well.
    block('#c9bb9c', cemeteryGateX, 0.03, -3, 3, 0.02, 14)
    for (let leg = 1; leg < cemeteryPath.length; leg++) {
      const from = cemeteryPath[leg - 1]
      const to = cemeteryPath[leg]
      const length = Math.hypot(to.x - from.x, to.z - from.z)
      const steps = Math.max(1, Math.ceil(length / 0.8))
      for (let step = 0; step <= steps; step++) {
        const t = step / steps
        const x = from.x + (to.x - from.x) * t
        const z = from.z + (to.z - from.z) * t
        const shade = (leg + step) % 3
        block(shade === 0 ? '#5a5142' : shade === 1 ? '#514838' : '#4b4437', x, 0.036, z, 1.4, 0.016, 1.4)
      }
    }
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
    // Floating paper lanterns for the sea channel: a small pool of lotus
    // lanterns let go at the bridge head, sharing the paper, tray and flame
    // materials. animateCemetery drifts each one out from the shore and
    // fades it into the fog; releaseCemeteryFloat starts the next one.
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
    // The perimeter fence: mossy stone rails on timber posts, open only at
    // the gate in the north side.
    for (const fence of cemeteryFences) {
      const cx = (fence.x0 + fence.x1) / 2
      const cz = (fence.z0 + fence.z1) / 2
      const horizontal = fence.x1 - fence.x0 >= fence.z1 - fence.z0
      for (const railY of [0.55, 0.95]) {
        block('#5f665c', cx, railY, cz, fence.x1 - fence.x0, 0.07, fence.z1 - fence.z0)
      }
      block('#4b5f43', cx, 1.0, cz, fence.x1 - fence.x0 + 0.04, 0.05, fence.z1 - fence.z0 + 0.04)
      const posts = Math.max(2, Math.round((horizontal ? fence.x1 - fence.x0 : fence.z1 - fence.z0) / 3.2))
      for (let i = 0; i <= posts; i++) {
        const t = i / posts
        const px = horizontal ? fence.x0 + (fence.x1 - fence.x0) * t : cx
        const pz = horizontal ? cz : fence.z0 + (fence.z1 - fence.z0) * t
        block('#5d4a36', px, 0.6, pz, 0.16, 1.2, 0.16)
      }
    }
    // The gate: two tall stone posts (plinth, shaft, cap and a carved block on
    // top) and the wrought-iron leaves folded back along the inside of the
    // fence, with the name board above the opening.
    for (const post of cemeteryGatePosts) {
      const px = (post.x0 + post.x1) / 2
      const pz = (post.z0 + post.z1) / 2
      block('#55524b', px, 0.3, pz, 0.92, 0.6, 0.92)
      block('#8a867b', px, 1.55, pz, 0.68, 1.9, 0.68)
      block('#a39e91', px, 2.58, pz, 0.92, 0.22, 0.92)
      block('#6c6960', px, 2.82, pz, 0.44, 0.26, 0.44)
    }
    const iron = '#22262c'
    for (const side of [-1, 1]) {
      const hingeX = cemeteryGateX + side * 1.85
      const leafZ = cemeteryLand.z1 - 0.42
      const leafX = hingeX + side * 1.05
      for (const railY of [0.42, 1.66]) block(iron, leafX, railY, leafZ, 2.0, 0.08, 0.08)
      for (let bar = 0; bar < 5; bar++) {
        const bx = hingeX + side * (0.3 + bar * 0.38)
        block(iron, bx, 1.04, leafZ, 0.07, 1.3, 0.07)
        block('#3a4048', bx, 1.76, leafZ, 0.11, 0.16, 0.03)
      }
    }
    block(iron, cemeteryGateX, 3.06, cemeteryLand.z1, 4.9, 0.14, 0.14)
    signs.push(gymSign(scene, geometry, 'NGHĨA TRANG', '#cfd8c8', cemeteryGateX, 2.7, cemeteryLand.z1, 3.4, 0.56))
    // Low mossy walls between the rows: stone stubs with a mossy cap.
    for (const wall of cemeteryWalls) {
      const wx = (wall.x0 + wall.x1) / 2
      const wz = (wall.z0 + wall.z1) / 2
      block('#6d7268', wx, 0.5, wz, wall.x1 - wall.x0, 1.0, wall.z1 - wall.z0)
      block('#4e6344', wx, 1.04, wz, wall.x1 - wall.x0 + 0.08, 0.12, wall.z1 - wall.z0 + 0.08)
    }
    // Dry-stone fences: stacked field stones with a capstone, lower than the
    // mossy walls, closing a few of the maze's shortcuts.
    for (const fence of cemeteryStoneFences) {
      const fx = (fence.x0 + fence.x1) / 2
      const fz = (fence.z0 + fence.z1) / 2
      const alongX = fence.x1 - fence.x0 >= fence.z1 - fence.z0
      const length = alongX ? fence.x1 - fence.x0 : fence.z1 - fence.z0
      const stones = Math.max(2, Math.round(length / 0.55))
      for (let i = 0; i < stones; i++) {
        const along = -length / 2 + (i + 0.5) * (length / stones)
        const sx = alongX ? fx + along : fx
        const sz = alongX ? fz : fz + along
        const tall = i % 3 === 0
        block(tall ? '#7c7d74' : '#8b8c82', sx, 0.34, sz, alongX ? 0.5 : 0.62, 0.68, alongX ? 0.62 : 0.5)
        block('#6a6b62', sx, 0.74, sz, alongX ? 0.44 : 0.56, 0.18, alongX ? 0.56 : 0.44)
      }
    }
    // The crypt: a squat stone tomb on a plinth, cornice, stepped slab roof,
    // a dark doorway facing the track and a carved urn beside it.
    {
      const cryptX = (cemeteryCrypt.x0 + cemeteryCrypt.x1) / 2
      const cryptZ = (cemeteryCrypt.z0 + cemeteryCrypt.z1) / 2
      const cryptW = cemeteryCrypt.x1 - cemeteryCrypt.x0
      const cryptD = cemeteryCrypt.z1 - cemeteryCrypt.z0
      block('#595951', cryptX, 0.18, cryptZ, cryptW + 1.0, 0.36, cryptD + 1.0)
      block('#84877d', cryptX, 1.66, cryptZ, cryptW, 3.0, cryptD)
      block('#6f7268', cryptX, 3.32, cryptZ, cryptW + 0.5, 0.28, cryptD + 0.5)
      block('#5f6259', cryptX, 3.74, cryptZ, cryptW + 0.1, 0.6, cryptD + 0.1)
      block('#4f5249', cryptX, 4.16, cryptZ, cryptW - 1.2, 0.32, cryptD - 1.2)
      block('#3a3d36', cryptX, 4.48, cryptZ, 0.5, 0.44, 0.5)
      block('#12181a', cemeteryCrypt.x1 - 0.05, 1.32, cryptZ, 0.12, 2.3, 1.2)
      block('#8b8e84', cemeteryCrypt.x1 + 0.02, 2.56, cryptZ, 0.12, 0.3, 1.6)
      block('#4e5149', cemeteryCrypt.x1 + 0.34, 0.24, cryptZ, 0.66, 0.2, 1.8)
      block('#75786d', cemeteryCrypt.x1 + 0.2, 0.72, cryptZ - 1.56, 0.34, 0.62, 0.34)
      block('#6b6e63', cemeteryCrypt.x1 + 0.2, 1.08, cryptZ - 1.56, 0.46, 0.14, 0.46)
    }
    // The old well: a ring of mossy stones, black water, two posts, a little
    // shingle roof, a rope and a bucket.
    {
      const wellX = (cemeteryWell.x0 + cemeteryWell.x1) / 2
      const wellZ = (cemeteryWell.z0 + cemeteryWell.z1) / 2
      for (let stone = 0; stone < 10; stone++) {
        const angle = (stone / 10) * Math.PI * 2
        block('#6f7368', wellX + Math.cos(angle) * 0.72, 0.44, wellZ + Math.sin(angle) * 0.72, 0.46, 0.88, 0.46)
      }
      block('#10161a', wellX, 0.34, wellZ, 1.2, 0.06, 1.2)
      block('#4b5f43', wellX, 0.9, wellZ, 1.86, 0.08, 1.86)
      for (const side of [-1, 1]) block('#4a3a2c', wellX + side * 0.82, 1.5, wellZ, 0.16, 2.4, 0.16)
      block('#4a3a2c', wellX, 2.74, wellZ, 2.1, 0.16, 0.16)
      block('#333a33', wellX, 2.94, wellZ, 2.6, 0.14, 1.5)
      block('#2b332c', wellX, 3.06, wellZ, 2.0, 0.12, 1.1)
      block('#c9b48a', wellX, 2.1, wellZ, 0.05, 1.3, 0.05)
      block('#5a4632', wellX, 1.34, wellZ, 0.38, 0.4, 0.38)
    }
    // The dry well: a cracked ring of field stones round a plugged shaft,
    // one stone fallen out of the rim.
    {
      const dryX = (cemeteryDryWell.x0 + cemeteryDryWell.x1) / 2
      const dryZ = (cemeteryDryWell.z0 + cemeteryDryWell.z1) / 2
      for (let stone = 0; stone < 9; stone++) {
        if (stone === 6) continue
        const angle = (stone / 9) * Math.PI * 2
        const height = stone % 2 ? 0.7 : 0.62
        block(stone % 3 ? '#6a6d62' : '#585b52', dryX + Math.cos(angle) * 0.7, height / 2 + 0.06, dryZ + Math.sin(angle) * 0.7, 0.42, height, 0.42)
      }
      block('#20221e', dryX, 0.1, dryZ, 1.06, 0.1, 1.06)
      block('#4b4a42', dryX, 0.19, dryZ, 0.7, 0.12, 0.7)
      const loose = block('#7e8076', dryX - 1.06, 0.2, dryZ + 0.5, 0.42, 0.4, 0.42)
      loose.rotation.z = 0.5
    }
    // Walk-through crypts: low stone chambers with a doorway at each end, the
    // stone coffin inside and a slab roof split by a crack. The walker steps
    // in through a doorway, rounds the coffin and comes out the far side.
    {
      const cryptWall = wallThickness * 0.8
      for (const shell of cemeteryCrypts) {
        const walls = shell.walls
        const outer = {
          x0: Math.min(...walls.map(({ x0 }) => x0)), x1: Math.max(...walls.map(({ x1 }) => x1)),
          z0: Math.min(...walls.map(({ z0 }) => z0)), z1: Math.max(...walls.map(({ z1 }) => z1)),
        }
        const cx = (outer.x0 + outer.x1) / 2
        const cz = (outer.z0 + outer.z1) / 2
        block('#3a3c36', cx, 0.05, cz, outer.x1 - outer.x0, 0.1, outer.z1 - outer.z0)
        for (const wall of walls) {
          const wx = (wall.x0 + wall.x1) / 2
          const wz = (wall.z0 + wall.z1) / 2
          block('#7d8076', wx, 1.15, wz, wall.x1 - wall.x0, 2.3, wall.z1 - wall.z0)
          block('#4d6345', wx, 2.34, wz, wall.x1 - wall.x0 + 0.06, 0.1, wall.z1 - wall.z0 + 0.06)
        }
        for (const door of shell.doors) {
          const across = door.side === 'north' || door.side === 'south'
          const dx = across ? door.at : door.side === 'east' ? outer.x1 - cryptWall / 2 : outer.x0 + cryptWall / 2
          const dz = across ? (door.side === 'north' ? outer.z1 - cryptWall / 2 : outer.z0 + cryptWall / 2) : door.at
          block('#9a9d92', dx, 2.26, dz, across ? door.width + 0.3 : cryptWall + 0.06, 0.24, across ? cryptWall + 0.06 : door.width + 0.3)
        }
        const roofW = outer.x1 - outer.x0 - 0.5
        const roofD = outer.z1 - outer.z0 - 0.5
        const roofA = block('#6f7268', cx - 0.1, 2.62, cz - roofD / 4, roofW, 0.22, roofD / 2 - 0.1)
        roofA.rotation.x = 0.04
        const roofB = block('#63665c', cx + 0.1, 2.7, cz + roofD / 4, roofW, 0.22, roofD / 2 - 0.1)
        roofB.rotation.x = -0.05
        const coffin = shell.interiorWall
        const coffinX = (coffin.x0 + coffin.x1) / 2
        const coffinZ = (coffin.z0 + coffin.z1) / 2
        block('#5c5f56', coffinX, 0.34, coffinZ, coffin.x1 - coffin.x0, 0.44, coffin.z1 - coffin.z0)
        block('#878a7f', coffinX, 0.72, coffinZ, coffin.x1 - coffin.x0 - 0.16, 0.34, coffin.z1 - coffin.z0 - 0.16)
      }
    }
    // Dense curtains of mist across a few passages: stacked pale banks of fog
    // that hide the far side of the lane but let the walker through.
    {
      const curtainMat = geometry.paint('cemetery mist curtain', '#cfdfe6', 0.9)
      curtainMat.alpha = 0.34
      curtainMat.disableLighting = true
      for (const curtain of cemeteryMistCurtains) {
        const cx = (curtain.x0 + curtain.x1) / 2
        const cz = (curtain.z0 + curtain.z1) / 2
        const alongX = curtain.x1 - curtain.x0 >= curtain.z1 - curtain.z0
        const length = alongX ? curtain.x1 - curtain.x0 : curtain.z1 - curtain.z0
        const banks = Math.max(2, Math.round(length / 0.95))
        for (let i = 0; i < banks; i++) {
          const along = -length / 2 + (i + 0.5) * (length / banks)
          for (const [level, spread, lift] of [[0.75, 1.0, 1.0], [1.65, 1.28, 1.18], [2.5, 1.05, 1.12]] as const) {
            const puff = geometry.ball(
              `cemetery mist ${cx} ${cz} ${i} ${level}`,
              alongX ? cx + along : cx, level * lift, alongX ? cz : cz + along,
              alongX ? 0.9 : 1.55 * spread, 1.25 * lift, alongX ? 1.55 * spread : 0.9,
              curtainMat, 8,
            )
            puff.isPickable = false
            extra.push(puff)
          }
        }
      }
    }
    // Oil lanterns along the dirt track: an iron post, a glass head in a dark
    // frame and a flame with its own material so animateCemetery can gutter
    // and put it out as the visitor walks up.
    {
      const glassMat = geometry.paint('cemetery lantern glass', '#e9d3a2', 0.5)
      glassMat.alpha = 0.42
      glassMat.disableLighting = true
      for (const lantern of cemeteryLanterns) {
        block('#23262a', lantern.x, 0.72, lantern.z, 0.09, 1.44, 0.09)
        block('#3a3d42', lantern.x, 1.46, lantern.z, 0.3, 0.08, 0.3)
        const glass = block('#e9d3a2', lantern.x, 1.68, lantern.z, 0.3, 0.38, 0.3)
        glass.material = glassMat
        block('#2a2d31', lantern.x, 1.9, lantern.z, 0.4, 0.07, 0.4)
        const flameMat = geometry.paint(`cemetery lantern flame ${lantern.x} ${lantern.z}`, '#ffd27a', 1.6)
        const flame = geometry.ball(`cemetery lantern flame ${lantern.x} ${lantern.z}`, lantern.x, 1.7, lantern.z, 0.16, 0.28, 0.16, flameMat, 8)
        flame.isPickable = false
        extra.push(flame)
        cemeteryFlames.push(flame)
        cemeteryFlameMats.push(flameMat)
        cemeteryLanternBase.push([lantern.x, lantern.z])
      }
    }
    // Pools of mist lying on the ground and over the graves: flat pale banks
    // that animateCemetery slides slowly across the plot.
    {
      const poolMat = geometry.paint('cemetery mist pool', '#cfdfe6', 0.9)
      poolMat.alpha = 0.2
      poolMat.disableLighting = true
      for (const pool of cemeteryFogPools) {
        for (const [offset, scale, lift] of [[0, 1.0, 0.42], [0.7, 0.78, 0.52], [-0.6, 0.66, 0.62]] as const) {
          const x = pool.x + offset
          const z = pool.z + offset * 0.5
          const mesh = geometry.ball(
            `cemetery fog pool ${pool.x} ${pool.z} ${offset}`,
            x, lift, z, pool.rx * 1.5 * scale, 0.55, pool.rz * 1.5 * scale, poolMat, 10,
          )
          mesh.isPickable = false
          extra.push(mesh)
          cemeteryPoolMeshes.push(mesh)
          cemeteryPoolBase.push([x, z])
        }
      }
    }
    // Faint whispers at the gate, the old stone and the crypts: one texture
    // per line, one plane per spot whose line and fade animateCemetery turns.
    {
      const lines = copyFor[defaultLocale].city.cemetery.whisper
      for (let i = 0; i < lines.length; i++) {
        const texture = new DynamicTexture(`cemetery whisper ${i}`, { width: 512, height: 128 }, scene, true)
        texture.hasAlpha = true
        const ctx = texture.getContext()
        ctx.clearRect(0, 0, 512, 128)
        ctx.font = 'italic 300 52px Georgia, serif'
        ctx.fillStyle = 'rgba(214, 236, 242, 0.92)'
        ctx.fillText(lines[i], (512 - Math.min(480, ctx.measureText(lines[i]).width)) / 2, 76, 480)
        texture.update()
        cemeteryWhisperTextures.push(texture)
      }
      for (const spot of cemeteryWhisperSpots) {
        const material = geometry.paint(`cemetery whisper ${spot.x} ${spot.z}`, '#ffffff')
        material.disableLighting = true
        material.diffuseTexture = cemeteryWhisperTextures[0]
        material.useAlphaFromDiffuseTexture = true
        material.backFaceCulling = false
        material.alpha = 0
        const plane = CreatePlane(`cemetery whisper ${spot.x} ${spot.z}`, { width: 3.4, height: 0.85 }, scene)
        plane.position.set(spot.x, spot.y, spot.z)
        plane.rotation.y = spot.yaw
        plane.material = material
        plane.isPickable = false
        plane.setEnabled(false)
        extra.push(plane)
        cemeteryWhisperPlanes.push(plane)
        cemeteryWhisperMats.push(material)
        cemeteryWhisperLine.push(-1)
        cemeteryWhisperAlpha.push(0)
      }
    }
    // Graves: rows of broken mounds; some stones still stand (most lean), the
    // rest lie toppled over a sunken slab. The three ritual graves carry a
    // flickering incense flame.
    let grave = 0
    for (const spot of cemeteryGraves) {
      const lean = ((grave % 3) - 1) * 0.16
      block('#4b3a2c', spot.x, 0.09, spot.z, 2.2, 0.18, 3.2)
      if (grave % 4 === 3) {
        const slab = block('#8a9096', spot.x, 0.24, spot.z - 0.4, 1.7, 0.16, 2.6)
        slab.rotation.x = -0.13
        block('#6b6f73', spot.x + 0.56, 0.34, spot.z - 1.5, 0.62, 0.3, 0.5)
      } else {
        const headstone = block('#9aa0a4', spot.x, 0.55, spot.z - 1.55, 0.9, 1.1, 0.22)
        headstone.rotation.x = -0.1 + lean
        block('#7f8488', spot.x, 0.16, spot.z + 1.42, 0.7, 0.28, 0.5)
      }
      if (spot.ritual) {
        block('#8d9aa8', spot.x + 0.7, 0.28, spot.z - 1.5, 0.32, 0.14, 0.32)
        const glowMat = geometry.paint(`cemetery incense ${spot.x} ${spot.z}`, '#ff9a3c', 1.3)
        cemeteryGlowMats.push(glowMat)
        const glow = block('#ff9a3c', spot.x + 0.7, 0.48, spot.z - 1.5, 0.15, 0.32, 0.15)
        glow.material = glowMat
      }
      grave++
    }
    // The old stone in the middle of the plot, with the incense bowl at its
    // foot: the visitor takes a stick here, lights it and carries it to a
    // marked grave.
    {
      const steleX = (cemeteryStele.x0 + cemeteryStele.x1) / 2
      const steleZ = (cemeteryStele.z0 + cemeteryStele.z1) / 2
      block('#5d5f57', steleX, 0.18, steleZ, 1.9, 0.36, 1.3)
      block('#8f9388', steleX, 0.95, steleZ + 0.1, 1.15, 1.5, 0.34)
      block('#a9aca0', steleX, 1.78, steleZ + 0.1, 1.35, 0.24, 0.5)
      block('#6c6f65', steleX, 1.94, steleZ + 0.1, 0.7, 0.16, 0.36)
      for (let line = 0; line < 4; line++) {
        block('#5e6158', steleX, 1.44 - line * 0.24, steleZ - 0.09, 0.72, 0.06, 0.02)
      }
      // The bowl of ash in front of the stone, with a few cold sticks in it.
      block('#6f6455', steleX, 0.5, steleZ - 0.78, 0.86, 0.44, 0.6)
      block('#3f3a33', steleX, 0.73, steleZ - 0.78, 0.66, 0.06, 0.44)
      for (const side of [-0.18, 0.06, 0.22]) {
        block('#d8c9a6', steleX + side, 0.9, steleZ - 0.78, 0.04, 0.34, 0.04)
      }
    }
    // Smoke puffs for the planted incense sticks: three at each ritual grave,
    // hidden until a stick is planted and then drifting up into the mist.
    {
      const smokeMat = geometry.paint('cemetery smoke', '#e8f2f4', 0.9)
      smokeMat.alpha = 0.3
      smokeMat.disableLighting = true
      let ritual = 0
      for (const spot of cemeteryGraves) {
        if (!spot.ritual) continue
        for (let puff = 0; puff < 3; puff++) {
          const mesh = geometry.ball(`cemetery smoke ${ritual} ${puff}`, spot.x + 0.7, 0.8, spot.z - 1.5, 0.36, 0.4, 0.36, smokeMat, 8)
          mesh.isPickable = false
          mesh.setEnabled(false)
          cemeterySmoke.push(mesh)
          cemeterySmokeBase.push([spot.x + 0.7, 0.7, spot.z - 1.5])
        }
        ritual++
      }
    }
    // Dead cypresses: bare trunks under dark stacked tiers.
    for (const tree of cemeteryTrees) {
      block('#4a3a2c', tree.x, 0.8, tree.z, 0.3, 1.6, 0.3)
      block('#24382a', tree.x, 1.95, tree.z, 1.6, 1.2, 1.6)
      block('#1f3024', tree.x, 2.85, tree.z, 1.1, 1.0, 1.1)
      block('#24382a', tree.x, 3.6, tree.z, 0.55, 0.9, 0.55)
    }
    // The wandering wisp the soul shows itself as: pale head and trailing
    // skirt, two dark eyes and a small open mouth. Offsets are relative to
    // the head centre; animateCemetery walks the whole figure with the soul.
    const wispMat = geometry.paint('cemetery wisp', '#cfe8ef', 0.75)
    wispMat.alpha = 0.78
    wispMat.disableLighting = true
    const wispDark = geometry.paint('cemetery wisp features', '#10151c', 0)
    const wispHead = geometry.ball('cemetery wisp head', -140, 1.75, -38, 0.9, 1.0, 0.9, wispMat, 16)
    cemeteryWispMeshes.push(wispHead); cemeteryWispOffsets.push([0, 0, 0])
    const wispTail = CreateCylinder('cemetery wisp tail', { height: 1.25, diameterTop: 0.78, diameterBottom: 0.1, tessellation: 10 }, scene)
    wispTail.position.set(-140, 0.95, -38)
    wispTail.material = wispMat
    cemeteryWispMeshes.push(wispTail); cemeteryWispOffsets.push([0, -0.8, 0])
    for (const eyeSide of [-1, 1]) {
      const eye = geometry.ball(`cemetery wisp eye ${eyeSide}`, -140 + eyeSide * 0.19, 1.84, -37.56, 0.14, 0.18, 0.08, wispDark, 8)
      cemeteryWispMeshes.push(eye); cemeteryWispOffsets.push([eyeSide * 0.19, 0.09, 0.44])
    }
    const wispMouth = geometry.ball('cemetery wisp mouth', -140, 1.52, -37.55, 0.17, 0.24, 0.06, wispDark, 8)
    cemeteryWispMeshes.push(wispMouth); cemeteryWispOffsets.push([0, -0.23, 0.45])
    // A cold light that follows the visitor; the fog cuts it short so only a
    // few metres of the plot are readable at a time.
    cemeteryLight = new PointLight('cemetery cold light', new Vector3(cemeteryGateX, 3, -30), scene)
    cemeteryLight.diffuse = Color3.FromHexString('#9fd4e8')
    cemeteryLight.intensity = 0
    cemeteryLight.range = 11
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
  const lamp = (x: number, z: number, y = 3.4) => block(lit, x, y, z, 0.34, 0.16, 0.34, windows)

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

  // Chị bán chè pushes her cart along the street; Bin loops around the north park.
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
  pathWalker(-68, 41, -64, 37, '#8fd0c0', '#3c4148', 0.8, 1.7)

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
        const mesh = block(hex, 0, 0, 0, w, h, d, hex === '#d3f65a' ? raceTrim : undefined, 'plain')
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
      part('#303b49', 0, 0, 3, 0.18, step)
      part('#526070', 0, 0.095, 2.6, 0.012, step)
      for (const side of [-1.34, 1.34]) part('#fff4da', side, 0.1, 0.12, 0.012, step)
      const dash = Math.min(step, 1.45 - s % 4)
      if (dash > 0) part('#ffd478', 0, 0.11, 0.095, 0.012, dash, (dash - step) / 2)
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
          for (const side of [-1.36, 1.36]) part(hex, side, 0.1, 0.18, 0.07, kerbStep * 0.96, along)
        }
      }
      slabs++
      // Deep edge girders under the deck make the ribbon self-supporting:
      // the sky track floats with no ground pillars at all, so nothing
      // stands in the streets, squares or gates below.
      if (a.y > 2.5) {
        for (const side of [-1.32, 1.32]) part('#4b5f6d', side, -0.5, 0.3, 0.65, step)
        railParts += 2
      }
      // Low lime guard rails on the elevated ribbon: tall enough to read as
      // an edge, low enough that the road, racers and city beyond stay in view.
      if (elevated) {
        for (const side of [-1.5, 1.5]) {
          part('#253949', side, 0.23, 0.10, 0.28, step)
          // Shorter markers on the high spiral keep the horizon open.
          if (s % 4 < 2) part('#d3f65a', side, 0.36, 0.115, 0.05, step * (a.y > 18 ? 0.48 : 0.8))
        }
        railParts += 2
      }
      s += step
    }
    // No ground pillars anywhere: the girder ribbon floats over streets,
    // squares, the lake and the sea, leaving every walkway below clear.
    // The final approach is marked with short paired strips, not a second finish.
    for (const distance of [17, 15, 13]) {
      const s = length - distance
      const at = pointAt(s)
      const quat = deckQuat(at.yaw, pitchAt(s))
      for (const side of [-1.12, 1.12]) {
        const off = new Vector3(side, 0.125, 0).applyRotationQuaternion(quat)
        block('#ff6f8f', at.x + off.x, at.y + off.y, at.z + off.z, 0.18, 0.03, 1, undefined, 'plain').rotationQuaternion = quat
      }
    }
    const lineMarker = (s: number, name: string, accent: string) => {
      const at = pointAt(s)
      const perp = { x: Math.cos(at.yaw), z: -Math.sin(at.yaw) }
      const surface = deckQuat(at.yaw, pitchAt(s))
      for (let i = 0; i < 8; i++) {
        for (let row = 0; row < 2; row++) {
          const off = new Vector3((i - 3.5) * 0.375, 0.14, (row - 0.5) * 0.375).applyRotationQuaternion(surface)
          const color = (i + row) % 2 ? '#f4efe3' : '#13252a'
          block(color, at.x + off.x, at.y + off.y, at.z + off.z, 0.375, 0.04, 0.375, undefined, 'plain').rotationQuaternion = surface
        }
      }
      const glow = paint(`gp ${name} glow`, accent, 0.75)
      const dark = paint(`gp ${name} base`, '#26343a')
      const lit: Mesh[] = []
      for (const side of [-2.1, 2.1]) {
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
    // Start grid: one painted slot per racer at the staggered grid positions
    // (-6 player, -2 / -4 residents). Thin cream rails on the deck, so they
    // merge into the same static batch as the road.
    const gridLane = [-6, -2, -4]
    for (let i = 0; i < gridLane.length; i++) {
      const at = pointAt(gridLane[i])
      const quat = deckQuat(at.yaw, pitchAt(gridLane[i]), rollAt(gridLane[i]))
      const lat = i === 0 ? 0 : i === 1 ? -0.85 : 0.85
      const grid = (l: number, lift: number, w: number, h: number, d: number, along = 0) => {
        const off = new Vector3(l, lift, along).applyRotationQuaternion(quat)
        block('#f4efe3', at.x + off.x, at.y + off.y, at.z + off.z, w, h, d).rotationQuaternion = quat
      }
      for (const side of [-0.48, 0.48]) grid(lat + side, 0.106, 0.07, 0.012, 1.35)
      for (const front of [-0.675, 0.675]) grid(lat, 0.106, 1.03, 0.012, 0.07, front)
      // Painted grid numbers, facing the chase camera.
      const digits = [['010','110','010','010','111'], ['111','001','111','100','111'], ['111','001','111','001','111']]
      for (let row = 0; row < 5; row++) for (let col = 0; col < 3; col++) {
        if (digits[i][row][col] === '1') grid(lat + (1 - col) * 0.14, 0.112, 0.14, 0.012, 0.14, (2 - row) * 0.14)
      }
    }
    // Finish gantry over the arrival line: two posts on the deck edges, a
    // crossbeam well above the chase camera, and a voxel chequered board.
    // Everything is a block in `fillers` (no extra draw calls).
    {
      const at = pointAt(0)
      const quat = deckQuat(at.yaw, 0)
      const gantry = (hex: string, side: number, lift: number, w: number, h: number, d: number, along = 0) => {
        const off = new Vector3(side, lift, along).applyRotationQuaternion(quat)
        block(hex, at.x + off.x, at.y + off.y, at.z + off.z, w, h, d, hex === '#ff6f8f' ? raceTrim : undefined).rotationQuaternion = quat
      }
      for (const side of [-2.35, 2.35]) {
        gantry('#26343a', side, 2.45, 0.22, 4.9, 0.22)
        gantry('#ff6f8f', side, 0.36, 0.3, 0.12, 0.3)
        gantry('#ff6f8f', side, 2.45, 0.26, 0.18, 0.26)
      }
      gantry('#26343a', 0, 4.9, 4.92, 0.24, 0.26)
      gantry('#ff6f8f', 0, 5.08, 4.92, 0.06, 0.28)
      // Outward flags keep the view through the gate clear.
      for (const side of [-1, 1]) {
        gantry('#26343a', side * 2.35, 5.62, 0.08, 1.24, 0.08)
        for (let row = 0; row < 3; row++) for (let col = 0; col < 5; col++) {
          gantry((row + col) % 2 ? '#13252a' : '#fff4da', side * (2.52 + col * 0.26),
            6.08 - row * 0.26, 0.26, 0.26, 0.06)
        }
      }
      // Chequered board hanging from the beam, 4 x 2 cells, kept well above
      // the chase camera (which rides ~3.2 m over the deck) so driving under
      // it never fills the view.
      for (let row = 0; row < 2; row++) {
        for (let col = 0; col < 4; col++) {
          gantry((row + col) % 2 ? '#f4efe3' : '#13252a', (col - 1.5) * 0.36, 4.66 - row * 0.36, 0.36, 0.36, 0.1)
        }
      }
    }
    // Single-section race: no sector gantries are drawn.
    // Boulders on the line: hit one and the chair stops until steered around.
    for (const rock of rockObstacles()) {
      const p = pointAt(rock.s)
      const quat = deckQuat(p.yaw, pitchAt(rock.s), rollAt(rock.s))
      const stone = (color: string, x: number, y: number, w: number, h: number, d: number, pat: BlockPattern = 'stone') => {
        const off = new Vector3(rock.lat + x, y, 0).applyRotationQuaternion(quat)
        block(color, p.x + off.x, p.y + off.y, p.z + off.z, w, h, d, undefined, pat).rotationQuaternion = quat
      }
      stone('#462e32', 0, 0.25, 1.15, 0.32, 0.95)
      stone('#aa5038', 0, 0.57, 1.04, 0.54, 0.87)
      stone('#e18a54', 0.09, 0.92, 0.71, 0.28, 0.64)
      stone('#ffbc77', 0.16, 1.1, 0.38, 0.09, 0.4)
      for (let k = -2; k <= 2; k++) {
        stone(k % 2 ? '#fff8dd' : '#ff611e', k * 0.22, 0.5, 0.22, 0.22, 0.94, 'plain')
      }
      // Paint the obstructed side in advance, including on the inverted section.
      for (const distance of [12, 8, 4]) {
        const at = rock.s - distance
        const mark = pointAt(at)
        const tilt = deckQuat(mark.yaw, pitchAt(at), rollAt(at))
        const off = new Vector3(rock.lat, 0.135, 0).applyRotationQuaternion(tilt)
        block('#ff7435', mark.x + off.x, mark.y + off.y, mark.z + off.z, 0.78, 0.025, 0.28, undefined, 'plain').rotationQuaternion = tilt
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
      block('#c6ae80', x, sandTop + 0.008, z, 0.27, 0.02, span, undefined, 'plain').rotation.y = Math.sin(x) * 0.06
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
      if (!clearOfTrack(x, z, 3.4)) continue
      const rock = block(i % 3 ? '#8a8378' : '#6f6a61', x, sandTop + 0.22, z, 0.5 + scatterRnd(i, 3) * 0.7, 0.35 + scatterRnd(i, 4) * 0.4, 0.5 + scatterRnd(i, 5) * 0.6)
      rock.rotation.y = scatterRnd(i, 6) * Math.PI
    }
    for (let i = 0; i < 14; i++) {
      const x = SEABED_RECT.x0 + 3 + scatterRnd(i + 40, 1) * (bedW - 6)
      const z = SEABED_RECT.z0 + 3 + scatterRnd(i + 40, 2) * (bedD - 6)
      if (!clearOfTrack(x, z, 3)) continue
      const shell = block(i % 2 ? '#f4efe3' : '#f2c4ce', x, sandTop + 0.05, z, 0.24, 0.09, 0.2)
      shell.rotation.y = scatterRnd(i + 40, 3) * Math.PI
    }
    for (let i = 0; i < 6; i++) {
      const x = SEABED_RECT.x0 + 6 + scatterRnd(i + 80, 1) * (bedW - 12)
      const z = SEABED_RECT.z0 + 5 + scatterRnd(i + 80, 2) * (bedD - 10)
      if (!clearOfTrack(x, z, 3.2)) continue
      block('#ff8c42', x, sandTop + 0.06, z, 0.3, 0.1, 0.3)
      for (const a of [0.4, 2.5, 4.6]) {
        const arm = block('#ffa53c', x + Math.cos(a) * 0.34, sandTop + 0.05, z + Math.sin(a) * 0.34, 0.42, 0.08, 0.16)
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
      const cx = p.x + perp.x * side * (3.4 + jitter)
      const cz = p.z + perp.z * side * (3.4 + jitter)
      if (!clearOfTrack(cx, cz, 3.4)) continue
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
        const link = block('#565c64', 9.2 + i * 0.42, sandTop + 0.09, 56.6 - i * 0.16, 0.24, 0.12, 0.24)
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
        const drum = block(stoneDark, ruinX - 1 + i * 1.1, sandTop + 0.45, ruinZ + 4.6 - i * 0.5, 0.85, 0.85, 0.85)
        drum.rotation.y = i * 0.7
      }
      // Glowing lantern blocks on the platform corners.
      for (const [ox, oz] of [[-3.6, -2.6], [3.9, -2.2], [-3.6, 2.6], [2.2, 2.8]] as const) {
        block('#bdf3ff', ruinX + ox, sandTop + 0.95, ruinZ + oz, 0.42, 0.42, 0.42, windows)
      }
      // Paired fans frame the arch and broken platform.
      for (const [dx, dz] of [[-5, -4.6], [4, -4.6], [6, 1], [-2, 5.2]]) {
        const x = ruinX + dx, z = ruinZ + dz
        if (!clearOfTrack(x, z, 4)) continue
        for (const side of [-1, 1]) {
          const height = side === 1 ? 1.1 : 0.65
          block(side === 1 ? '#ff7f9c' : '#ff9a5c', x + side * 0.32, sandTop + height / 2, z, 0.5, height, 0.55)
          block('#ffd6b4', x + side * 0.32, sandTop + height, z, 0.62, 0.16, 0.65)
        }
      }
      // Kelp forest taller than the ribbon-side plants, off the track.
      for (const [kx, kz, kh] of [[ruinX - 5.5, ruinZ - 4, 3.6], [ruinX + 5, ruinZ + 4, 4.0], [ruinX - 4, ruinZ + 5.5, 3.2], [ruinX + 5.5, ruinZ - 3.5, 3.4], [ruinX - 6, ruinZ + 1, 2.8]] as const) {
        if (clearOfTrack(kx, kz, 3.6)) makePlant(kx, kz, kh, '#2f7d4f', kx * 3 + kz)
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
    // Route validator at load: log every error and mark it with a red
    // debug block so a bad spline edit is visible in-game, not just in
    // tests. The shipped loop reports zero errors.
    {
      const errors = validateTrackPath(grandPrixPath, trackTerrain)
      if (errors.length) {
        console.warn(`Grand Prix track validation: ${errors.length} error(s)`)
        for (const e of errors.slice(0, 40)) {
          console.warn(`  ${e.message}`)
          const marker = block('#ff2a2a', e.x, e.y + 0.5, e.z, 0.7, 0.7, 0.7)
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
  staticWheelchair(-48, 50, '#d97b5a', 0)
  staticWheelchair(-48, 52, '#5f8fc4', 0)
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
    block('#f0c8a0', x + 0.42, 1.12, z - 0.06, 0.16, 0.62, 0.16).rotation.z = -0.85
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
        const tick = block('#f4efe3', ellipseX(th, ringRX), 0.05, ellipseZ(th, ringRZ), segLen, 0.02, 0.18)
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
      const wall = block('#6d675e', wx, 0.3, wz, 2.1, 0.6, 0.5)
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
        const tier = block('#b8a888', ellipseX(thm, rx), h / 2, ellipseZ(thm, rz), segLen, h, 1.3)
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
        const mesh = block(color, x + dx / 2, roofY(i) + dy / 2 - drop, z + dz / 2,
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
      const head = block('#3c4148', lx + ux * 0.16, 8.1, lz + uz * 0.16, 1.7, 0.75, 0.24)
      head.rotation.y = aim
      for (let lamp = 0; lamp < 4; lamp++) {
        const off = -0.58 + lamp * 0.39
        const bulb = block(lit, lx + ux * 0.16 - uz * off, 8.1, lz + uz * 0.16 + ux * off, 0.28, 0.45, 0.1, windows)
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
  // Voxel digits for the back bib: 3 x 5 cells, readable from the chase view.
  const digits: Record<string, readonly string[]> = {
    '1': ['010', '110', '010', '010', '111'],
    '2': ['111', '001', '111', '100', '111'],
    '3': ['111', '001', '111', '001', '111'],
  }
  // Rolling wheels per racer, spun in stepDrive from the distance driven so the
  // chair reads as a wheelchair in motion from the chase camera.
  const racerWheels: TransformNode[][] = []
  const rigs: { torso: TransformNode; shoulders: TransformNode[]; elbows: TransformNode[] }[] = []
  function makeRacer(jersey: string, number: string) {
    const root = new TransformNode(`wheelchair racer ${number}`, scene)
    const part = (hex: string, x: number, y: number, z: number, w: number, h: number, d: number, glow = 0) => {
      const mesh = geometry.box('racer part', x, y, z, w, h, d, racerMat(hex, glow))
      mesh.parent = root
      return mesh
    }
    const shadow = CreateGround('racer shadow', { width: 1.3, height: 1.62 }, scene)
    shadow.position.y = 0.026
    shadow.material = racerShadowMat
    shadow.isPickable = false
    shadow.parent = root
    // Big driving wheels: an octagon tyre with a spinning white hub and a
    // jersey-coloured cap, so the rotation is visible from behind.
    const wheels: TransformNode[] = []
    for (const side of [-1, 1]) {
      const spin = new TransformNode(`racer ${number} wheel`, scene)
      spin.parent = root
      spin.position.set(side * 0.36, 0.33, -0.02)
      const tyre = CreateCylinder(`racer ${number} tyre`, { diameter: 0.68, height: 0.11, tessellation: 8 }, scene)
      tyre.parent = spin
      tyre.rotation.z = Math.PI / 2
      tyre.material = racerMat('#2c3036')
      tyre.isPickable = false
      const hub = geometry.box(`racer ${number} hub`, side * 0.03, 0, 0, 0.05, 0.46, 0.16, racerMat('#f4efe3', 0.1))
      hub.parent = spin
      const cap = geometry.box(`racer ${number} hub cap`, side * 0.085, 0, 0, 0.04, 0.17, 0.17, racerMat(jersey, 0.18))
      cap.parent = spin
      const rim = CreateTorus('push rim', { diameter: 0.58, thickness: 0.035, tessellation: 16 }, scene)
      rim.parent = spin
      rim.rotation.z = Math.PI / 2
      rim.position.x = side * 0.075
      rim.material = racerMat(jersey, 0.24)
      wheels.push(spin)
    }
    racerWheels.push(wheels)
    // Chair frame and dark seat.
    part('#6d6a63', 0, 0.32, 0.26, 0.42, 0.06, 0.5)
    part('#6d6a63', 0, 0.46, -0.1, 0.44, 0.08, 0.44)
    part('#2b313b', 0, 0.54, -0.02, 0.44, 0.10, 0.42)
    part('#2b313b', 0, 0.78, -0.24, 0.44, 0.46, 0.10)
    const torso = new TransformNode('racer torso', scene)
    torso.parent = root
    torso.position.set(0, 0.58, 0.03)
    const shoulders: TransformNode[] = []
    const elbows: TransformNode[] = []
    rigs.push({ torso, shoulders, elbows })
    part(jersey, 0, 0.2, 0.04, 0.43, 0.4, 0.26, 0.18).parent = torso
    part('#f0c8a0', 0, 0.48, 0.07, 0.28, 0.28, 0.26).parent = torso
    part(jersey, 0, 0.61, 0.07, 0.32, 0.16, 0.31, 0.18).parent = torso
    part('#fff6dd', 0, 0.55, 0.07, 0.33, 0.035, 0.33).parent = torso
    part(jersey, 0, 0.57, 0.26, 0.25, 0.04, 0.09).parent = torso
    for (const side of [-1, 1]) {
      part(jersey, side * 0.31, 0.32, 0, 0.24, 0.14, 0.16, 0.18).parent = torso
      const shoulder = new TransformNode('shoulder', scene)
      shoulder.parent = torso
      shoulder.position.set(side * 0.435, 0.32, 0)
      shoulders.push(shoulder)
      part(jersey, 0, -0.115, 0, 0.105, 0.23, 0.115, 0.18).parent = shoulder
      const elbow = new TransformNode('elbow', scene)
      elbow.parent = shoulder
      elbow.position.y = -0.23
      elbows.push(elbow)
      part('#f0c8a0', 0, -0.115, 0, 0.085, 0.23, 0.09).parent = elbow
      part('#253447', 0, -0.22, 0, 0.1, 0.09, 0.1).parent = elbow
      part('#f7f5ee', side * 0.15, 0.14, 0.44, 0.14, 0.12, 0.22)
    }
    // Back bib: white 0.34 x 0.30 with the racer's coloured number.
    part('#fbfaf4', 0, 0.8, -0.3, 0.34, 0.30, 0.035)
    const ink = number === '1' ? '#4c7a12' : number === '2' ? '#b5482c' : '#2f66a8'
    const glyph = digits[number]
    for (let row = 0; row < 5; row++) {
      for (let col = 0; col < 3; col++) {
        // Seen from behind (the chase camera), the racer's +x reads as screen-left, so the columns mirror to keep digits upright.
        if (glyph[row][col] === '1') part(ink, (1 - col) * 0.055, 0.8 + (2 - row) * 0.055, -0.322, 0.05, 0.05, 0.02)
      }
    }
    // Front casters stay small blocks: they are below the chase view anyway.
    part('#2c3036', -0.16, 0.12, 0.34, 0.08, 0.22, 0.22)
    part('#2c3036', 0.16, 0.12, 0.34, 0.08, 0.22, 0.22)
    if (number === '1') {
      for (const side of [-1, 1]) {
        const mark = part(jersey, side * 0.49, 0.036, -0.16, 0.06, 0.025, 0.53)
        mark.name = 'racer player ring'
        mark.material = racerRingMat
      }
    }
    // Slightly larger than the original block build so the chair reads from
    // the chase camera; purely visual — drive, rock and edge rules use the
    // logical track coordinates, not the mesh.
    root.scaling.setAll(1.12)
    extra.push(...root.getChildMeshes() as Mesh[])
    return root
  }
  const racers = [makeRacer('#cbe86b', '1'), makeRacer('#ff745b', '2'), makeRacer('#499ff5', '3')]
  // GP3a core driving: every racer advances along the Grand Prix path by arc
  // distance; the player additionally steers laterally. NPCs hold fixed lanes.
  // One lap, start to finish back at the stadium line: a single section.
  const laps = 1
  const gpLength = trackLength()
  const raceDistance = laps * gpLength
  const drive = racers.map(() => ({ total: 0, lat: 0, speed: 0, stuck: false, visYaw: 0, yawTrack: 0 }))
  const npcSpeeds = [0, 8.3, 8.7]
  const gpRocks = rockObstacles()
  const playerPose = { x: 0, y: 0, z: 0, yaw: 0, dist: 0, roll: 0 }
  let steerInput = 0
  let boostHeld = false
  let boostUntil = 0
  let racing = false
  // Every race deadline shares one clock (grandPrix.ts): pausing records
  // pausedAt, resuming shifts each deadline by the paused span.
  const clock = createRaceClock()
  let raceStartAt = 0
  let lastFrameAt = 0
  let countdownUntil = 0
  // performance.now() when the pause sheet froze the race; 0 while running.
  let pausedAt = 0
  let startLights = 0
  const setStartLights = (state: number) => {
    if (startLights === state) return
    startLights = state
    const material = state === 2 ? startGo : startWait
    for (const mesh of startLightsMesh) mesh.material = material
  }
  let crossedOrder: number[] = []
  let coinListener: ((n: number) => void) | undefined
  const collectedCoins = gpStats.coins.map(() => false)
  let coinsCollected = 0
  let playerLap = 0
  let lapStartAt = 0
  const lapTimes: number[] = []
  const hudState = { lap: 1, place: 1, sector: 0, progress: [0, 0, 0], edge: false, guide: '', rock: false, underwater: false, countdown: 0, boost: false, speed: 0 }
  function setCoinListener(fn: ((n: number) => void) | undefined) {
    coinListener = fn
  }
  function raceHud() {
    return hudState
  }
  function resetCoins() {
    collectedCoins.fill(false)
    coinsCollected = 0
    coinMeshes.forEach((m) => m.setEnabled(true))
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
  // Foam curtain right in front of the lens on the dive: it rides with the
  // camera, so it covers the cut to the underwater view however fast the
  // chair is going, then rises out of frame and shrinks away.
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
      // Camera space: -z is forward in this right-handed scene.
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

  // Race particles: one thin-instance pool for boost trails, corner/impact dust
  // and the finish confetti (raceFx.hot.ts steps it with zero allocations). The
  // pool sits outside `fillers` so hiding or moving it never touches the static
  // batch. Disabled until a particle is alive.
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
    raceFxAlive = stepRaceFx(dt, now, hudState.boost, hudState.edge, hudState.rock, hudState.speed, hudState.underwater)
    if (raceFxAlive === 0) {
      if (raceFxPool.isEnabled()) raceFxPool.setEnabled(false)
      return
    }
    // The buffers were handed to the GPU once at build; copy the new frame in.
    raceFxPool.thinInstanceBufferUpdated('matrix')
    raceFxPool.thinInstanceBufferUpdated('color')
    if (!raceFxPool.isEnabled()) raceFxPool.setEnabled(true)
  }
  // After the finish line the race loop stops, but the confetti should still
  // fall behind the result sheet: the lobby calls this each frame while
  // anything is alive (no boost/edge/rock is emitted once the race ended).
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

  function poseDrive(index: number) {
    const sample = pointAt(drive[index].total, grandPrixPath, poseSample)
    const lat = drive[index].lat
    const roll = rollAt(drive[index].total)
    const across = lat * Math.cos(roll) - 0.09 * Math.sin(roll)
    const x = sample.x + Math.cos(sample.yaw) * across
    const z = sample.z - Math.sin(sample.yaw) * across
    racers[index].position.set(x, sample.y + lat * Math.sin(roll) + 0.09 * Math.cos(roll), z)
    // The player's chair yaws into the steer (nose follows the turn) on top
    // of the track heading; yaw with the deck pitch so it noses up climbs
    // and dives down drops. The chase camera follows the same heading.
    const yaw = drive[index].yawTrack + (index === 0 ? drive[index].visYaw : 0)
    Quaternion.RotationAxisToRef(Vector3.Up(), yaw, poseYawQuat)
    const pitch = pitchAt(drive[index].total)
    Quaternion.RotationAxisToRef(Vector3.Right(), -pitch, posePitchQuat)
    const rotation = racers[index].rotationQuaternion ?? (racers[index].rotationQuaternion = Quaternion.Identity())
    poseYawQuat.multiplyToRef(posePitchQuat, rotation)
    if (roll) {
      Quaternion.RotationAxisToRef(alongDeck, roll, poseRollQuat)
      rotation.multiplyInPlace(poseRollQuat)
    }
    const rig = rigs[index]
    samplePush(drive[index].total, drive[index].speed, index === 0 && (boostHeld || performance.now() < boostUntil), reducedMotion)
    rig.torso.rotation.x = pushPose.lean
    for (let arm = 0; arm < 2; arm++) {
      rig.shoulders[arm].rotation.x = pushPose.shoulder - pushPose.lean
      rig.elbows[arm].rotation.x = pushPose.elbow
    }
    if (index === 0) {
      const wasUnder = playerPose.y < SEA_Y
      playerPose.x = x
      playerPose.y = racers[0].position.y
      playerPose.roll = roll
      playerPose.z = z
      playerPose.yaw = yaw
      playerPose.dist = drive[index].total
      raceFxOrigin.x = x
      raceFxOrigin.y = racers[0].position.y
      raceFxOrigin.z = z
      raceFxOrigin.yaw = yaw
      raceFxOrigin.roll = roll
      raceFxOrigin.pitch = pitch
      // Splash burst the moment the chair breaks the surface either way.
      if (racing && drive[0].total > 0 && wasUnder !== (playerPose.y < SEA_Y)) triggerSplash(x, z)
    }
  }

  // Compatibility tap: a short boost burst (the old "Đạp!" button behaviour).
  function boostRace() {
    boostUntil = performance.now() + 600
  }
  function setSteer(value: number) {
    // The lateral axis is flipped at this boundary: positive lat runs
    // along the track perp (cos yaw, -sin yaw), which is screen-LEFT from
    // the chase camera, and visYaw/driftLat both key off this sign. The
    // keyboard/pad convention is D/right = +1, so negate here or the
    // chair steers the wrong way (left key turned right and vice versa).
    steerInput = -Math.max(-1, Math.min(1, value))
  }
  function setBoost(down: boolean) {
    boostHeld = down
  }
  function racerPose() {
    return playerPose
  }

  function stepDrive(dt: number) {
    const now = performance.now()
    let playerRockHit = false
    for (let index = 0; index < racers.length; index++) {
      const d = drive[index]
      const slope = slopeFactor(
        pointAt(d.total + 3, grandPrixPath, driveSampleA).y - pointAt(d.total, grandPrixPath, driveSampleB).y)
      let target: number
      let rockHit = false
      if (index === 0) {
        const boost = boostHeld || now < boostUntil
        // Touching the edge line sticks the chair there until the player
        // steers back well inside; clipping a boulder stops it the same
        // way until the player steers around it. Neither ends the race.
        d.stuck = nextEdgeStuck(d.lat, steerInput, d.stuck)
        d.visYaw += (steerInput * 0.38 - d.visYaw) * Math.min(1, dt * 10)
        const wrappedNow = ((d.total % gpLength) + gpLength) % gpLength
        rockHit = rockBlocks(wrappedNow, d.lat, gpRocks, gpLength)
        playerRockHit = rockHit
        target = d.stuck || rockHit ? 0 : 9 * slope * (boost ? 1.35 : 1)
      } else {
        // Bots drive themselves with a wandering pace and lane: smooth
        // layered sines (phased from their grid slots) so no two laps and
        // no two bots repeat exactly, without any sudden jumps.
        const elapsed = now - raceStartAt
        const phase = index === 1 ? Math.PI + 1.1 : 1.1
        const wander = 1 + 0.13 * Math.sin(elapsed / 1900 + phase * 1.3) + 0.06 * Math.sin(elapsed / 470 + phase * 2.7)
        target = npcSpeeds[index] * slope * Math.max(0.78, wander)
        d.lat = 0.95 * Math.sin(elapsed / 2600 + phase)
        // Bots steer around boulders ahead instead of driving through them.
        const wrappedB = ((d.total % gpLength) + gpLength) % gpLength
        for (const rock of gpRocks) {
          const ds = (((wrappedB - rock.s) % gpLength) + gpLength * 1.5) % gpLength - gpLength / 2
          if (ds > 0 && ds < 7 && Math.abs(d.lat - rock.lat) < 1.15) {
            const away = Math.max(-1.2, Math.min(1.2, rock.lat + (d.lat >= rock.lat ? 1.18 : -1.18)))
            d.lat += (away - d.lat) * Math.min(1, dt * 3)
          }
        }
      }
      d.speed += (target - d.speed) * Math.min(1, dt * 3)
      if (index === 0 && (d.stuck || rockHit)) d.speed = 0
      const beforeYaw = pointAt(d.total, grandPrixPath, driveSampleA).yaw
      d.total += d.speed * dt
      const afterYaw = pointAt(d.total, grandPrixPath, driveSampleA).yaw
      d.yawTrack = approachYaw(d.yawTrack, afterYaw, dt, 5)
      if (index === 0) {
        // The chair only holds a straight line on its own: every bend pushes it
        // toward the outside, so the player must steer back into the lane.
        // At the street edge the chair stops dead (see nextEdgeStuck above)
        // instead of ending the race or creeping along the line: steer the
        // other way to pull back to the middle and keep racing.
        // Wedged against a boulder: shuffle sideways under steer alone
        // until clear of it, then the normal drift takes over again.
        const nextLat = rockHit
          ? d.lat + steerInput * 1.8 * dt
          : driftLat(d.lat, turnDelta(beforeYaw, afterYaw), steerInput, dt, d.speed)
        d.lat = Math.max(-streetHalfWidth, Math.min(streetHalfWidth, nextLat))
      }
      poseDrive(index)
      if (d.total >= raceDistance && !crossedOrder.includes(index)) crossedOrder.push(index)
      if (index === 0) {
        const lapNow = Math.floor(Math.max(0, d.total) / gpLength)
        if (lapNow > playerLap) {
          lapTimes.push((now - lapStartAt) / 1000)
          lapStartAt = now
          playerLap = lapNow
          resetCoins()
        }
        const wrapped = ((d.total % gpLength) + gpLength) % gpLength
        for (let c = 0; c < gpStats.coins.length; c++) {
          if (collectedCoins[c]) continue
          const dist = Math.abs(wrapped - gpStats.coins[c])
          if (Math.min(dist, gpLength - dist) < 1.5 && Math.abs(d.lat) < 0.8) {
            collectedCoins[c] = true
            coinsCollected++
            const coin = coinMeshes[c]
            coin.setEnabled(false)
            if (!raceFxSuppressed) emitPickup(coin.position.x, coin.position.y, coin.position.z)
            coinListener?.(1)
          }
        }
      }
    }
    hudState.lap = Math.min(laps, Math.floor(Math.max(0, drive[0].total) / gpLength) + 1)
    hudState.place = 1
    for (let i = 1; i < drive.length; i++) if (drive[i].total > drive[0].total) hudState.place++
    hudState.sector = sectorAt(drive[0].total)
    drive.forEach((d, i) => { hudState.progress[i] = Math.max(0, Math.min(1, d.total / raceDistance)) })
    hudState.edge = Math.abs(drive[0].lat) > streetHalfWidth - 0.45
    hudState.guide = rockGuide(drive[0].total, gpRocks)
    hudState.rock = playerRockHit
    hudState.underwater = pointAt(drive[0].total, grandPrixPath, driveSampleB).y < SEA_Y
    // Both read-only signals come from the same state the drive step just used.
    hudState.boost = (boostHeld || now < boostUntil) && drive[0].speed > 4.5
    hudState.speed = drive[0].speed
    // Rolling wheels: the distance driven turns the rims, so the chair reads as
    // moving even from far behind. Purely visual; no rule reads the angle.
    for (let i = 0; i < racerWheels.length; i++) {
      const wheels = racerWheels[i]
      const angle = drive[i].total / 0.34
      for (let w = 0; w < wheels.length; w++) wheels[w].rotation.x = angle
    }
  }

  function resetGrid() {
    const stagger = [-6, -2, -4]
    drive.forEach((d, i) => {
      d.total = stagger[i]
      d.lat = i === 0 ? 0 : (i === 1 ? -0.85 : 0.85)
      d.speed = 0
      d.stuck = false
      d.visYaw = 0
      d.yawTrack = pointAt(d.total).yaw
    })
    hudState.lap = 1
    hudState.place = 1
    hudState.sector = 0
    hudState.progress.fill(0)
    hudState.guide = ''
    hudState.edge = false
    hudState.rock = false
    hudState.underwater = false
    hudState.boost = false
    hudState.speed = 0
    setStartLights(0)
    clearRaceFx()
    raceFxPool.setEnabled(false)
    crossedOrder = []
    lapTimes.length = 0
    playerLap = 0
    lapStartAt = performance.now()
    resetCoins()
    steerInput = 0
    boostHeld = false
    boostUntil = 0
    for (let i = 0; i < racers.length; i++) poseDrive(i)
  }
  resetGrid()

  function finishRace(now: number) {
    racing = false
    pausedAt = 0
    countdownUntil = 0
    hudState.countdown = 0
    hudState.boost = false
    hudState.edge = false
    hudState.rock = false
    hudState.speed = 0
    // Confetti bursts just past the arrival line at eye height so it drifts
    // down through the chase view ahead of the chair.
    const seam = pointAt(gpLength + 2.2)
    if (!raceFxSuppressed) emitFinishConfetti(seam.x, seam.y + 1.5, seam.z, seam.yaw)
    setStartLights(0)
    const rest = [0, 1, 2].filter((i) => !crossedOrder.includes(i)).sort((a, b) => drive[b].total - drive[a].total)
    const order = [...crossedOrder, ...rest]
    // A completed lap is pushed when the seam is crossed; the finish crossing
    // itself must not be counted as a second, near-zero lap (which used to win
    // the minimum and show "best lap 0:00.0" on every result).
    if (lapTimes.length > playerLap) lapTimes.length = playerLap
    const finishLap = (now - lapStartAt) / 1000
    const bestLap = Math.round((lapTimes.length ? Math.min(...lapTimes) : finishLap) * 10) / 10
    const result: RaceResult = { seconds: Math.round(((now - raceStartAt) / 1000) * 10) / 10, place: order.indexOf(0) + 1, total: 3, bestLap, coins: coinsCollected }
    const done = settle
    settle = undefined
    // Keep the race locked while the camera holds the official finish pose.
    const complete = () => {
      racePromise = undefined
      done?.(result)
    }
    if (reducedMotion) complete()
    else setTimeout(complete, 600)
  }

  // Bail out of the race from the HUD quit button / Esc: stop the drive
  // loop and settle the pending promise as aborted (coins already picked
  // up stay earned; no placement prize and no best time are recorded).
  function quitRace() {
    if (!racing) return
    racing = false
    pausedAt = 0
    countdownUntil = 0
    hudState.countdown = 0
    hudState.boost = false
    setStartLights(0)
    clearRaceFx()
    if (raceFxPool.isEnabled()) raceFxPool.setEnabled(false)
    steerInput = 0
    boostHeld = false
    boostUntil = 0
    const rest = [0, 1, 2].filter((i) => !crossedOrder.includes(i)).sort((a, b) => drive[b].total - drive[a].total)
    const order = [...crossedOrder, ...rest]
    const result: RaceResult = {
      seconds: Math.round(((performance.now() - raceStartAt) / 1000) * 10) / 10,
      place: order.indexOf(0) + 1,
      total: 3,
      coins: coinsCollected,
      aborted: true,
    }
    const done = settle
    settle = undefined
    racePromise = undefined
    done?.(result)
  }

  // Quality governor levels (perf.ts): 0 high, 1 medium, 2 low, 3 minimal.
  // Underwater animation density follows the same ladder; the fog blend
  // itself always runs (it is the cheapest and most important effect).
  function setUnderwaterQuality(level: number) {
    uwQuality = Math.max(0, Math.min(3, Math.floor(level)))
  }

  // Underwater atmosphere + sea-life animation. Runs only while the
  // camera is near or below the surface; the fog/clear-colour blend
  // eases over ~0.3 s through the waterline and restores the captured
  // above-water values on the way out.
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
    // The underwater world shows for as long as the chair is under, wherever
    // the camera is; the foam burst marks the plunge only.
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
    // Splash droplets live for half a second around a surface crossing;
    // update them whenever any are alive, even just after the camera pops out.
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
    // Fish schools: circle their centres, scatter from the chair.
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
    // Bubble trail behind the chair while it is submerged.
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

  // Stepped by the lobby once per frame BEFORE it places the race camera,
  // so the camera and the chair are drawn from the same pose. Stepping from
  // onBeforeRender instead ran after the camera was placed, leaving the
  // camera one frame behind the chair — invisible from far away, but from
  // the close cockpit view the chair juddered against the frame.
  function stepRaceFrame() {
    if (!racing) {
      stepRaceFxIdle()
      return
    }
    if (pausedAt) return
    const now = performance.now()
    if (countdownUntil > 0) {
      if (now < countdownUntil) {
        hudState.countdown = countdownSeconds(countdownUntil - now)
        lastFrameAt = now
        return
      }
      // Green light: the clock and the bots start together.
      countdownUntil = 0
      hudState.countdown = 0
      raceStartAt = now
      lapStartAt = now
      lastFrameAt = now
    }
    // Start beacons switch from amber to green exactly when the lights go out.
    setStartLights(2)
    const dt = Math.min(0.05, Math.max(0.001, (now - lastFrameAt) / 1000))
    lastFrameAt = now
    stepDrive(dt)
    stepRaceParticles(dt, now)
    if (drive[0].total < raceDistance) return
    finishRace(now)
    stepRaceParticles(0, now)
  }

  // Freeze the race clock (countdown, lap clock, bot wander, boost window)
  // while the pause sheet is open; resuming shifts every deadline forward by
  // the paused span, so pausing never costs or earns race time.
  function setRacePaused(paused: boolean) {
    if (!racing) return
    if (paused) {
      if (!pausedAt) pausedAt = performance.now()
      return
    }
    if (!pausedAt) return
    const now = performance.now()
    // The pause arithmetic lives in grandPrix.ts (shiftRaceClock) so it is
    // tested without a browser; the race applies the shifted deadlines back.
    clock.pausedAt = pausedAt
    clock.lastFrameAt = lastFrameAt
    clock.raceStartAt = raceStartAt
    clock.lapStartAt = lapStartAt
    clock.countdownUntil = countdownUntil
    clock.boostUntil = boostUntil
    shiftRaceClock(clock, pausedAt, now)
    pausedAt = 0
    lastFrameAt = clock.lastFrameAt
    raceStartAt = clock.raceStartAt
    lapStartAt = clock.lapStartAt
    countdownUntil = clock.countdownUntil
    boostUntil = clock.boostUntil
  }

  function startRace(): Promise<RaceResult> {
    if (racePromise) return racePromise
    // The player starts behind the residents and catches up by steering/boosting.
    resetGrid()
    pausedAt = 0
    raceStartAt = performance.now()
    lastFrameAt = raceStartAt
    countdownUntil = raceStartAt + 3000
    hudState.countdown = countdownSeconds(3000)
    setStartLights(1)
    clearRaceFx()
    raceFxPool.setEnabled(false)
    racing = true
    racePromise = new Promise<RaceResult>((resolve) => { settle = resolve })
    return racePromise
  }

  // Cemetery haunting animation: dense cold fog closes over the whole island
  // while a visitor stands in the plot (and lifts behind them), the wandering
  // soul drifts the dirt track as its wisp and lunges at anyone who stirs a
  // grave (onCatch walks them back to the gate), the ritual flames flicker,
  // and the cold light follows whoever is on the island. The soul, wisp and
  // flames step at 30 fps near the island; the fog blend eases on every frame
  // and snaps with the motion reduced.
  let cemeteryFog = 0
  let cemeteryFogAt = 0
  const cemeteryFogClear = new Color3()
  let cemeteryFogClearDensity = 0.0044
  const cemeteryFogTint = Color3.FromHexString('#18262c')
  const cemeteryFogMix = new Color3()
  function animateCemetery(now: number, x: number, z: number, still: boolean, onCatch?: () => void) {
    // The 3D fog is keyed off the same stop zone as the dark overlay UI.
    const inZone = x >= cemeteryZone.x0 && x <= cemeteryZone.x1 && z >= cemeteryZone.z0 && z <= cemeteryZone.z1
    const fogTarget = inZone ? 1 : 0
    if (fogTarget > 0 || cemeteryFog > 0) {
      const dt = cemeteryFogAt ? Math.min(0.1, Math.max(0.001, (now - cemeteryFogAt) / 1000)) : 0.016
      if (cemeteryFog === 0) {
        cemeteryFogClear.copyFrom(scene.fogColor)
        cemeteryFogClearDensity = scene.fogDensity
      }
      cemeteryFog = still ? fogTarget : cemeteryFog + (fogTarget - cemeteryFog) * Math.min(1, dt * 3.5)
      if (Math.abs(fogTarget - cemeteryFog) < 0.002) cemeteryFog = fogTarget
      if (cemeteryFog > 0) {
        Color3.LerpToRef(cemeteryFogClear, cemeteryFogTint, cemeteryFog, cemeteryFogMix)
        scene.fogColor.copyFrom(cemeteryFogMix)
        scene.fogDensity = cemeteryFogClearDensity + (0.115 - cemeteryFogClearDensity) * cemeteryFog
      } else {
        scene.fogColor.copyFrom(cemeteryFogClear)
        scene.fogDensity = cemeteryFogClearDensity
      }
    }
    cemeteryFogAt = now
    const fogMoving = fogTarget === 1 ? cemeteryFog < 1 : cemeteryFog > 0
    const visible = x >= cemeteryIsland.x0 - 6 && x <= cemeteryIsland.x1 + 6
      && z >= cemeteryIsland.z0 - 6 && z <= cemeteryIsland.z1 + 6
    if (!visible && !cemeteryActive) return fogMoving
    if (visible && now - cemeteryFrameAt < 33) return fogMoving
    cemeteryFrameAt = now
    cemeteryActive = visible
    const t = now * 0.001
    if (visible) {
      const dt = cemeterySoulAt ? (now - cemeterySoulAt) / 1000 : 0.033
      const next = stepCemeterySoul(cemeterySoul, x, z, dt, {
        graveAt: cemeteryGraveAt(x, z, cemeteryPlantedFromMask(cemeteryIncense)),
        done: cemeteryIncense === 7,
        still,
      })
      cemeterySoul = next
      if (next.caught) onCatch?.()
    }
    cemeterySoulAt = now
    const wx = cemeterySoul.x
    const wz = cemeterySoul.z
    const wy = 1.75 + Math.sin(now / 650) * 0.22
    for (let i = 0; i < cemeteryWispMeshes.length; i++) {
      const offset = cemeteryWispOffsets[i]
      cemeteryWispMeshes[i].position.set(wx + offset[0], wy + offset[1], wz + offset[2])
    }
    for (let i = 0; i < cemeteryGlowMats.length; i++) {
      const flicker = still ? 1.25 : 1.15 + 0.5 * Math.sin(now / 90 + i * 1.7)
      cemeteryGlowMats[i].emissiveColor.set(flicker, flicker * 0.6, flicker * 0.24)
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
    // Oil lanterns: the flame tilts and dies as the visitor walks up and
    // flares back once they walk away; it flickers the rest of the time.
    for (let i = 0; i < cemeteryFlames.length; i++) {
      const base = cemeteryLanternBase[i]
      const lit = still ? 1 : Math.max(0, Math.min(1, (Math.hypot(x - base[0], z - base[1]) - 1.8) / 2.2))
      const flame = cemeteryFlames[i]
      const flicker = still ? 1 : 0.86 + 0.14 * Math.sin(now / 74 + i * 1.9) + 0.06 * Math.sin(now / 23 + i)
      flame.setEnabled(lit > 0.02)
      flame.scaling.set(0.62 + lit * 0.38, Math.max(0.06, lit) * (0.72 + lit * 0.28) * flicker, 0.62 + lit * 0.38)
      flame.rotation.z = still ? 0 : (1 - lit) * (i % 2 ? 0.46 : -0.46) * (0.6 + 0.4 * Math.sin(now / 190 + i))
      const glow = (0.16 + lit * 0.9) * flicker
      cemeteryFlameMats[i].emissiveColor.set(glow, glow * 0.58, glow * 0.22)
    }
    // Pools of mist slide slowly across the ground and over the graves; with
    // the motion reduced they lie still.
    for (let i = 0; i < cemeteryPoolMeshes.length; i++) {
      const base = cemeteryPoolBase[i]
      if (still) {
        cemeteryPoolMeshes[i].position.x = base[0]
        cemeteryPoolMeshes[i].position.z = base[1]
      } else {
        cemeteryPoolMeshes[i].position.x = base[0] + Math.sin(t * 0.21 + i * 0.7) * 0.42
        cemeteryPoolMeshes[i].position.z = base[1] + Math.cos(t * 0.17 + i * 1.3) * 0.34
      }
    }
    // Whispers: a faint line surfaces at the gate, the old stone or a crypt
    // for a few seconds and fades, a different line and spot each turn.
    for (let i = 0; i < cemeteryWhisperPlanes.length; i++) {
      const count = cemeteryWhisperTextures.length
      let line: number
      let alpha: number
      if (still) {
        line = i % count
        alpha = 0.3
      } else {
        const phase = t / 9.5 + i * 0.37
        const cycle = phase - Math.floor(phase)
        line = ((Math.floor(phase) + i) % count + count) % count
        alpha = cycle < 0.07 ? cycle / 0.07 * 0.55 : cycle < 0.3 ? 0.55 : cycle < 0.4 ? (0.4 - cycle) / 0.1 * 0.55 : 0
      }
      if (alpha <= 0.001) {
        if (cemeteryWhisperAlpha[i] !== 0) {
          cemeteryWhisperAlpha[i] = 0
          cemeteryWhisperPlanes[i].setEnabled(false)
        }
        continue
      }
      if (cemeteryWhisperLine[i] !== line) {
        cemeteryWhisperLine[i] = line
        cemeteryWhisperMats[i].diffuseTexture = cemeteryWhisperTextures[line]
      }
      if (cemeteryWhisperAlpha[i] === 0) cemeteryWhisperPlanes[i].setEnabled(true)
      cemeteryWhisperAlpha[i] = alpha
      cemeteryWhisperMats[i].alpha = alpha
    }
    // Floating lanterns: each drifts out from the bridge head along the sea
    // channel and fades into the fog; with the motion reduced they drift
    // level, without bobbing or spinning.
    for (let i = 0; i < cemeteryFloatRoots.length; i++) {
      const at = cemeteryFloatAt[i]
      if (at === 0) continue
      if (now - at >= cemeteryFloatLife * 1000) {
        cemeteryFloatAt[i] = 0
        cemeteryFloatRoots[i].setEnabled(false)
        continue
      }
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
    if (cemeteryLight) {
      cemeteryLight.setEnabled(visible)
      if (visible) {
        cemeteryLight.position.set(x, 3.1, z)
        cemeteryLight.intensity = still ? 0.62 : 0.6 + 0.16 * Math.sin(now / 80) + 0.07 * Math.sin(now / 23)
      }
    }
    return visible || fogMoving
  }

  return { ground, windows, signs, extra, raceTrim, raceLights, coinMeshes, racers, landing: cityLanding, startRace, quitRace, setRacePaused, boostRace, setSteer, setBoost, racerPose, stepRaceFrame, setCoinListener, raceHud, setUnderwaterQuality, setRaceFxEnabled, clearRaceFx: clearRaceParticles, stepRaceFxIdle, animateCemetery, setCemeteryIncense, releaseCemeteryFloat, grandPrix: gpStats }
}
