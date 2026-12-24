import {
  festivalProgressEvent,
  festivalReturnEvent,
  fishingPhotosEvent,
  fishingStore,
  loadFestival,
} from './games/sunset-catch'
import { buildAquarium } from './aquarium'
import { animateFestivalDock, bindFestivalJoint, type DockMotion } from './festivalDock.hot'
import { baseline, singlesSideline } from './rally'
import { makeMooredShip, shipWaterline } from './mooredShip'
import { OceanSunGlint, type ShoreBounds } from './oceanSunGlint'
import { stepFlocks, stepSeaBreeze } from './seaBreeze.hot'
import { dressCoast } from './coastalDetails'
import { buildCoastalLight } from './coastalLight'
import { makeMountainBackdrop } from './mountainRange'
import { DynamicTexture } from '@babylonjs/core/Materials/Textures/dynamicTexture'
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
import { CreateLineSystem } from '@babylonjs/core/Meshes/Builders/linesBuilder'
import { RegisterThinInstanceMesh } from '@babylonjs/core/Meshes/thinInstanceMesh.pure'
import type { Scene } from '@babylonjs/core/scene'
import { makeCourtyard, type StallFallback } from './courtyard'
import { makeCity } from './city'
import { makeConcertStage } from './concertStage'
import { makeDuck } from './lobbyAvatar'
import { gymSign } from './gym'
import { writeVisitorPose, writeButterflyPose } from './outdoor.hot'
import { butterflyOffset, lanternGlowLevel, sailboatX, visitorStateAt, type VisitorPath } from './outdoor'
import { makeOceanRippleTexture, makePlazaPaverTexture, makeStadiumSky, plazaPaverUv, sunDisc } from './sunsetSky'
import { boostLanternMaterials } from './lanternGlow'
import { ShadowGenerator } from '@babylonjs/core/Lights/Shadows/shadowGenerator'
import { MirrorTexture } from '@babylonjs/core/Materials/Textures/mirrorTexture'
import { Plane } from '@babylonjs/core/Maths/math.plane'
import { FresnelParameters } from '@babylonjs/core/Materials/fresnelParameters'
import { blockPattern, isLeafClump, patternIndex, type BlockPattern } from './blockStyle'
import { makeBlockAtlas } from './blockAtlas'
import { attachBlockMaterial } from './blockMaterial'
import { attachFlatTone, flatTone } from './flatTone'
import { clubLink } from './cityPlan'
import { adoptThings, dimGlow, setGhostMaker } from './seeThrough'
import { blockBounds, groupBlocks } from './sceneObjects'
import type { ShaderFx } from './perf'
import { stadiumFrontRim, stadiumHalfWidth, stadiumSideStart } from './stadiumLayout'
import { fxBumps, fxClouds, fxUniforms, stepShaderFx } from './shaderFx.hot'
import type { EntryModule } from './entryModuleModels'
import type { StaticPlacement } from './staticPlacement'
import { vector, type makeGeometry } from './geometry'
import { aisleEndZ, cityEnterables, dockSurfaceY, setFestivalCrane, balconyOffset, clubStops, cityGate, plaza, roof, roofHeight, scenery, shelter, sideAisles, stalls, terrace, shipGangway, shipMooring, shipDeckY, mooredShipHeightScale, gangwayStartX, gangwayEndX, gangwaySlope, walkSurfaceY, wallZ, doorHalf, type Rect, type Stall } from './walkmap'
import { buildFishingWharf } from './fishingWharf'
import { dockOrigin, dockTurn, toDockX, toDockZ, wharfLamps } from './wharfLayout'

// Everything outside the foyer plus the foyer furniture. Built only when the player first picks "Đi dạo".
export function buildWalkway(scene: Scene, geometry: ReturnType<typeof makeGeometry>, sunsetKey: DirectionalLight, onShipLoaded: () => void) {
  // Block repeated scene-wide material invalidation during construction. Restoring
  // the caller's setting keeps Babylon's normal dirty-update behavior.
  const previousBlockMaterialDirtyMechanism = scene.blockMaterialDirtyMechanism
  scene.blockMaterialDirtyMechanism = true
  try {
    return buildWalkwayContents(scene, geometry, sunsetKey, onShipLoaded)
  } finally {
    scene.blockMaterialDirtyMechanism = previousBlockMaterialDirtyMechanism
  }
}

function buildWalkwayContents(scene: Scene, geometry: ReturnType<typeof makeGeometry>, sunsetKey: DirectionalLight, onShipLoaded: () => void) {
  RegisterThinInstanceMesh()
  const { box, leaves: leafClump, paint } = geometry
  const solid = paint('walkway solid', '#ffffff')
  const blockAtlas = makeBlockAtlas(scene)
  attachBlockMaterial(solid, blockAtlas)
  attachFlatTone(solid, { facets: true })
  const glow = paint('walkway glow', '#ffffff', 1)
  setGhostMaker(solid, () => {
    const ghost = paint('walkway see-through', '#ffffff')
    attachBlockMaterial(ghost, blockAtlas)
    attachFlatTone(ghost, { facets: true })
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
    const shape = !pat && isLeafClump(hex, w, h, d) ? leafClump : box
    const mesh = tint(shape('walkway block', x, y, z, w, h, d, solid), hex, pat)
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
    block(edge, x, y, z, width, height, depth, addModule('sign', {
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
    block('#eac786', side * (doorHalf + 0.06), 1.33, wallZ + 0.30, 0.13, 2.66, 0.09)
  }
  profile(0, 2.71, wallZ + 0.33, 2.92, 0.14, 0.16, 'x')
  block('#f0d27a', 0, 2.65, wallZ + 0.32, 2.44, 0.035, 0.12, lamps)
  // The canopy has its own posts and front-facing sign.
  const entry = centre(roof)
  block(edge, entry.x, roofHeight, entry.z, entry.hx * 2, 0.18, entry.hz * 2)
  block('#eac786', entry.x, roofHeight + 0.12, entry.z, entry.hx * 2 + 0.08, 0.08, entry.hz * 2)
  block(edge, 0, roofHeight + 0.04, roof.z1, entry.hx * 2 + 0.13, 0.36, 0.22)
  signFrame(0, roofHeight + 0.28, roof.z1 + 0.12, 4.18, 0.70, 0.24)
  const sign = gymSign(scene, geometry, 'Neighborhood Badminton Club', '#ffe3a0', 0, roofHeight + 0.28, roof.z1 + 0.25, 3.98, 0.54)
  for (const post of scenery.posts) {
    const { x, z, hx } = centre(post)
    block(edge, x, roofHeight / 2, z, 0.28, roofHeight, 0.28)
    block('#d4a47c', x, 0.22, z, 2 * hx, 0.44, 2 * hx)
  }
  for (const z of [20.5, 22.15]) block('#ffe5af', 0, roofHeight - 0.25, z, 2.4, 0.065, 0.08, lamps)

  const pavilion = centre(shelter)
  block(edge, pavilion.x, 3.00, pavilion.z, pavilion.hx * 2, 0.18, pavilion.hz * 2)
  block(copper, pavilion.x, 3.12, pavilion.z, pavilion.hx * 2 + 0.12, 0.08, pavilion.hz * 2 + 0.12)
  for (const post of scenery.shelterPosts) {
    const { x, z, hx } = centre(post)
    block(timber, x, 1.5, z, hx * 2, 3, hx * 2)
  }
  const records = clubStops.records
  const replay = clubStops.replay
  const recordsBoard = centre(records.bounds)
  const replayBoard = centre(replay.bounds)
  block(edge, records.x, 1.04, recordsBoard.z, recordsBoard.hx * 2, 1.20, 0.20)
  block(copper, records.x, 0.27, recordsBoard.z, 1.63, 0.55, 0.38)
  block(edge, replay.x, 1.67, replayBoard.z, 2.36, 1.31, 0.19)
  block(timber, replay.x, 0.49, replayBoard.z, 1.95, 0.98, 0.24)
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
    block('#2d522a', x, 0.24, z - hz + 0.14, hx * 1.9, 0.16, 0.26)
    block('#4c7a38', x, 0.35, z - hz + 0.14, hx * 1.8, 0.12, 0.22)
    block('#78a349', x, 0.43, z - hz + 0.14, hx * 1.65, 0.07, 0.16)
  }
  for (const planter of scenery.planters) {
    const { x, z, hx, hz } = centre(planter)
    const width = hx * 2 + 0.11
    const depth = hz * 2 + 0.11
    const backup = addModule('planter', { position: [x, 0, z], scale: [width, 1, depth] })
    block('#bc7b5b', x, 0.21, z, hx * 2, 0.42, hz * 2, backup)
    block('#efbb8c', x, 0.43, z, width, 0.10, depth, backup)
    block('#746349', x, 0.488, z, hx * 1.69, 0.018, hz * 1.72)
  }
  for (const bed of scenery.flowerBeds) {
    const { x, z, hx, hz } = centre(bed)
    block('#b97c60', x, 0.084, z, hx * 2, 0.17, hz * 2)
    block('#e2ad83', x, 0.17, z, hx * 2, 0.08, hz * 2)
    block('#65754c', x, 0.213, z, hx * 2 - 0.19, 0.012, hz * 2 - 0.19)
  }
  // Keep rail and camera boundaries at the same site edge, with a gap for the balcony.
  const sideRail = (x: number, from: number, to: number) => {
    const z = (from + to) / 2
    const depth = to - from
    block(railStone, x, 0.30, z, 0.35, 0.6, depth)
    profile(x, 1.16, z, 0.115, 0.11, depth, 'z')
    for (let postZ = from + 0.45; postZ < to; postZ += 1.19) {
      block(railMetal, x, 0.87, postZ, 0.12, 0.56, 0.10)
    }
  }
  const rightRailX = plaza.x1 - 0.18
  // The left railing opens for the bridge to the city.
  sideRail(-rightRailX, aisleEndZ, cityGate.z0)
  sideRail(-rightRailX, cityGate.z1, plaza.z1)
  sideRail(rightRailX, aisleEndZ, 27.4)
  sideRail(rightRailX, 34.6, plaza.z1)
  // Everything on the dock is placed in its own old frame, turned to its new edge
  // (see dockTurn in wharfLayout.ts).
  const dockDetails = new TransformNode('festival dock details', scene)
  dockDetails.position.set(dockOrigin.x, 0, dockOrigin.z)
  dockDetails.rotation.y = dockTurn
  const dockBlock = (name: string, color: string, x: number, y: number, z: number, w: number, h: number, d: number) => {
    const mesh = box(name, x, y, z, w, h, d, paint(name, color, 0.15))
    mesh.parent = dockDetails
    mesh.isPickable = false
    return mesh
  }
  dockBlock('festival flag pole', '#a47856', -19.85, 1.08, 33.4, 0.08, 2.15, 0.08)
  const flag = dockBlock('festival flag', '#45958b', -19.85, 1.95, 33.4, 0.72, 0.32, 0.05)
  flag.setPivotPoint(vector(0.31, 0, 0))
  const stripe = dockBlock('festival flag stripe', '#ed906b', -0.12, -0.065, 0, 0.38, 0.08, 0.06)
  stripe.parent = flag
  const festivalDuck = new TransformNode('festival slipper duck', scene)
  festivalDuck.parent = dockDetails
  festivalDuck.scaling.setAll(0.38)
  const dockDuck = makeDuck(scene, geometry, festivalDuck, ['#f3c657', '#ffdf9c'])
  const slipper = dockBlock('festival coral slipper', '#f98974', 0, 1.08, -0.69, 0.26, 0.09, 0.36)
  slipper.parent = festivalDuck
  const fallbackRod = new TransformNode('festival backup rod pivot', scene)
  fallbackRod.parent = dockDetails
  fallbackRod.position.set(-30.42, 0.9, 26.68)
  const rodStaff = dockBlock('festival backup fishing rod', '#c58b51', -0.24, 0.08, 0, 0.51, 0.045, 0.047)
  rodStaff.rotation.z = -0.322
  rodStaff.parent = fallbackRod
  const rodHand = dockBlock('festival backup hand', '#d9a778', 0.12, -0.025, 0, 0.32, 0.11, 0.12)
  rodHand.parent = fallbackRod
  const bobberZ = 27.44
  const lineFish = dockBlock('angler catch', '#ffd269', -32.1, 0.15, bobberZ, 0.43, 0.23, 0.12)
  lineFish.rotation.y = Math.PI / 2
  const tail = dockBlock('angler catch tail', '#ff945a', -0.25, 0, 0, 0.13, 0.28, 0.08)
  tail.parent = lineFish
  const dockMotion: DockMotion = {
    swimmers: buildAquarium(dockDetails, geometry, tint),
    lineFish, gateNear: false, lastGateX: NaN, lastGateZ: NaN, blinkUntil: 0,
    rodArm: fallbackRod,
    droppedSlipper: dockBlock('returned coral slipper', '#f98974', -28.97, 0.113, 29.43, 0.18, 0.06, 0.27),
    pupilZ: 0, paperY: 0, paperZ: 0, fishY: 0, flag, duck: festivalDuck, slipper,
    float: dockBlock('angler bobber', '#f47767', -32.1, 0.04, bobberZ, 0.1, 0.15, 0.1),
    line: dockBlock('angler line', '#e7d6a5', -32.1, 0.48, 26.68, 0.013, 1, 0.013),
    ripple: dockBlock('angler ripple', '#8eaead', -32.1, 0.002, bobberZ, 0.43, 0.014, 0.04),
    jump: dockBlock('jumping coastal fish', '#679c9a', -33, 0, 27.85, 0.29, 0.16, 0.07),
    flame: dockBlock('festival grill ember', '#ffac62', -27.25, 1.12, 33.02, 0.48, 0.15, 0.22),
    smoke: Array.from({ length: 3 }, (_, i) => dockBlock('grill smoke', '#9f9485', -27, 1.4 + i * 0.18, 33, 0.1, 0.1, 0.1)),
    sparks: Array.from({ length: 3 }, (_, i) => dockBlock('festival reaction', '#ffdd92', -28.8 - i * 0.2, 1.6, 27.6 + i * 0.22, 0.09, 0.09, 0.09)),
  }
  const boardInk = new DynamicTexture('festival photo board', { width: 512, height: 256 }, scene, false)
  const photoBoard = dockBlock('festival photo board', '#ffffff', -27.1, 1.38, 25.62, 1.62, 0.81, 0.12)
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
  block('#765038', -29.8, 0.47, 27.15, 0.65, 0.18, 2.2, festivalAnglers)
  for (const z of [26.45, 27.85]) {
    block('#35696b', -29.8, 0.75, z, 0.38, 0.52, 0.42, festivalAnglers)
    block('#d9a778', -29.8, 1.11, z, 0.31, 0.31, 0.31, festivalAnglers)
    block('#edcf79', -29.8, 1.29, z, 0.47, 0.11, 0.51, festivalAnglers)
  }
  block('#ede5c9', -29.47, 0.94, 27.85, 0.04, 0.38, 0.42, festivalAnglers)
  const festivalGrill: Mesh[] = []
  block('#b85842', -27, 0.6, 33.35, 1.65, 1.08, 0.92, festivalGrill)
  block('#37383d', -27, 1.18, 33.35, 1.72, 0.14, 0.99, festivalGrill)
  for (let i = 0; i < 6; i++) block('#e39a61', -27.6 + i * 0.23, 1.26, 33.35, 0.055, 0.03, 0.78, festivalGrill)
  block('#ffd36e', -27.1, 1.28, 33.35, 0.84, 0.07, 0.27, festivalGrill)
  block('#ffe6bb', -26.95, 1.25, 34.12, 0.32, 0.44, 0.3, festivalGrill)
  block('#fff5e4', -26.95, 1.61, 34.12, 0.36, 0.3, 0.34, festivalGrill)
  block('#fff5e4', -26.63, 1.32, 33.87, 0.2, 0.05, 0.2, festivalGrill)
  const crane = [
    tint(box('festival crane chassis', -29.8, 0.43, 33.4, 1.35, 0.52, 0.84, solid), '#e6a949'),
    tint(box('festival crane cab', -29.45, 0.85, 33.4, 0.48, 0.48, 0.67, solid), '#315762'),
    tint(box('festival crane boom', -29.72, 1.27, 33.4, 0.22, 1.68, 0.22, solid), '#d18b37'),
    tint(box('festival crane arm', -30.12, 2.17, 33.4, 1.2, 0.21, 0.19, solid), '#efba55'),
    tint(box('festival crane cable', -30.65, 1.81, 33.4, 0.04, 0.64, 0.04, solid), '#55413b'),
    tint(box('festival crane bobber', -30.65, 1.46, 33.4, 0.26, 0.25, 0.26, solid), '#ef684e'),
  ]
  for (const dx of [-0.43, 0.43]) for (const dz of [-0.42, 0.42]) {
    crane.push(tint(box('festival crane wheel', -29.8 + dx, 0.23, 33.4 + dz, 0.31, 0.33, 0.18, solid), '#253344'))
  }

  const seaY = shipDeckY + shipWaterline * mooredShipHeightScale
  const foundationY = seaY - 0.18
  buildFishingWharf(
    (hex, x, y, z, w, h, d) => block(hex, x, y, z, w, h, d),
    (hex, x, y, z, w, h, d) => block(hex, x, y, z, w, h, d, lamps, 'plain'),
    seaY,
  )

  // Coastal lookout balcony extending out over the ocean on the right side.
  block('#c49368', 19.3 + balconyOffset, -0.025, 31.0, 5.2, 0.14, 7.4)
  for (let i = 0; i < 6; i++) {
    block(i % 2 ? '#b6835a' : '#cfa074', 17.15 + balconyOffset + i * 0.84, 0.05, 31.0, 0.78, 0.024, 7.2)
  }
  for (const pz of [27.6, 31.0, 34.4]) {
    block('#8c6b51', 21.65 + balconyOffset, foundationY / 2, pz, 0.36, -foundationY, 0.36)
  }
  // Leave a boarding gap in the outer dock rail.
  sideRail(21.82 + balconyOffset, 27.3, 29.42)
  sideRail(21.82 + balconyOffset, 32.58, 34.7)
  const gangwayX = (gangwayStartX + gangwayEndX) / 2
  const gangwayY = walkSurfaceY(gangwayX, shipMooring.z)
  const pitch = Math.atan(gangwaySlope)
  const slopedLength = Math.hypot(gangwayEndX - gangwayStartX, gangwaySlope * (gangwayEndX - gangwayStartX))
  const surface = block('#ac7a52', gangwayX + 0.09 * Math.sin(pitch), gangwayY - 0.09 * Math.cos(pitch), shipMooring.z, slopedLength, 0.18, 2.8)
  surface.rotation.z = pitch
  const landingLength = shipGangway.x1 - gangwayEndX
  block('#ac7a52', gangwayEndX + landingLength / 2, shipDeckY - 0.09, shipMooring.z, landingLength, 0.18, 2.8)
  for (let x = gangwayStartX + 0.15; x < gangwayEndX - 0.14; x += 0.31) {
    const plank = block('#d1a375', x, walkSurfaceY(x, shipMooring.z) + 0.008, shipMooring.z, 0.29, 0.018, 2.8)
    plank.rotation.z = pitch
  }
  for (const z of [shipMooring.z - 1.4, shipMooring.z + 1.4]) {
    const rail = block('#6f462e', gangwayX, gangwayY + 0.77, z, slopedLength, 0.12, 0.12)
    rail.rotation.z = pitch
    for (const x of [23.6, 25.2, 26.85, 27.75]) {
      block('#68422d', x, walkSurfaceY(x, shipMooring.z) + 0.4, z, 0.15, 0.9, 0.15)
    }
  }
  for (const bz of [27.3, 34.7]) {
    block(railStone, 19.3 + balconyOffset, 0.32, bz, 5.2, 0.64, 0.30)
    profile(19.3 + balconyOffset, 1.16, bz, 5.2, 0.11, 0.11, 'x')
    for (let x = 17.4 + balconyOffset; x <= 21.3 + balconyOffset; x += 1.2) block(railMetal, x, 0.87, bz, 0.10, 0.56, 0.11)
  }
  // Cute voxel lookout telescope mounted on the balcony edge facing the ocean & mountains.
  block('#284c53', 21.25 + balconyOffset, 0.62, 33.5, 0.14, 1.24, 0.14)
  block('#e5ddcb', 21.32 + balconyOffset, 1.26, 33.5, 0.52, 0.16, 0.18)
  block('#5eb0ad', 21.58 + balconyOffset, 1.26, 33.5, 0.06, 0.14, 0.14)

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
  ship.scaling.y = mooredShipHeightScale
  ship.rotation.y = Math.PI
  const { x: shipX, z: shipZ } = shipMooring
  // Keep the fixed playing surface above the deck at maximum cosmetic sway.
  block('#479378', shipX, shipDeckY + 0.015, shipZ, 6.5, 0.10, 13.8, fillers, 'plain')
  for (const offset of [-3.03, -singlesSideline, singlesSideline, 3.03]) {
    block('#fff6dc', shipX + offset, shipDeckY + 0.07, shipZ, 0.04, 0.008, 13.4, fillers, 'plain')
  }
  for (const offset of [-baseline, -5.94, -1.98, 1.98, 5.94, baseline]) {
    block('#fff6dc', shipX, shipDeckY + 0.07, shipZ + offset, 6.09, 0.008, 0.04, fillers, 'plain')
  }
  for (const offset of [-4.34, 4.34]) {
    block('#fff6dc', shipX, shipDeckY + 0.07, shipZ + offset, 0.04, 0.008, 4.7, fillers, 'plain')
  }
  for (const offset of [-3.07, 3.07]) block('#334644', shipX + offset, shipDeckY + 0.79, shipZ, 0.12, 1.56, 0.12)
  block('#fff6dc', shipX, shipDeckY + 1.55, shipZ, 6.14, 0.055, 0.045)
  const shipNetLines: Vector3[][] = []
  for (let i = 0; i <= 28; i++) {
    const x = shipX + (i / 28 - 0.5) * 6.12
    shipNetLines.push([vector(x, shipDeckY + 0.79, shipZ), vector(x, shipDeckY + 1.55, shipZ)])
  }
  for (let i = 0; i <= 5; i++) {
    const y = 0.79 + i * 0.15
    shipNetLines.push([vector(shipX - 3.06, shipDeckY + y, shipZ), vector(shipX + 3.06, shipDeckY + y, shipZ)])
  }
  const deckNet = CreateLineSystem('moored ship net', { lines: shipNetLines }, scene)
  deckNet.color = Color3.FromHexString('#244c46')
  deckNet.alpha = 0.68

  const oceanMat = paint('sunset ocean surface', '#ffffff')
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

  // Only a few mountains remain: two distant horizon silhouettes that
  // never cross a moving sightline, plus one low cone at the spiral's
  // centre (-120, 96) whose peak sits below the lowest loop of the sky
  // spiral, so the ribbon circles the mountain without it ever blocking
  // the chase view. The nearer ranges that crowded the district and
  // the race corridors were removed.
  const backdropMesh = makeMountainBackdrop(scene, solid, 'sea side mountain backdrop', [
    { x: -53, z: -98, width: 85, depth: 53, height: 46, turn: -0.12, haze: 0.58 },
    { x: -6, z: 121, width: 103, depth: 62, height: 48, turn: -0.35, haze: 0.62 },
    { x: -120, z: 96, width: 56, depth: 44, height: 15, turn: 0.3, haze: 0.25 },
  ])

  const endRailWidth = plaza.x1 - stadiumHalfWidth
  for (const side of [-1, 1]) {
    sideRail(side * (stadiumHalfWidth - 0.075), aisleEndZ, stadiumSideStart)
    const x = side * (stadiumHalfWidth + endRailWidth / 2)
    block(railStone, x, 0.3, aisleEndZ, endRailWidth, 0.6, 0.2)
    profile(x, 1.16, aisleEndZ, endRailWidth, 0.11, 0.115, 'x')
    for (let postX = stadiumHalfWidth; postX < rightRailX; postX += 1.19) {
      block(railMetal, side * postX, 0.87, aisleEndZ, 0.10, 0.56, 0.12)
    }
  }
  const railZ = plaza.z1 - 0.18
  block(railStone, 0, 0.31, railZ, plot.hx * 2, 0.62, 0.35)
  profile(0, 1.20, railZ, plot.hx * 2, 0.11, 0.11, 'x')
  for (let i = -20; i <= 20; i++) {
    const pier = i % 5 === 0
    block(pier ? '#b8aeae' : railMetal, i * (plot.hx - 0.35) / 20, pier ? 0.69 : 0.91, railZ,
      pier ? 0.34 : 0.1, pier ? 1.38 : 0.58, pier ? 0.35 : 0.09)
  }
  const stallParts: Record<StallFallback, Mesh[]> = { juice: [], strings: [], stringMachine: [] }
  let courtyardParts = fillers
  const courtyard = makeCourtyard(scene, geometry,
    (hex, x, y, z, w, h, d) => block(hex, x, y, z, w, h, d, courtyardParts),
    (mesh, hex) => { courtyardParts.push(tint(mesh, hex)) },
    (stall) => { courtyardParts = stall ? stallParts[stall] : fillers })

  // Khu phố Bình Minh: the city district across the footbridge, led by the nursing home.
  const city = makeCity(scene, geometry,
    (hex, x, y, z, w, h, d, into, pat) => block(hex, x, y, z, w, h, d, into, pat),
    (alpha) => { oceanMat.alpha = alpha },
    fillers)
  const concert = makeConcertStage(scene, geometry)
  scene.onDisposeObservable.addOnce(() => concert.dispose())

  // Foyer furniture.
  for (const column of scenery.columns) {
    const { x, z } = centre(column)
    block('#dadad4', x, 0.51, z, 0.52, 1.02, 0.52)
    block('#eac786', x, 1.04, z, 0.56, 0.14, 0.56)
  }
  for (const bench of scenery.benches) {
    const { x, z, hx, hz } = centre(bench)
    const outside = z > wallZ
    const seat = outside ? '#b77252' : '#b98173'
    const batch = outside ? addModule('bench', {
      position: [x, 0, z], scale: [hx * 2 / 2.2, 1, hz * 2 / 0.57], rotation: Math.PI,
    }) : fillers
    block(seat, x, 0.42, z, hx * 2, 0.1, hz * 2, batch)
    for (const y of [0.64, 0.79]) block(seat, x, y, z + hz - 0.04, hx * 2, 0.123, 0.08, batch)
    for (const end of [-1, 1]) block('#192c3a', x + end * (hx - 0.15), 0.18, z, 0.1, 0.36, hz * 2 - 0.08, batch)
  }
  for (const chair of scenery.chairs) {
    const { x, z } = centre(chair)
    block('#192c3a', x, 0.2, z, 0.12, 0.4, 0.12)
    block('#6aa6b0', x, 0.43, z, 0.5, 0.07, 0.5)
  }

  // Outdoor mini voxel badminton practice wall (flush at rear fence x=12.4, z=38.92; zero walkmap obstruction).
  const wallX = 12.4
  const wallBackZ = 38.92
  block('#2d7d63', wallX, 1.45, wallBackZ, 3.2, 2.9, 0.24)
  block('#1f4d43', wallX, 2.96, wallBackZ, 3.36, 0.16, 0.30)
  for (const side of [-1, 1]) block('#1f4d43', wallX + side * 1.64, 1.45, wallBackZ, 0.16, 2.9, 0.30)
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
    block('#2d522a', x, 0.20, z, hx * 2, 0.28, hz * 2)
    block('#4c7a38', x, 0.38, z, hx * 1.9, 0.14, hz * 1.8)
    block('#78a349', x, 0.50, z, hx * 1.7, 0.10, hz * 1.5)
  }

  const beamBlock = (hex: string, from: Vector3, to: Vector3, width: number) => {
    const mesh = tint(geometry.blockBeam('terrace beam', from, to, width, solid), hex)
    fillers.push(mesh)
    return mesh
  }

  // Cube stone lanterns flanking the hedges (cores + glow pools come from lanternSpots).
  const terraceLanternSpots: { x: number; z: number; y: number; post: boolean }[] = []
  for (const rect of terrace.lanterns) {
    const { x, z } = centre(rect)
    block('#cdbb9c', x, 0.35, z, 0.5, 0.7, 0.5)
    terraceLanternSpots.push({ x, z, y: 0.98, post: false })
  }

  // Three voxel rackets leaning back ~15° against the hedge.
  const racketFrames = ['#d9483b', '#2f9c95', '#2b3f6b']
  racketFrames.forEach((hex, i) => {
    const rx = 2.4 + (i - 1) * 0.45
    const lean = Math.tan(Math.PI / 12)
    beamBlock('#f4e7c8', vector(rx, 0.02, 32.98), vector(rx, 0.52, 32.98 + lean * 0.5), 0.05)
    beamBlock(hex, vector(rx, 0.52, 32.98 + lean * 0.5), vector(rx, 0.78, 32.98 + lean * 0.76), 0.035)
    const headZ = 32.98 + lean * 0.9
    const frame = block(hex, rx, 0.94, headZ, 0.28, 0.38, 0.045)
    frame.rotation.x = -Math.PI / 12
    const strings = block('#f4e7c8', rx, 0.94, headZ, 0.18, 0.28, 0.052)
    strings.rotation.x = -Math.PI / 12
  })

  // Chalkboard A-frame with a white voxel shuttlecock icon, facing the plaza (-z).
  beamBlock('#6b4a32', vector(6.03, 0, 32.72), vector(6.03, 0.62, 32.94), 0.05)
  beamBlock('#6b4a32', vector(6.47, 0, 32.72), vector(6.47, 0.62, 32.94), 0.05)
  const board = block('#24453a', 6.25, 0.44, 32.87, 0.56, 0.52, 0.04, fillers, 'plain')
  board.rotation.x = -0.18
  const cork = block('#f6efe2', 6.25, 0.33, 32.82, 0.07, 0.07, 0.03)
  cork.rotation.x = -0.18
  const skirtA = block('#f6efe2', 6.25, 0.42, 32.83, 0.13, 0.05, 0.02)
  skirtA.rotation.x = -0.18
  const skirtB = block('#f6efe2', 6.25, 0.50, 32.84, 0.19, 0.05, 0.02)
  skirtB.rotation.x = -0.18

  // Striped-awning carts: wooden counter, 4 posts, 6-stripe sloped awning + scalloped valance, produce boxes.
  for (const [cx, cz, canopy] of [[8.4, 35.2, '#d9483b'], [-9.0, 35.6, '#2f9c95']] as const) {
    block('#9a6440', cx, 0.5, cz, 2.0, 1.0, 1.0)
    block('#b77a4c', cx, 1.04, cz, 2.4, 0.08, 1.2)
    for (const px of [-1.05, 1.05]) {
      for (const pz of [-0.5, 0.5]) block('#6b4a32', cx + px, 1.15, cz + pz, 0.08, 2.3, 0.08)
    }
    const slope = Math.atan2(0.3, 1.5)
    for (let i = 0; i < 6; i++) {
      const stripe = block(i % 2 ? '#f6efe2' : canopy, cx - 1.3 + 0.2167 + i * 0.4333, 2.25, cz - 0.1, 0.44, 0.04, 1.55, fillers, 'plain')
      stripe.rotation.x = slope
      block(i % 2 ? canopy : '#f6efe2', cx - 1.3 + 0.2167 + i * 0.4333, 2.02, cz - 0.85, 0.36, 0.18, 0.04)
    }
    const produce = ['#f28c38', '#d9483b', '#8bc34a', '#ffd166']
    produce.forEach((hex, i) => {
      block(hex, cx - 0.72 + i * 0.42, 1.16, cz - 0.22 + (i % 2) * 0.34, 0.16, 0.16, 0.16)
    })
    block('#f6efe2', cx + 0.62, 1.18, cz + 0.2, 0.12, 0.2, 0.12)
    // Hanging lantern + chain on the plaza-side front post of each cart.
    const lx = cx - 1.05
    const lz = cz - 0.5
    block('#3d322c', lx, 2.30, lz, 0.035, 0.30, 0.035)
  }

  // Wooden voxel stools in front of each cart on the plaza side.
  for (const rect of terrace.stools) {
    const { x, z } = centre(rect)
    block('#b77a4c', x, 0.51, z, 0.42, 0.08, 0.42)
    for (const lx2 of [-0.15, 0.15]) {
      for (const lz2 of [-0.15, 0.15]) block('#6b4a32', x + lx2, 0.235, z + lz2, 0.07, 0.47, 0.07)
    }
  }

  // Juice-cup signboard on a post by the teal cart: glass, orange juice, red straw.
  block('#6b4a32', -7.4, 0.55, 34.3, 0.07, 1.1, 0.07)
  block('#f6efe2', -7.4, 1.28, 34.3, 0.5, 0.42, 0.05)
  block('#e8f4f2', -7.4, 1.27, 34.265, 0.2, 0.26, 0.02)
  block('#ff9a3c', -7.4, 1.22, 34.252, 0.16, 0.15, 0.015)
  const juiceStraw = block('#d9483b', -7.34, 1.42, 34.26, 0.03, 0.16, 0.015)
  juiceStraw.rotation.z = -0.3

  // Hanging chain under the remaining coastal hero tree.
  block('#3d322c', -12.35, 3.30, 29.77, 0.035, 0.5, 0.035)

  // Dark-wood signboard on both faces of the badminton gate top crossbeam:
  // two voxel racket heads with string grids flanking a white voxel shuttlecock.
  // Own batch: the gate has no procedural fallback, so the sign only appears once the GLB is placed.
  const gateSignParts: Mesh[] = []
  const signBlock = (hex: string, x: number, y: number, z: number, w: number, h: number, d: number, flutter = 0) => {
    const mesh = tint(box('gate sign block', x, y, z, w, h, d, solid), hex, flutter ? 'plain' : undefined, flutter)
    gateSignParts.push(mesh)
    return mesh
  }
  const signBeam = (hex: string, from: Vector3, to: Vector3, width: number) => {
    const mesh = tint(geometry.blockBeam('gate sign beam', from, to, width, solid), hex)
    gateSignParts.push(mesh)
    return mesh
  }
  for (const zFace of [26.22, 26.98]) {
    const facing = zFace < 26.6 ? -1 : 1
    signBlock('#4a3526', 0, 2.95, zFace, 2.4, 0.75, 0.08)
    const zOut = zFace + facing * 0.055
    for (const [rx, hex] of [[-0.72, '#d9483b'], [0.72, '#2f9c95']] as const) {
      // stepped-box oval racket head tilted outward, with a short handle toward the board bottom
      const head = signBlock(hex, rx, 3.02, zOut, 0.30, 0.36, 0.02)
      head.rotation.z = -rx * 0.22
      const headWide = signBlock(hex, rx, 3.02, zOut, 0.38, 0.24, 0.018)
      headWide.rotation.z = -rx * 0.22
      for (let gx = -1; gx <= 1; gx++) {
        const v = signBlock('#f4e7c8', rx + gx * 0.07, 3.02, zOut + facing * 0.006, 0.015, 0.22, 0.02)
        v.rotation.z = -rx * 0.22
        const h = signBlock('#f4e7c8', rx, 3.02 + gx * 0.07, zOut + facing * 0.006, 0.22, 0.015, 0.02)
        h.rotation.z = -rx * 0.22
      }
      signBeam('#f4e7c8', vector(rx + rx * 0.1, 2.78, zOut), vector(rx + rx * 0.16, 2.66, zOut), 0.035)
    }
    // white voxel shuttlecock in the middle: cork + stepped skirt
    signBlock('#f6efe2', 0, 2.86, zOut, 0.09, 0.09, 0.02)
    signBlock('#f6efe2', 0, 2.97, zOut, 0.16, 0.07, 0.02)
    signBlock('#f6efe2', 0, 3.07, zOut, 0.24, 0.07, 0.02)
  }

  // The two strings share the gate batch, so missing gate art never leaves floating flags.
  const pennants = ['#f96d56', '#ffe5a2', '#41b9ae', '#ffc04c']
  for (const lamp of scenery.lamps.slice(0, 2)) {
    const { x, z } = centre(lamp)
    const side = Math.sign(x)
    const gateX = side * 1.25
    signBlock('#67473b', gateX, 3.38, 26.6, 0.085, 0.85, 0.085)
    signBlock('#67473b', x, 3.12, z, 0.085, 0.84, 0.085)
    signBlock('#ffc04c', x, 3.56, z, 0.15, 0.13, 0.15)
    let anchor = vector(gateX, 3.77, 26.6)
    for (let i = 1; i <= 9; i++) {
      const t = i / 9
      const next = vector(gateX + (x - gateX) * t, 3.77 - 0.27 * t - 1.26 * t * (1 - t), 26.6 + (z - 26.6) * t)
      signBeam('#67473b', anchor, next, 0.035)
      // Leave the sightlines to the juice and stringing signs clear.
      if (i >= 4 && i < 9) {
        const mid = anchor.add(next).scaleInPlace(0.5)
        for (let row = 0; row < 3; row++) {
          const flag = signBlock(pennants[(i + side) % pennants.length], mid.x, mid.y - 0.045 - row * 0.1, mid.z,
            0.32 - row * 0.1, 0.11, 0.045, (row + 0.5) / 2.5)
          flag.rotation.y = -Math.atan2(next.z - anchor.z, next.x - anchor.x)
        }
      }
      anchor = next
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
    { x: 21.82 + balconyOffset, z: 27.6, y: 1.52, post: false },
    { x: 21.82 + balconyOffset, z: 34.4, y: 1.52, post: false },
    ...terraceLanternSpots,
  ]
  for (const spot of lanternSpots) {
    if (spot.post) {
      block('#3d322c', spot.x, 1.32, spot.z, 0.18, 2.64, 0.18)
      block('#56453c', spot.x, 2.66, spot.z, 0.42, 0.12, 0.42)
    }
    block('#27373d', spot.x, spot.y + 0.18, spot.z, 0.34, 0.08, 0.34)
    block('#27373d', spot.x, spot.y - 0.18, spot.z, 0.34, 0.08, 0.34)
    lanternCores.push(box('walkway lantern core', spot.x, spot.y, spot.z, 0.24, 0.28, 0.24, lanternMaterial))
  }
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

  let enabled = false
  let currentNight = 0
  function setLanternGlow(nightFactor: number) {
    currentNight = nightFactor
    const glowAmount = lanternGlowLevel(nightFactor)
    Color3.LerpToRef(sunsetLanternColor, nightLanternColor, glowAmount, lanternMaterial.emissiveColor)
    lanternMaterial.emissiveColor.scaleInPlace(0.95 + glowAmount * 0.55)
    skyDome.setNight(nightFactor, enabled)
    sunGlowMat.alpha = oceanSunGlint.strength = Math.max(0, 1 - nightFactor * 1.45)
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
    { name: 'grill', x: -27, y: dockSurfaceY, z: 33.35, url: new URL('./assets/festival/grill.glb', import.meta.url).href, fallback: merge(festivalGrill, solid) },
    { name: 'crane', x: -29.8, y: dockSurfaceY, z: 33.4, url: new URL('./assets/festival/crane.glb', import.meta.url).href, fallback: merge(crane, solid) },
  ].map(piece => {
    piece.fallback.name = `festival ${piece.name} fallback`
    piece.fallback.unfreezeWorldMatrix()
    piece.fallback.parent = dockDetails
    piece.fallback.freezeWorldMatrix()
    return { ...piece, model: null as TransformNode | null }
  })

  dressCoast(
    (hex, x, y, z, w, h, d) => block(hex, x, y, z, w, h, d, fillers, 'plain'),
    (hex, x, y, z, w, h, d) => block(hex, x, y, z, w, h, d, lamps, 'plain'),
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
  const fillersMerged = merge(fillers, solid)
  const reef: Mesh[] = []
  const beacon = buildCoastalLight(
    (hex, x, y, z, w, h, d, pat) => block(hex, x, y, z, w, h, d, reef, pat),
    seaY,
  )
  // A warm daytime beacon between the red bands, below the elevated deck.
  block('#ffdf82', beacon.x, beacon.y, beacon.z, beacon.width, beacon.height, beacon.width, lamps, 'plain')
  const lampsMerged = merge(lamps, glow)
  const lighthouse = merge(reef, solid)
  lighthouse.name = 'festival headland lighthouse'
  const villageWindowsMerged = merge(courtyard.villageWindows, courtyard.winMat)
  const cityWindowsMerged = merge(city.windows, glow)
  const cloudMeshes = [
    merge(courtyard.sunsetClouds, courtyard.sunsetClouds[0].material),
    merge(courtyard.horizonClouds, courtyard.horizonClouds[0].material),
  ]
  const rendered: Mesh[] = [
    skyDome.mesh, plazaFloor, oceanMesh, sunMesh, backdropMesh, deckNet,
    raceTrim, fillersMerged, lampsMerged, gateSignMesh,
    villageWindowsMerged, city.ground, cityWindowsMerged, ...city.signs, ...city.extra, lighthouse,
    lanternMesh, sign, recordsSign, replaySign, ...glass, ...courtyard.signs,
    ...cloudMeshes,
  ]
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
  const glowLayer = new GlowLayer('lobby sunset glow', scene, { mainTextureRatio: 0.35, blurKernelSize: 40 })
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
  for (const light of city.raceLights) addGlow(light, 0.65)
  for (const coin of city.coinMeshes) addGlow(coin, 0.55)
  const glowWhite = Color3.White()
  glowLayer.customEmissiveColorSelector = (mesh, _subMesh, material, result) => {
    const factor = glowFactors.get(mesh) ?? 1
    const emissive = (material as { emissiveColor?: Color3 } | null)?.emissiveColor ?? glowWhite
    if (mesh === raceTrim) {
      result.set(factor * 0.8, factor, factor * 0.35, 1)
      return
    }
    if (mesh === lampsMerged) {
      result.set(factor, factor * 0.64, factor * 0.24, 1)
      return
    }
    result.set(emissive.r * factor, emissive.g * factor, emissive.b * factor, 1)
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
  const vBox = (x: number, y: number, z: number, w: number, h: number, d: number) =>
    box('voxel foliage', x, y, z, w, h, d, solid)
  const crown = (x: number, y: number, z: number, w: number, h: number, d: number) =>
    geometry.ball('foliage', x, y, z, w * 1.14, h * 1.75, d * 1.14, solid, 7)
  const shapes = {
    round: shape('round tree', [
      [vBox(0, 1.25, 0, 0.36, 2.5, 0.36), '#6b4531', 'log'],
      [crown(0, 2.18, 0, 2.32, 0.52, 2.32), '#375c32'],
      [crown(0, 2.66, 0, 2.15, 0.64, 2.15), '#558241'],
      [crown(-0.18, 3.16, 0.12, 1.65, 0.62, 1.65), '#759e48'],
      [crown(0.18, 3.60, -0.10, 1.04, 0.48, 1.04), '#9eb856'],
    ]),
    conifer: shape('conifer', [
      [vBox(0, 0.45, 0, 0.28, 0.9, 0.28), '#4f3526', 'log'],
      [crown(0, 1.25, 0, 1.92, 0.56, 1.92), '#214d36'],
      [crown(0, 1.72, 0, 1.68, 0.52, 1.68), '#2d6644'],
      [crown(0, 2.24, 0, 1.36, 0.64, 1.36), '#3b7b4e'],
      [crown(0, 2.94, 0, 0.90, 0.68, 0.90), '#519156'],
      [crown(0, 3.54, 0, 0.46, 0.52, 0.46), '#7aa654'],
    ]),
    slender: shape('slender tree', [
      [vBox(0, 0.4, 0, 0.26, 0.8, 0.26), '#4f3526', 'log'],
      [crown(0, 1.55, 0, 1.12, 1.25, 1.12), '#2c5b37'],
      [crown(0, 2.55, 0, 1.02, 1.15, 1.02), '#457d44'],
      [crown(0, 3.58, 0, 0.80, 1.05, 0.80), '#62944c'],
      [crown(0, 4.40, 0, 0.50, 0.62, 0.50), '#89ad54'],
    ]),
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
  const flowerPart = (x: number, y: number, z: number, w: number, h: number, d: number) =>
    box('garden plant', x, y, z, w, h, d, solid)
  const blooms = ['#fff1bd', '#f6a089', '#c6a4e6']
  const flowerMeshes: Mesh[] = []
  for (const [color, hex] of blooms.entries()) {
    const flowers = shape('flower clump', [
      [flowerPart(0, 0.035, 0, 0.51, 0.13, 0.36), '#657f45'],
      [flowerPart(0.10, 0.08, 0, 0.29, 0.15, 0.26), '#91a94f'],
      [flowerPart(-0.06, 0.185, 0, 0.29, 0.1, 0.101), hex],
      [flowerPart(-0.06, 0.185, 0, 0.101, 0.1, 0.28), hex],
      [flowerPart(-0.06, 0.235, 0, 0.091, 0.057, 0.091), '#e5a341'],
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
  const sedge = shape('plaza border sedge', [
    [vBox(0, 0.09, 0, 0.09, 0.18, 0.09), '#94b94e', 'plain'],
    [vBox(-0.09, 0.055, 0.04, 0.1, 0.11, 0.09), '#58873c', 'plain'],
    [vBox(0.08, 0.065, -0.03, 0.08, 0.13, 0.08), '#c6cf63', 'plain'],
  ])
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

  // 6 tiny voxel butterflies fluttering around the flower beds — 1 draw call via thinInstances.
  const butterflyMesh = shape('walkway voxel butterflies', [
    [vBox(0, 0, 0, 0.04, 0.03, 0.11), '#2a2a30'],
    [vBox(-0.07, 0.015, 0, 0.11, 0.02, 0.09), '#ffe47a', 'plain', -2],
    [vBox(0.07, 0.015, 0, 0.11, 0.02, 0.09), '#ffe47a', 'plain', -2],
  ])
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

  // 3 detailed stepped voxel sailboats drifting on the coastal waters flanking the plaza — 1 draw call via thinInstances.
  const sailboatMesh = shape('walkway voxel sailboats', [
    // Stepped hull (keel, body, bow prow, cream gunwale)
    [vBox(0, 0.16, 0, 2.6, 0.32, 0.96), '#5e3322'],
    [vBox(0, 0.44, 0, 3.3, 0.36, 1.28), '#a35836'],
    [vBox(1.82, 0.52, 0, 0.55, 0.28, 0.76), '#a35836'],
    [vBox(0, 0.68, 0, 3.1, 0.12, 1.14), '#f0cfa0'],
    // Mast + boom + tiny stern lantern
    [vBox(-0.1, 2.25, 0, 0.18, 3.1, 0.18), '#4a2f22'],
    [vBox(0.55, 1.15, 0, 1.55, 0.12, 0.12), '#6b4430'],
    [vBox(-1.35, 0.92, 0, 0.18, 0.22, 0.18), '#ffca5c'],
    // Multi-stepped voxel mainsail
    [vBox(0.52, 1.48, 0, 1.45, 0.56, 0.14), '#fff5e1'],
    [vBox(0.36, 2.04, 0, 1.12, 0.56, 0.14), '#ffe9c4'],
    [vBox(0.22, 2.58, 0, 0.78, 0.54, 0.14), '#ffdcb0'],
    [vBox(0.10, 3.06, 0, 0.44, 0.44, 0.14), '#fff5e1'],
    // Front jib sail + pennant
    [vBox(-0.56, 1.72, 0, 0.74, 1.12, 0.12), '#fff0d4'],
    [vBox(-0.36, 2.48, 0, 0.38, 0.56, 0.12), '#ffe6bf'],
    [vBox(-0.42, 3.68, 0, 0.62, 0.24, 0.10), '#e0584d'],
  ])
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
  const buoys = driftBatch(shape('harbour channel markers', [
    [vBox(0, 0, 0, 0.66, 0.36, 0.66), '#293d50', 'plain'],
    [vBox(0, 0.25, 0, 0.54, 0.24, 0.54), '#fa523b', 'plain'],
    [vBox(0, 0.46, 0, 0.38, 0.19, 0.38), '#fff5cd', 'plain'],
    [vBox(0, 0.67, 0, 0.28, 0.24, 0.28), '#fa523b', 'plain'],
    [vBox(0, 0.92, 0, 0.09, 0.30, 0.09), '#384858', 'plain'],
    [vBox(0, 1.1, 0, 0.19, 0.14, 0.19), '#ffcb56', 'plain'],
  ]), [{ x: -36, z: 26 }, { x: -40, z: 34 }, { x: -48, z: 29 }, { x: 42, z: 23 }, { x: 44, z: 36 }])
  const petals = driftBatch(shape('windblown petals', [
    [vBox(0, 0, 0, 0.13, 0.035, 0.085), '#ffc153', 'plain'],
    [vBox(0.07, 0.02, 0, 0.065, 0.03, 0.05), '#ef8241', 'plain'],
  ]), [...scenery.trees.slice(0, 5), ...scenery.flowerBeds.flatMap(bed => [
    { x: bed.x0 - 0.6, z: bed.z0 }, { x: bed.x0, z: bed.z1 },
  ])])
  stepSeaBreeze(0, seaY, buoys, petals)

  // Both flocks share one wing rig and one dynamic instance buffer.
  const birdMesh = shape('walkway voxel birds', [
    [vBox(0, 0, 0, 0.18, 0.15, 0.46), '#f7fafc'],
    [vBox(0, 0.08, -0.19, 0.16, 0.15, 0.17), '#fff5dd'],
    [vBox(-0.69, 0.10, 0.045, 0.2, 0.065, 0.14), '#39405a', 'plain', -1],
    [vBox(0.69, 0.10, 0.045, 0.2, 0.065, 0.14), '#39405a', 'plain', -1],
    [vBox(-0.34, 0.04, 0, 0.52, 0.06, 0.18), '#e6f0f5', 'plain', -1],
    [vBox(0.34, 0.04, 0, 0.52, 0.06, 0.18), '#e6f0f5', 'plain', -1],
    [vBox(0, 0.06, -0.3, 0.08, 0.06, 0.10), '#f2a649'],
  ])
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
      updateButterflies(now)
      updateCoastalBoats(now)
      stepFlocks(fxUniforms.time, birdMesh, birdMatrices)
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
  for (const racer of city.racers) {
    for (const mesh of racer.getChildMeshes()) {
      if (mesh.name !== "racer shadow" && mesh.name !== "racer player ring") shadowGen.addShadowCaster(mesh, false)
    }
  }
  shadowGen.addShadowCaster(fillersMerged, false)
  shadowGen.addShadowCaster(shapes.round, false)
  shadowGen.addShadowCaster(shapes.conifer, false)
  shadowGen.addShadowCaster(shapes.slender, false)
  shadowGen.addShadowCaster(gateSignMesh, false)
  for (const { root } of visitorNodes) for (const mesh of root.getChildMeshes()) shadowGen.addShadowCaster(mesh, false)
  plazaFloor.receiveShadows = true
  fillersMerged.receiveShadows = true
  adoptThings(scene, [fillersMerged, raceTrim, lampsMerged, cityWindowsMerged, villageWindowsMerged, lanternMesh, ...city.signs], things)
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
      // Materials keep the shadow sampler until their light defines are rebuilt (GL sampler mismatch otherwise).
      scene.markAllMaterialsAsDirty(Constants.MATERIAL_LightDirtyFlag)
    }
    oceanMat.reflectionTexture = fxState.reflections && enabled ? oceanMirror : null
    for (const mesh of rendered) mesh.setEnabled(enabled)
    city.raceRoot.setEnabled(enabled)
    skyDome.setNight(currentNight, enabled)
    gateSignMesh.setEnabled(enabled && hasGate)
    showFestival()
    entryFallback.setEnabled(enabled)
    shapes.round.setEnabled(enabled && !hasCoastalTrees)
    for (const flower of flowerMeshes) flower.setEnabled(enabled && !hasVoxelFlowers)
    sailboatMesh.setEnabled(enabled && !hasGlbBoats)
    props.setEnabled(enabled)
    courtyard.demo.setEnabled(enabled)
    for (const { root } of visitorNodes) root.setEnabled(enabled)
    concert.setEnabled(enabled)
    concert.setLite(reduced)
    if (reduced) animateVisitors(0, false)
    for (const mesh of lite) mesh.setEnabled(enabled && !reduced)
    grass.setEnabled(enabled && fxState.bloom)
    blobShadowMesh.setEnabled(enabled)
    // Tight ambient contact remains under the longer sunset shadows.
    blobShadowMesh.visibility = shadowsOn ? 0.52 : 1
    leafShadowMesh.setEnabled(enabled && !reduced && !fxState.shadows)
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
    skyDome.mesh.setEnabled(enabled && !hidden)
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

  return {
    followSky,
    oceanMat,
    get hasPlazaGate() { return hasGate },
    shipRotation: ship.rotation,
    stringAt: courtyard.stringAt,
    animateVisitors,
    setLanternGlow,
    startRace: city.startRace,
    quitRace: city.quitRace,
    setRacePaused: city.setRacePaused,
    boostRace: city.boostRace,
    triggerRaceAction: city.triggerRaceAction,
    useRaceItem: city.useRaceItem,
    skipFlyover: city.skipFlyover,
    setSteer: city.setSteer,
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
    setUnderwaterQuality: city.setUnderwaterQuality,
    cemetery: city.cemetery,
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
      const visible = Math.abs(x + 71) < 32 && z < 4 && z > -40
      if (!visible && !dockActive) return false
      if (visible && dockActive && now - previousDockFrame < 33) return false
      if (dockReaction && now > reactAt + 2750) dockReaction = 0
      const reaction = now >= reactAt ? dockReaction : 0
      if (visible && dockActive && still && previousDockStill && previousDockReaction === reaction) return false
      dockActive = visible
      previousDockFrame = now
      previousDockReaction = reaction
      previousDockStill = still
      animateFestivalDock(dockMotion, now, still, visible, toDockX(z), toDockZ(x), reaction, now - reactAt, craneUnlocked)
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
      for (const mesh of node.getChildMeshes()) shadowGen.addShadowCaster(mesh, false)
    },
  }
}
