import { DynamicTexture } from '@babylonjs/core/Materials/Textures/dynamicTexture'
import { Constants } from '@babylonjs/core/Engines/constants'
import { Color3, Color4 } from '@babylonjs/core/Maths/math.color'
import { GlowLayer } from '@babylonjs/core/Layers/glowLayer'
import '@babylonjs/core/Layers/effectLayerSceneComponent'
import { Matrix, Quaternion, Vector3 } from '@babylonjs/core/Maths/math.vector'
import { DirectionalLight } from '@babylonjs/core/Lights/directionalLight'
import { HemisphericLight } from '@babylonjs/core/Lights/hemisphericLight'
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
import { makeDuck } from './lobbyAvatar'
import { gymSign } from './gym'
import { birdOffset, butterflyOffset, lanternGlowLevel, sailboatX, visitorStateAt, type VisitorPath } from './outdoor'
import { boostLanternMaterials, makeOceanRippleTexture, makePlazaPaverTexture, makeSunsetSkyDome } from './sunsetSky'
import { ShadowGenerator } from '@babylonjs/core/Lights/Shadows/shadowGenerator'
import { MirrorTexture } from '@babylonjs/core/Materials/Textures/mirrorTexture'
import { Plane } from '@babylonjs/core/Maths/math.plane'
import { ColorCurves } from '@babylonjs/core/Materials/colorCurves'
import { ImageProcessingConfiguration } from '@babylonjs/core/Materials/imageProcessingConfiguration'
import { FresnelParameters } from '@babylonjs/core/Materials/fresnelParameters'
import { VolumetricLightScatteringPostProcess } from '@babylonjs/core/PostProcesses/volumetricLightScatteringPostProcess'
import { blockPattern, patternIndex, type BlockPattern } from './blockStyle'
import { makeBlockAtlas } from './blockAtlas'
import { attachBlockMaterial } from './blockMaterial'
import { fxBumps, fxClouds, fxUniforms, stepShaderFx } from './shaderFx.hot'
import type { EntryModule } from './entryModuleModels'
import type { StaticPlacement } from './staticPlacement'
import { vector, type makeGeometry } from './geometry'
import { clubStops, cityGate, plaza, roof, roofHeight, scenery, shelter, sideAisles, stalls, terrace, wallZ, doorHalf, type Rect, type Stall } from './walkmap'

// Everything outside the foyer plus the foyer furniture. Built only when the player first picks "Đi dạo".
export function buildWalkway(scene: Scene, geometry: ReturnType<typeof makeGeometry>) {
  RegisterThinInstanceMesh()
  const { box, paint } = geometry
  const solid = paint('walkway solid', '#ffffff')
  const blockAtlas = makeBlockAtlas(scene)
  attachBlockMaterial(solid, blockAtlas)
  const glow = paint('walkway glow', '#ffffff', 1)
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

  function tint(mesh: Mesh, hex: string, pat: BlockPattern = blockPattern(hex)) {
    const { r, g, b } = Color3.FromHexString(hex)
    const count = mesh.getTotalVertices()
    const colors = new Float32Array(count * 4)
    for (let i = 0; i < colors.length; i += 4) colors.set([r, g, b, 1], i)
    mesh.setVerticesData(VertexBuffer.ColorKind, colors)
    // Pattern id per vertex in UV2.u — UV2 survives Mesh.MergeMeshes, custom kinds do not.
    const uv2 = new Float32Array(count * 2)
    const index = patternIndex(pat)
    for (let i = 0; i < count; i++) uv2[i * 2] = index
    mesh.setVerticesData(VertexBuffer.UV2Kind, uv2)
    return mesh
  }
  const block = (hex: string, x: number, y: number, z: number, w: number, h: number, d: number, into = fillers, pat?: BlockPattern) => {
    const mesh = tint(box('walkway block', x, y, z, w, h, d, solid), hex, pat)
    into.push(mesh)
    return mesh
  }
  const centre = (r: Rect) => ({ x: (r.x0 + r.x1) / 2, z: (r.z0 + r.z1) / 2, hx: (r.x1 - r.x0) / 2, hz: (r.z1 - r.z0) / 2 })

  const wall = '#2c4555'
  const plaster = '#d9bc93'
  const sand = '#f6d8a3'
  const teal = '#587e78'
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
  const roofHalf = 9.9
  const roofSteps = 28
  const roofY = (x: number) => 6.8 + 3.5 * (1 - (x / roofHalf) ** 2)
  const glazing = paint('club glazing', '#85babb', 0.14)
  glazing.alpha = 0.46
  const glass: Mesh[] = []
  for (let i = 0; i < roofSteps; i++) {
    const dx = 2 * roofHalf / roofSteps
    const a = -roofHalf + i * dx
    const b = a + dx
    const x = (a + b) / 2
    const y = (roofY(a) + roofY(b)) / 2
    const angle = Math.atan2(roofY(b) - roofY(a), dx)
    const width = dx / Math.cos(angle) + 0.025
    block(i % 4 === 0 ? '#648785' : '#557877', x, y, 4.28, width, 0.23, 31.5).rotation.z = angle
    block(timber, x, y - 0.13, wallZ + 0.76, width, 0.31, 0.27).rotation.z = angle
    block(i % 2 ? '#d0a07b' : '#ce9c77', x, (y + 6.06) / 2, wallZ, dx + 0.015, y - 6.06, 0.19)
    if (i % 2 === 0) block('#b78866', x, (y + 6.06) / 2, wallZ + 0.105, 0.025, y - 6.14, 0.025)
  }
  for (const side of [-1, 1]) {
    // Minecraft arched-column stadium exterior + open parapet + rim-mounted floodlight towers.
    block('#dadad4', side * 9.37, 6.07, 4.3, 0.30, 1.45, 30.4)
    block('#e5ddcb', side * 9.52, 7.25, 4.3, 0.42, 0.36, 30.8)
    block('#eac786', side * 9.65, 7.52, 4.3, 0.24, 0.16, 30.8)
    for (let z = -8.5; z <= 17.8; z += 3.75) {
      block('#e5ddcb', side * 9.58, 3.65, z, 0.48, 7.3, 0.44)
      block('#dadad4', side * 9.72, 6.18, z + 1.875, 0.34, 0.65, 3.35)
      block('#dd7c65', side * 9.75, 4.55, z, 0.14, 0.36, 0.34)
    }
    // Rim-mounted Minecraft stadium floodlight towers along both exterior flanks (matching interior court).
    for (const fz of [-5.5, 4.5, 14.5]) {
      block('#284c53', side * 9.58, 8.65, fz, 0.28, 2.2, 0.28)
      block('#e5ddcb', side * 9.58, 9.85, fz, 0.34, 0.52, 2.1)
      block('#ffe8a6', side * 9.76, 9.85, fz, 0.08, 0.32, 1.86, lamps)
    }
    block(plaster, side * 8.55, 3.02, wallZ, 1.66, 6.04, 0.28)
    block(edge, side * 9.40, 3.36, wallZ + 0.11, 0.32, 6.72, 0.43)

    const glassLeft = doorHalf
    const glassRight = 7.72
    const module = (glassRight - glassLeft) / 4
    glass.push(box('glazed lobby', side * (glassLeft + glassRight) / 2, 3.23, wallZ + 0.087,
      glassRight - glassLeft, 5.68, 0.035, glazing))
    for (let i = 0; i <= 4; i++) {
      const x = side * (glassLeft + i * module)
      profile(x, 3.05, wallZ + 0.15, 0.10, 6.1, 0.16, 'y')
    }
    for (const y of [0.37, 2.72, 4.52, 6.05]) {
      profile(side * (glassLeft + glassRight) / 2, y, wallZ + 0.15, glassRight - glassLeft, 0.095, 0.16, 'x')
    }
    block(teal, side * (glassLeft + glassRight) / 2, 0.18, wallZ, glassRight - glassLeft, 0.36, 0.28)
    glass.push(box('open glazed door leaf', side * 1.28, 1.30, 18.5, 0.06, 2.6, 1.3, glazing))
    for (const z of [17.88, 19.12]) profile(side * 1.28, 1.30, z, 0.06, 2.6, 0.06, 'y')
    for (const y of [0.035, 2.565]) profile(side * 1.28, y, 18.5, 0.06, 0.07, 1.3, 'z')
    block(sand, side * 1.385, 1.35, wallZ + 0.06, 0.13, 2.7, 0.44)
  }
  glass.push(box('entrance transom', 0, 4.4, wallZ + 0.087, doorHalf * 2, 3.3, 0.035, glazing))
  profile(0, 6.09, wallZ + 0.15, 18.3, 0.21, 0.30, 'x')
  profile(0, 2.71, wallZ + 0.2, 2.92, 0.14, 0.36, 'x')
  block('#f0d27a', 0, 2.64, wallZ, 2.44, 0.035, 0.12, lamps)
  // The canopy has its own posts and front-facing sign.
  const entry = centre(roof)
  block(edge, entry.x, roofHeight, entry.z, entry.hx * 2, 0.18, entry.hz * 2)
  block(teal, entry.x, roofHeight + 0.12, entry.z, entry.hx * 2 + 0.08, 0.08, entry.hz * 2)
  block(timber, 0, roofHeight + 0.04, roof.z1, entry.hx * 2 + 0.13, 0.36, 0.22)
  for (let i = -9; i <= 9; i++) block(timber, i * 0.68, roofHeight - 0.15, entry.z, 0.072, 0.15, entry.hz * 2)
  signFrame(0, roofHeight + 0.28, roof.z1 + 0.12, 5.5, 0.70, 0.24)
  const sign = gymSign(scene, geometry, 'CLB Cầu lông Khu phố', '#ffe3a0', 0, roofHeight + 0.28, roof.z1 + 0.25, 5.26, 0.54)
  for (const post of scenery.posts) {
    const { x, z, hx } = centre(post)
    block(edge, x, roofHeight / 2, z, 0.28, roofHeight, 0.28)
    block('#d4a47c', x, 0.22, z, 2 * hx, 0.44, 2 * hx)
  }
  for (const z of [20.5, 22.22, 24]) block('#ffe5af', 0, roofHeight - 0.25, z, 2.4, 0.065, 0.08, lamps)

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
  const recordsSign = gymSign(scene, geometry, 'Bảng thành tích', '#f5d69c', records.x, 1.21, recordsFace, 1.62, 0.54)
  const replayFace = replay.bounds.z1 - 0.18
  signFrame(replay.x, 1.72, replayFace - 0.040, 2.28, 1.19, 0.074)
  const replaySign = gymSign(scene, geometry, 'Xem pha hay', '#b8d6c7', replay.x, 1.72, replayFace, 2.15, 0.99)

  // High-res 128x128 Sunset Resort pixel-art cobblestone/brick paving texture (NEAREST_SAMPLINGMODE, 1 draw call).
  const paverTex = makePlazaPaverTexture(scene, 10, 6)
  const paverMat = paint('sunset plaza pavers', '#ffffff')
  paverMat.diffuseTexture = paverTex
  paverMat.specularColor = Color3.Black()

  // The stone spine reaches the court gate. Plaza pavers use the crisp 128x128 pixel-art atlas.
  const plot = centre(plaza)
  block('#5c7840', plot.x, -0.141, plot.z, plot.hx * 2, 0.2, plot.hz * 2)
  block('#e3c19a', 0, -0.018, 14.52, 2.08, 0.032, 10.21)
  block('#d1ab85', 0, -0.015, 8.47, 2.08, 0.032, 1.9)
  for (const x of [-0.95, 0.95]) block('#e4b371', x, 0.001, 15.15, 0.035, 0.014, 8.95)
  block('#9e7258', 0, -0.045, 29.5, 33.6, 0.06, 20)
  const plazaFloor = CreateGround('sunset plaza pavers', { width: 33.4, height: 19.6 }, scene)
  plazaFloor.position.set(0, -0.001, 29.5)
  plazaFloor.material = paverMat
  plazaFloor.isPickable = false
  plazaFloor.freezeWorldMatrix()
  // Warm sunlit stone spine accents & planted grass island pads (merged into fillers = 0 extra draw calls).
  block('#cf9c74', 0, 0.002, 29.5, 3.6, 0.016, 19.4)
  for (const sx of [-6.4, 6.4]) {
    block('#4d6e38', sx, 0.003, 28.4, 7.2, 0.018, 5.4, fillers, 'grass')
    block('#688c46', sx, 0.014, 28.4, 6.6, 0.012, 4.8, fillers, 'grass')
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
  // Open railings keep the site edge legible from the camera; right railing opens onto the coastal lookout balcony.
  const leftRailX = -(plaza.x1 - 0.18)
  // Left railing splits around the city gate opening (z: 27.3..31.1) and its "KHU PHỐ" arch.
  for (const [z0, z1] of [[19.5, cityGate.z0], [cityGate.z1, 39.5]] as const) {
    const mid = (z0 + z1) / 2
    const length = z1 - z0
    block('#c9b48b', leftRailX, 0.30, mid, 0.35, 0.6, length)
    profile(leftRailX, 1.16, mid, 0.115, 0.11, length, 'z')
    for (let z = z0 + 0.5; z <= z1 - 0.4; z += 1.19) block(teal, leftRailX, 0.87, z, 0.12, 0.56, 0.10)
  }

  const rightRailX = plaza.x1 - 0.18
  // Right railing split around balcony opening (z: 27.4..34.6).
  block('#c9b48b', rightRailX, 0.30, 23.45, 0.35, 0.6, 7.9)
  profile(rightRailX, 1.16, 23.45, 0.115, 0.11, 7.9, 'z')
  for (let z = 19.95; z <= 27.1; z += 1.19) block(teal, rightRailX, 0.87, z, 0.12, 0.56, 0.10)
  block('#c9b48b', rightRailX, 0.30, 37.05, 0.35, 0.6, 4.9)
  profile(rightRailX, 1.16, 37.05, 0.115, 0.11, 4.9, 'z')
  for (let z = 34.8; z <= 39.2; z += 1.19) block(teal, rightRailX, 0.87, z, 0.12, 0.56, 0.10)

  // Coastal lookout balcony extending out over the ocean on the right side (x: 16.8..21.8, z: 27.4..34.6).
  block('#c49368', 19.3, -0.025, 31.0, 5.2, 0.14, 7.4)
  for (let i = 0; i < 6; i++) {
    block(i % 2 ? '#b6835a' : '#cfa074', 17.15 + i * 0.84, 0.05, 31.0, 0.78, 0.024, 7.2)
  }
  for (const pz of [27.6, 31.0, 34.4]) {
    block('#8c6b51', 21.65, -0.58, pz, 0.36, 1.1, 0.36)
  }
  // Outer balcony railings (east edge x=21.82 + north/south edges z=27.3 / 34.7).
  block('#c9b48b', 21.82, 0.32, 31.0, 0.30, 0.64, 7.4)
  profile(21.82, 1.16, 31.0, 0.11, 0.11, 7.4, 'z')
  for (let z = 27.6; z <= 34.5; z += 1.12) block(teal, 21.82, 0.87, z, 0.11, 0.56, 0.10)
  for (const bz of [27.3, 34.7]) {
    block('#c9b48b', 19.3, 0.32, bz, 5.2, 0.64, 0.30)
    profile(19.3, 1.16, bz, 5.2, 0.11, 0.11, 'x')
    for (let x = 17.4; x <= 21.3; x += 1.2) block(teal, x, 0.87, bz, 0.10, 0.56, 0.11)
  }
  // Cute voxel lookout telescope mounted on the balcony edge facing the ocean & mountains.
  block('#284c53', 21.25, 0.62, 31.0, 0.14, 1.24, 0.14)
  block('#e5ddcb', 21.32, 1.26, 31.0, 0.52, 0.16, 0.18)
  block('#5eb0ad', 21.58, 1.26, 31.0, 0.06, 0.14, 0.14)

  // Sunset Resort coastal peninsula seawall, animated pixel-ripple ocean with white foam,
  // multi-layer glowing voxel sun + animated shimmer path, and asymmetric multi-layer mountains.
  block('#d6c6b2', 0, -0.42, 14.0, 36.2, 0.56, 54.0)
  block('#4f7842', -20.5, -0.34, 14.5, 5.2, 0.36, 53.0)
  block('#4f7842', 20.5, -0.34, 8.0, 5.2, 0.36, 38.0)

  // Animated pixel-art deep sunset ocean surface (1 draw call).
  const oceanRipples = makeOceanRippleTexture(scene, 34, 30)
  const oceanMat = paint('sunset ocean surface', '#ffffff')
  oceanMat.diffuseTexture = oceanRipples.texture
  oceanMat.specularColor = Color3.Black()
  const oceanMesh = CreateGround('sunset ocean surface', { width: 340, height: 300 }, scene)
  oceanMesh.position.set(0, -0.74, 18)
  oceanMesh.material = oceanMat
  oceanMesh.isPickable = false
  oceanMesh.freezeWorldMatrix()

  // Crisp stepped white voxel sea foam hugging the seawall perimeter & balcony pilings.
  block('#dff4f8', 18.45, -0.65, 14.3, 0.72, 0.05, 55.2)
  block('#b6e1eb', 19.12, -0.68, 14.3, 0.58, 0.04, 54.6)
  block('#dff4f8', -18.45, -0.65, 14.3, 0.72, 0.05, 55.2)
  block('#b6e1eb', -19.12, -0.68, 14.3, 0.58, 0.04, 54.6)
  block('#dff4f8', 0, -0.65, -13.35, 37.6, 0.05, 0.72)
  block('#dff4f8', 0, -0.65, 41.3, 37.6, 0.05, 0.72)
  block('#dff4f8', 21.85, -0.64, 31.0, 0.55, 0.05, 7.9)

  // Glowing square voxel sun low on the coastal horizon with multi-layer orange-gold halo (1 draw call, no fog).
  const sunGlowMat = paint('sunset voxel sun', '#ffffff', 1)
  sunGlowMat.disableLighting = true
  sunGlowMat.fogEnabled = false
  const sunParts: Mesh[] = [
    tint(box('sun core', -40, 11.4, 112, 10.5, 10.5, 2.0, sunGlowMat), '#fff9cc'),
    tint(box('sun inner halo', -40, 11.4, 113.4, 15.2, 15.2, 1.4, sunGlowMat), '#ffd066'),
    tint(box('sun outer halo', -40, 11.4, 114.8, 21.5, 21.5, 1.0, sunGlowMat), '#ff8f45'),
  ]
  const sunMesh = Mesh.MergeMeshes(sunParts, true, true)!
  sunMesh.name = 'sunset voxel sun'
  sunMesh.material = sunGlowMat
  sunMesh.isPickable = false
  sunMesh.freezeWorldMatrix()

  // Widening animated golden-orange sun shimmer path across the ocean toward the peninsula (1 draw call).
  const shimmerMat = paint('sunset ocean shimmer', '#ffb04a', 1)
  shimmerMat.disableLighting = true
  shimmerMat.emissiveColor = Color3.FromHexString('#ffb04a')
  const shimmerCoreMat = paint('sunset ocean shimmer core', '#fff0a8', 1)
  shimmerCoreMat.disableLighting = true
  shimmerCoreMat.emissiveColor = Color3.FromHexString('#fff3b8')
  const shimmerParts: Mesh[] = []
  const shimmerCoreParts: Mesh[] = []
  for (let i = 0; i < 28; i++) {
    const t = i / 27
    const sz = 106 - t * 58
    const sx = -40 + t * 32 + Math.sin(i * 2.1) * 1.9
    // Widens as it approaches the shore like sunlight dancing on waves
    const sw = 3.0 + t * 9
    const depth = 1.6 + (i % 3) * 0.5
    shimmerParts.push(tint(box('ocean shimmer bar', sx, -0.66, sz, sw, 0.04, depth, shimmerMat), '#ffb04a'))
    // Narrow bright core broken into short segments with gaps for a sparkle look.
    const cw = sw * 0.35
    const segments = 2 + (i % 2)
    const segW = (cw / segments) * 0.62
    for (let s = 0; s < segments; s++) {
      const offset = -cw / 2 + (s + 0.5) * (cw / segments)
      shimmerCoreParts.push(tint(box('ocean shimmer core', sx + offset, -0.65, sz, segW, 0.04, depth * 0.6, shimmerCoreMat), '#fff0a8'))
    }
  }
  const shimmerMesh = Mesh.MergeMeshes(shimmerParts, true, true)!
  shimmerMesh.name = 'sunset ocean shimmer'
  shimmerMesh.material = shimmerMat
  shimmerMesh.isPickable = false
  shimmerMesh.freezeWorldMatrix()
  const shimmerCoreMesh = Mesh.MergeMeshes(shimmerCoreParts, true, true)!
  shimmerCoreMesh.name = 'sunset ocean shimmer core'
  shimmerCoreMesh.material = shimmerCoreMat
  shimmerCoreMesh.isPickable = false
  shimmerCoreMesh.freezeWorldMatrix()

  // Multi-layer asymmetric stepped coastal voxel mountain ranges (distant hazy mauve + mid-ground shaded/sunlit + green foothills).
  const backdropParts: Mesh[] = []
  const distantRidges: readonly [number, number, number, number][] = [
    [-48, -96, 56, 22], [8, -104, 62, 25], [88, -74, 48, 20], [-88, -42, 46, 19], [96, 14, 52, 22],
  ]
  for (const [rx, rz, rw, rh] of distantRidges) {
    block('#b97892', rx, rh * 0.25 - 0.8, rz, rw, rh * 0.50, rw * 0.55, backdropParts)
    block('#d08a96', rx - rw * 0.12, rh * 0.62 - 0.8, rz, rw * 0.56, rh * 0.36, rw * 0.42, backdropParts)
    block('#e7a3a0', rx + rw * 0.14, rh * 0.54 - 0.8, rz, rw * 0.38, rh * 0.28, rw * 0.35, backdropParts)
  }
  const mountainPeaks: readonly [number, number, number, number, number][] = [
    [66, 20, 28, 16, 1], [74, 40, 32, 20, -1], [62, -14, 28, 15, 1],
    [-64, 24, 30, 17, -1], [-72, 2, 28, 15, 1], [-60, -24, 26, 13, -1],
    [-26, -78, 34, 19, 1], [14, -84, 38, 22, -1], [72, -52, 30, 16, 1],
  ]
  for (const [mx, mz, baseW, rawPeakH, lean] of mountainPeaks) {
    // The three largest central peaks (mapping beyond world z 88 after the 180° rotation) rise taller.
    const peakH = rawPeakH * (mz <= -52 ? 1.35 : 1)
    // Dark green stepped coastal foothills
    block('#3b6a4a', mx, 1.4, mz, baseW * 1.08, 3.2, baseW * 0.92, backdropParts)
    block('#4d7d52', mx + lean * baseW * 0.12, 3.2, mz, baseW * 0.78, 2.2, baseW * 0.72, backdropParts)
    // Cool violet shaded mountain body
    block('#6b5a8c', mx - lean * baseW * 0.08, peakH * 0.38 - 0.5, mz, baseW * 0.76, peakH * 0.42, baseW * 0.68, backdropParts)
    block('#7f689c', mx - lean * baseW * 0.14, peakH * 0.66 - 0.5, mz, baseW * 0.46, peakH * 0.32, baseW * 0.44, backdropParts)
    // Warm coral-orange sunlit flank & asymmetric summit shoulder
    block('#f0a07e', mx + lean * baseW * 0.18, peakH * 0.52 - 0.5, mz - 0.6, baseW * 0.44, peakH * 0.36, baseW * 0.48, backdropParts)
    block('#ffc493', mx + lean * baseW * 0.06, peakH * 0.86 - 0.5, mz, baseW * 0.24, peakH * 0.20, baseW * 0.24, backdropParts)
    // Two extra narrowing summit tiers so silhouettes read as pointed stepped peaks.
    block('#7f689c', mx - lean * baseW * 0.10, peakH * 1.00 - 0.5, mz, baseW * 0.15, peakH * 0.13, baseW * 0.15, backdropParts)
    block('#ffc493', mx + lean * baseW * 0.02, peakH * 1.10 - 0.5, mz, baseW * 0.08, peakH * 0.08, baseW * 0.08, backdropParts)
  }
  for (const part of backdropParts) {
    const count = part.getTotalVertices()
    const uv2 = new Float32Array(count * 2)
    for (let i = 0; i < count; i++) uv2[i * 2] = patternIndex('stone')
    part.setVerticesData(VertexBuffer.UV2Kind, uv2)
  }
  const backdropMesh = Mesh.MergeMeshes(backdropParts, true)!
  backdropMesh.name = 'sea side mountain backdrop'
  backdropMesh.material = solid
  backdropMesh.isPickable = false
  backdropMesh.rotation.y = Math.PI
  backdropMesh.position.z = 36
  backdropMesh.freezeWorldMatrix()

  for (const aisle of sideAisles) {
    const side = Math.sign(aisle.x0)
    const railX = side * (plaza.x1 - 0.18)
    const depth = plaza.z0 - aisle.z0 + 0.4
    const z = plaza.z0 - depth / 2
    const pathX = side * ((Math.abs(railX) + 9.6) / 2)
    const width = Math.abs(railX) - 9.6
    block('#b49178', pathX, -0.045, z, width, 0.06, depth)
    block('#d9b098', pathX, -0.018, z, width, 0.032, depth)
    block('#c9b48b', railX, 0.30, z, 0.35, 0.6, depth)
    profile(railX, 1.16, z, 0.115, 0.11, depth, 'z')
    for (let postZ = aisle.z0; postZ < plaza.z0; postZ += 1.19) {
      block(teal, railX, 0.87, postZ, 0.12, 0.56, 0.10)
    }
    block('#c9b48b', pathX, 0.3, aisle.z0 - 0.4, width, 0.6, 0.2)
    profile(pathX, 1.16, aisle.z0 - 0.4, width, 0.11, 0.115, 'x')
    for (let x = 9.7; x < Math.abs(railX); x += 1.19) {
      block(teal, side * x, 0.87, aisle.z0 - 0.4, 0.10, 0.56, 0.12)
    }
  }
  const railZ = plaza.z1 - 0.18
  block('#d5b990', 0, 0.31, railZ, 34, 0.62, 0.35)
  profile(0, 1.20, railZ, 34, 0.11, 0.11, 'x')
  for (let i = -20; i <= 20; i++) {
    const pier = i % 5 === 0
    block(pier ? '#c7a780' : teal, i * 0.87, pier ? 0.69 : 0.91, railZ,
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
    (hex, x, y, z, w, h, d, into, pat) => block(hex, x, y, z, w, h, d, into, pat))

  // Foyer furniture.
  for (const column of scenery.columns) {
    const { x, z } = centre(column)
    block(wall, x, 4.3, z, 0.52, 8.6, 0.52)
    block('#192c3a', x, 0.25, z, 0.62, 0.5, 0.62)
    block('#9bbd45', x, 1.15, z, 0.56, 0.14, 0.56)
  }
  for (const bench of scenery.benches) {
    const { x, z, hx, hz } = centre(bench)
    const outside = z > wallZ
    const seat = outside ? '#b77252' : '#526a76'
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

  // Seaside terrace badminton court on the plaza's ocean side: painted surface (walkable),
  // line-mesh net, stepped hedges, cube lanterns, racket stand, chalkboard and striped-awning carts.
  block('#2f7a58', 0, 0.004, 36.3, 10.8, 0.008, 5.2, fillers, 'plain')
  block('#3f9a6b', 0, 0.008, 36.3, 10.18, 0.008, 4.64, fillers, 'plain')
  for (const dz of [-2.32, 2.32, -1.97, 1.97]) block('#eef6ea', 0, 0.014, 36.3 + dz, 10.18, 0.008, 0.04, fillers, 'plain')
  for (const dx of [-5.09, 5.09, -4.51, 4.51, -1.5, 1.5]) block('#eef6ea', dx, 0.014, 36.3, 0.04, 0.008, 4.64, fillers, 'plain')
  for (const side of [-1, 1]) block('#eef6ea', side * 3.295, 0.014, 36.3, 3.59, 0.008, 0.04, fillers, 'plain')

  // Net along z at x=0: teal posts, white tape, line-system mesh.
  for (const side of [-1, 1]) block('#1f6f6a', 0, 0.78, 36.3 + side * 2.45, 0.09, 1.56, 0.09)
  block('#f2f4ee', 0, 1.53, 36.3, 0.05, 0.05, 4.9)
  const terraceNetLines: Vector3[][] = []
  for (let i = 0; i <= 24; i++) {
    const z = 33.86 + i * (4.88 / 24)
    terraceNetLines.push([vector(0, 0.78, z), vector(0, 1.52, z)])
  }
  for (let i = 0; i < 6; i++) {
    const y = 0.78 + i * (0.74 / 5)
    terraceNetLines.push([vector(0, y, 33.86), vector(0, y, 38.74)])
  }
  const terraceNet = CreateLineSystem('terrace net', { lines: terraceNetLines }, scene)
  terraceNet.color = Color3.FromHexString('#f2f4ee')
  terraceNet.alpha = 0.6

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

  // Hanging lanterns + chains under the coastal hero tree canopies (offset toward the plaza).
  for (const [hx2, hz2] of [[-12.35, 29.77], [13.22, 24.72]] as const) {
    block('#3d322c', hx2, 3.30, hz2, 0.035, 0.5, 0.035)
  }

  // Dark-wood signboard on both faces of the badminton gate top crossbeam:
  // two voxel racket heads with string grids flanking a white voxel shuttlecock.
  // Own batch: the gate has no procedural fallback, so the sign only appears once the GLB is placed.
  const gateSignParts: Mesh[] = []
  const signBlock = (hex: string, x: number, y: number, z: number, w: number, h: number, d: number) => {
    const mesh = tint(box('gate sign block', x, y, z, w, h, d, solid), hex)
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
    { x: 13.22, z: 24.72, y: 2.95, post: false },
    // Coastal lookout balcony rail corners
    { x: 21.82, z: 27.6, y: 1.52, post: false },
    { x: 21.82, z: 34.4, y: 1.52, post: false },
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
  const skyDome = makeSunsetSkyDome(scene, 175, 0, 12)

  function setLanternGlow(nightFactor: number) {
    const glowAmount = lanternGlowLevel(nightFactor)
    Color3.LerpToRef(sunsetLanternColor, nightLanternColor, glowAmount, lanternMaterial.emissiveColor)
    lanternMaterial.emissiveColor.scaleInPlace(0.95 + glowAmount * 0.55)
    skyDome.setNight(nightFactor)
    if (glbLanternMeshes.length) boostLanternMaterials(glbLanternMeshes, nightFactor)
  }
  setLanternGlow(0)

  const merge = (parts: Mesh[], material: Mesh['material']) => {
    const mesh = Mesh.MergeMeshes(parts, true)!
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
  const gateSignMesh = merge(gateSignParts, solid)
  gateSignMesh.name = 'gate sign'
  const lampsMerged = merge(lamps, glow)
  const fillersMerged = merge(fillers, solid)
  const villageWindowsMerged = merge(courtyard.villageWindows, courtyard.villageWindows[0].material)
  const cityWindowsMerged = merge(city.windows, glow)
  const rendered: Mesh[] = [
    skyDome.mesh, plazaFloor, oceanMesh, sunMesh, shimmerMesh, shimmerCoreMesh, backdropMesh, terraceNet,
    fillersMerged, lampsMerged, gateSignMesh,
    villageWindowsMerged, city.ground, cityWindowsMerged, ...city.signs, ...city.extra,
    lanternMesh, sign, recordsSign, replaySign, ...glass, ...courtyard.signs,
    merge(courtyard.cloudBottoms, courtyard.cloudBottoms[0].material),
    merge(courtyard.cloudRims, courtyard.cloudRims[0].material),
    merge(courtyard.cloudTops, courtyard.cloudTops[0].material),
  ]
  // Clouds drift: unfreeze and register the three merges for the hot-path stepper.
  const cloudMeshes = rendered.slice(-3)
  for (const cloud of cloudMeshes) {
    cloud.unfreezeWorldMatrix()
    fxClouds.push(cloud)
  }

  // Selective sunset bloom: only lanterns, the voxel sun, the shimmer path, village windows and lamps glow.
  const glowLayer = new GlowLayer('lobby sunset glow', scene, { mainTextureRatio: 0.35, blurKernelSize: 40 })
  glowLayer.intensity = 0.55
  for (const mesh of [lanternMesh, sunMesh, shimmerMesh, shimmerCoreMesh, villageWindowsMerged, cityWindowsMerged]) {
    glowLayer.addIncludedOnlyMesh(mesh)
  }
  // Per-mesh bloom strength: the sun and shimmer must not blow out into white discs.
  const glowFactors = new Map<AbstractMesh, number>([
    [sunMesh, 0.3],
    [shimmerMesh, 0.55],
    [shimmerCoreMesh, 0.8],
    [lanternMesh, 1.0],
    [villageWindowsMerged, 0.8],
    [cityWindowsMerged, 0.75],
  ])
  const glowWhite = Color3.White()
  glowLayer.customEmissiveColorSelector = (mesh, _subMesh, material, result) => {
    const factor = glowFactors.get(mesh) ?? 1
    const emissive = (material as { emissiveColor?: Color3 } | null)?.emissiveColor ?? glowWhite
    result.set(emissive.r * factor, emissive.g * factor, emissive.b * factor, 1)
  }

  // Warm sunset grade: gentle contrast lift + soft violet vignette (set once, never per frame).
  scene.imageProcessingConfiguration.contrast = 1.08
  scene.imageProcessingConfiguration.vignetteEnabled = true
  scene.imageProcessingConfiguration.vignetteWeight = 1.4
  scene.imageProcessingConfiguration.vignetteColor = new Color4(0.22, 0.08, 0.12, 0)
  const lite: Mesh[] = []

  // Three stepped Minecraft voxel tree shapes, each one mesh drawn once for all its instances.
  function shape(name: string, parts: ([Mesh, string] | [Mesh, string, BlockPattern])[]) {
    for (const [mesh, hex, pat] of parts) tint(mesh, hex, pat)
    const mesh = Mesh.MergeMeshes(parts.map(([part]) => part), true)!
    mesh.name = name
    mesh.material = solid
    mesh.isPickable = false
    return mesh
  }
  const vBox = (x: number, y: number, z: number, w: number, h: number, d: number) =>
    box('voxel foliage', x, y, z, w, h, d, solid)
  const shapes = {
    round: shape('round tree', [
      [vBox(0, 1.25, 0, 0.36, 2.5, 0.36), '#6b4531', 'log'],
      [vBox(0, 2.18, 0, 2.32, 0.52, 2.32), '#375c32'],
      [vBox(0, 2.66, 0, 2.15, 0.64, 2.15), '#558241'],
      [vBox(-0.18, 3.16, 0.12, 1.65, 0.62, 1.65), '#759e48'],
      [vBox(0.18, 3.60, -0.10, 1.04, 0.48, 1.04), '#9eb856'],
    ]),
    conifer: shape('conifer', [
      [vBox(0, 0.45, 0, 0.28, 0.9, 0.28), '#4f3526', 'log'],
      [vBox(0, 1.25, 0, 1.92, 0.56, 1.92), '#214d36'],
      [vBox(0, 1.72, 0, 1.68, 0.52, 1.68), '#2d6644'],
      [vBox(0, 2.24, 0, 1.36, 0.64, 1.36), '#3b7b4e'],
      [vBox(0, 2.94, 0, 0.90, 0.68, 0.90), '#519156'],
      [vBox(0, 3.54, 0, 0.46, 0.52, 0.46), '#7aa654'],
    ]),
    slender: shape('slender tree', [
      [vBox(0, 0.4, 0, 0.26, 0.8, 0.26), '#4f3526', 'log'],
      [vBox(0, 1.55, 0, 1.12, 1.25, 1.12), '#2c5b37'],
      [vBox(0, 2.55, 0, 1.02, 1.15, 1.02), '#457d44'],
      [vBox(0, 3.58, 0, 0.80, 1.05, 0.80), '#62944c'],
      [vBox(0, 4.40, 0, 0.50, 0.62, 0.50), '#89ad54'],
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

  // Warm-cool sunset HemisphericLight + low-angle golden-orange DirectionalLight from the horizon sun.
  const sun = new HemisphericLight('courtyard sun bounce', vector(0.25, 0.85, -0.45), scene)
  sun.intensity = 0.6
  sun.diffuse = Color3.FromHexString('#c7bdf0')
  sun.groundColor = Color3.FromHexString('#5a3a34')
  // Key light comes from the sea-side sun so shadows stretch back toward the camera.
  const sunsetKey = new DirectionalLight('courtyard sunset key', vector(0.42, -0.36, -0.83), scene)
  sunsetKey.intensity = 2.4
  sunsetKey.diffuse = Color3.FromHexString('#ffb064')
  const outdoorLit = [...rendered, ...Object.values(stallModules).flatMap((modules) => modules.flatMap((module) => module.fallback))]
  sun.includedOnlyMeshes = outdoorLit
  sunsetKey.includedOnlyMeshes = outdoorLit
  // The hall's own lights also reached the plaza and clipped it to flat colour, hiding every shadow.
  const hallLights = scene.lights.filter((light) => light !== sun && light !== sunsetKey)
  for (const light of hallLights) light.excludedMeshes = outdoorLit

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
  for (const tree of scenery.trees.slice(0, 10)) blobs.push({ x: tree.x, z: tree.z, scale: Array(3).fill(radius[tree.kind] * tree.size) })
  for (const rect of [...scenery.benches, ...scenery.chairs, stalls.juice.bounds, stalls.strings.bounds]) {
    const { x, z, hx, hz } = centre(rect)
    blobs.push({ x, z, scale: [hx + 0.35, 1, hz + 0.35] })
  }
  for (const rect of [...scenery.columns, ...scenery.posts]) {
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
    ...lanternSpots.map(({ x, z }) => ({ x, z, y: 0.018, scale: [2.8, 1, 2.8] })),
    { x: -1.4, z: 26.6, y: 0.018, scale: [1.85, 1, 1.85] },
    { x: 1.4, z: 26.6, y: 0.018, scale: [1.85, 1, 1.85] },
  ]
  rendered.push(place(quad('lantern honey glow pools', radial('lantern honey glow', '255,170,60', 0.5), true), lanternGlowSpots))

  // 6 tiny voxel butterflies fluttering around the flower beds — 1 draw call via thinInstances.
  const butterflyMesh = shape('walkway voxel butterflies', [
    [vBox(0, 0, 0, 0.04, 0.03, 0.11), '#2a2a30'],
    [vBox(-0.07, 0.015, 0, 0.11, 0.02, 0.09), '#ffe47a'],
    [vBox(0.07, 0.015, 0, 0.11, 0.02, 0.09), '#ffe47a'],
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
  function updateButterflies(now: number) {
    for (let i = 0; i < butterflyAnchors.length; i++) {
      const anchor = butterflyAnchors[i]
      const { dx, dy, dz, yaw, flap } = butterflyOffset(anchor.seed, now)
      Quaternion.FromEulerAnglesToRef(flap * 0.25, yaw, flap * 0.35, bfQuat)
      Matrix.ComposeToRef(bfScale, bfQuat, bfPos.set(anchor.x + dx, 0.24 + dy, anchor.z + dz), bfMat)
      bfMat.copyToArray(butterflyMatrices, i * 16)
    }
    butterflyMesh.thinInstanceSetBuffer('matrix', butterflyMatrices, 16, false)
  }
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
        boat.position.set(x, -0.72 + Math.sin(now * 0.002 + i * 1.3) * 0.08, b.z)
        boat.rotation.set(Math.sin(now * 0.0016 + i) * 0.04, b.speed > 0 ? Math.PI / 2 : -Math.PI / 2, Math.cos(now * 0.0013 + i) * 0.03)
        boat.scaling.setAll(b.scale)
      }
      return
    }
    for (let i = 0; i < boatRoutes.length; i++) {
      const b = boatRoutes[i]
      const x = sailboatX(b.baseX, b.speed, now, 40)
      Quaternion.FromEulerAnglesToRef(Math.sin(now * 0.0016 + i) * 0.04, b.speed > 0 ? 0 : Math.PI, 0, boatQuat)
      Matrix.ComposeToRef(boatScale.setAll(b.scale), boatQuat, boatPos.set(x, -0.72, b.z), boatMat)
      boatMat.copyToArray(boatMatrices, i * 16)
    }
    sailboatMesh.thinInstanceSetBuffer('matrix', boatMatrices, 16, false)
  }
  updateCoastalBoats(0)
  rendered.push(sailboatMesh)

  // 5 voxel seabirds circling gently above the stadium roof & coastline — 1 draw call via thinInstances.
  const birdMesh = shape('walkway voxel birds', [
    [vBox(0, 0, 0, 0.16, 0.12, 0.38), '#f7fafc'],
    [vBox(-0.34, 0.04, 0, 0.52, 0.06, 0.18), '#e6f0f5'],
    [vBox(0.34, 0.04, 0, 0.52, 0.06, 0.18), '#e6f0f5'],
    [vBox(0, 0, -0.22, 0.08, 0.06, 0.10), '#f2a649'],
  ])
  const birdCount = 5
  const birdMatrices = new Float32Array(birdCount * 16)
  function updateBirds(now: number) {
    for (let i = 0; i < birdCount; i++) {
      const { x, y, z, yaw, flap } = birdOffset(i, now)
      Quaternion.FromEulerAnglesToRef(flap * 0.18, yaw, flap * 0.35, boatQuat)
      Matrix.ComposeToRef(boatScale.setAll(1), boatQuat, boatPos.set(x, y, z), boatMat)
      boatMat.copyToArray(birdMatrices, i * 16)
    }
    birdMesh.thinInstanceSetBuffer('matrix', birdMatrices, 16, false)
  }
  updateBirds(0)
  lite.push(birdMesh)

  // Club voxel duck visitors: two stop in front of the Juice & Stringing stalls and bob rhythmically.
  const visitors: (VisitorPath & { scale: number; colors: readonly [string, string] })[] = [
    { x: -5.3, z: 26.8, dx: stalls.juice.x + 5.3, dz: stalls.juice.z - 26.8, pause: 2.6, faceHeading: 0, scale: 0.74, pace: 0.9, colors: ['#e1b677', '#f6dcad'] },
    { x: 5.8, z: 26.2, dx: stalls.strings.x - 5.8, dz: stalls.strings.z - 26.2, pause: 2.8, faceHeading: 0, scale: 0.86, pace: 0.82, colors: ['#89a994', '#c6d9ae'] },
    { x: -12.0, z: 28.0, dx: 0, dz: 4.2, pause: 1.2, scale: 0.94, pace: 0.89, colors: ['#bb8167', '#ffccb1'] },
  ]
  const visitorNodes = visitors.map(({ colors, scale, ...path }) => {
    const root = new TransformNode('club visitor', scene)
    root.scaling.setAll(scale)
    const duck = makeDuck(scene, geometry, root, [colors[0], colors[1]])
    return { root, duck, path }
  })
  let lastVisitorFrame = 0
  function animateVisitors(now: number, moving = true) {
    stepShaderFx(now, moving && !reduced && fxState.waving)
    if (moving && now - lastVisitorFrame < 50) return false
    lastVisitorFrame = now
    visitorNodes.forEach(({ root, duck, path }, index) => {
      const pose = visitorStateAt(now, path, index, moving)
      root.rotation.y = pose.heading
      root.position.set(pose.x, 0, pose.z)
      duck.walk(pose.stride, pose.moving, pose.bounceY)
    })
    if (moving) {
      oceanRipples.update(now)
      const sparkle = 0.82 + 0.22 * Math.sin(now * 0.0032)
      shimmerMat.emissiveColor.set(1.0 * sparkle, 0.69 * sparkle, 0.29 * sparkle)
      const coreSparkle = 0.86 + 0.30 * Math.sin(now * 0.0041 + 1.7)
      shimmerCoreMat.emissiveColor.set(1.0 * coreSparkle, 0.94 * coreSparkle, 0.66 * coreSparkle)
      updateButterflies(now)
      updateCoastalBoats(now)
      updateBirds(now)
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
  sunsetKey.position.set(-19, 16, 69)
  sunsetKey.orthoLeft = -26
  sunsetKey.orthoRight = 26
  sunsetKey.orthoTop = 30
  sunsetKey.orthoBottom = -24
  sunsetKey.shadowMinZ = 1
  sunsetKey.shadowMaxZ = 130
  shadowGen.addShadowCaster(fillersMerged, false)
  shadowGen.addShadowCaster(shapes.round, false)
  shadowGen.addShadowCaster(shapes.conifer, false)
  shadowGen.addShadowCaster(shapes.slender, false)
  shadowGen.addShadowCaster(gateSignMesh, false)
  for (const { root } of visitorNodes) for (const mesh of root.getChildMeshes()) shadowGen.addShadowCaster(mesh, false)
  plazaFloor.receiveShadows = true
  fillersMerged.receiveShadows = true
  shadowGen.getShadowMap()?.renderList?.push(lanternMesh)

  // Mirror sea: planar reflection of sky, sun, mountains, clouds and boats + scrolling bump waves.
  const oceanMirror = new MirrorTexture('sunset ocean mirror', { ratio: 0.25 }, scene)
  oceanMirror.mirrorPlane = new Plane(0, -1, 0, -0.74)
  oceanMirror.renderList = [skyDome.mesh, sunMesh, shimmerMesh, shimmerCoreMesh, backdropMesh, sailboatMesh, ...cloudMeshes]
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
  const oceanFresnel = new FresnelParameters()
  oceanFresnel.bias = 0.35
  oceanFresnel.power = 1.6
  oceanMat.reflectionFresnelParameters = oceanFresnel

  // Sun god rays through the plaza air, using the voxel sun as the emission source.
  const godRays = new VolumetricLightScatteringPostProcess('sunset god rays', { postProcessRatio: 1, passRatio: 0.25 }, scene.activeCamera, sunMesh, 50)
  godRays.exposure = 0.22
  godRays.decay = 0.95
  godRays.weight = 0.5
  godRays.density = 0.9
  let godRaysAttached = true

  // Warm sunset grade: gentle saturation lift, warm highlights, cool violet shadows.
  const gradeCurves = new ColorCurves()
  gradeCurves.globalSaturation = 18
  gradeCurves.highlightsSaturation = 12
  gradeCurves.shadowsHue = 280
  gradeCurves.shadowsSaturation = 22
  scene.imageProcessingConfiguration.toneMappingType = ImageProcessingConfiguration.TONEMAPPING_ACES
  scene.imageProcessingConfiguration.colorCurvesEnabled = true
  scene.imageProcessingConfiguration.colorCurves = gradeCurves

  let hasCoastalTrees = false
  let hasVoxelFlowers = false
  let hasGlbBoats = false
  let enabled = false
  let reduced = false
  const fxState = { bloom: false, godRays: false, reflections: false, shadows: false, waving: false }
  let hasGate = false
  let outsideNow = true
  const OUTDOOR_EXPOSURE = 1.4
  function apply() {
    const outdoorGrade = enabled && outsideNow
    scene.imageProcessingConfiguration.toneMappingEnabled = outdoorGrade
    scene.imageProcessingConfiguration.exposure = outdoorGrade ? OUTDOOR_EXPOSURE : 1.05
    const motion = fxState.waving && !reduced
    fxUniforms.wave = motion ? 1 : 0
    glowLayer.isEnabled = fxState.bloom && enabled && !reduced
    const shadowsOn = fxState.shadows && enabled
    if (sunsetKey.shadowEnabled !== shadowsOn) {
      sunsetKey.shadowEnabled = shadowsOn
      // Materials keep the shadow sampler until their light defines are rebuilt (GL sampler mismatch otherwise).
      scene.markAllMaterialsAsDirty(Constants.MATERIAL_LightDirtyFlag)
    }
    oceanMat.reflectionTexture = fxState.reflections && enabled ? oceanMirror : null
    const wantRays = fxState.godRays && enabled && !reduced && outsideNow
    if (wantRays && !godRaysAttached && scene.activeCamera) {
      scene.activeCamera.attachPostProcess(godRays)
      godRaysAttached = true
    } else if (!wantRays && godRaysAttached && scene.activeCamera) {
      scene.activeCamera.detachPostProcess(godRays)
      godRaysAttached = false
    }
    for (const mesh of rendered) mesh.setEnabled(enabled)
    gateSignMesh.setEnabled(enabled && hasGate)
    entryFallback.setEnabled(enabled)
    shapes.round.setEnabled(enabled && !hasCoastalTrees)
    for (const flower of flowerMeshes) flower.setEnabled(enabled && !hasVoxelFlowers)
    sailboatMesh.setEnabled(enabled && !hasGlbBoats)
    props.setEnabled(enabled)
    courtyard.demo.setEnabled(enabled)
    sun.setEnabled(enabled)
    sunsetKey.setEnabled(enabled)
    for (const { root } of visitorNodes) root.setEnabled(enabled)
    if (reduced) animateVisitors(0, false)
    for (const mesh of lite) mesh.setEnabled(enabled && !reduced)
    blobShadowMesh.setEnabled(enabled && !reduced && !fxState.shadows)
    leafShadowMesh.setEnabled(enabled && !reduced && !fxState.shadows)
  }
  function relight() {
    const loaded = props.getChildMeshes()
    const lit = [...outdoorLit, ...loaded]
    sun.includedOnlyMeshes = lit
    sunsetKey.includedOnlyMeshes = lit
    for (const light of hallLights) light.excludedMeshes = lit
    const renderList = shadowGen.getShadowMap()?.renderList
    for (const mesh of loaded) {
      mesh.receiveShadows = true
      if (renderList && !renderList.includes(mesh)) shadowGen.addShadowCaster(mesh, false)
    }
  }
  apply()
  return {
    stringAt: courtyard.stringAt,
    animateVisitors,
    setLanternGlow,
    startRace: city.startRace,
    boostRace: city.boostRace,
    async loadDecorations() {
      const { loadClubProps, loadSunsetSailboats } = await import('./clubProps')
      if (scene.isDisposed) return
      await Promise.allSettled([
        loadClubProps(scene, props, {
          onGate: () => { hasGate = true; apply() },
          replaceTrees: () => { hasCoastalTrees = true },
          replaceFlowerBeds: () => { hasVoxelFlowers = true },
          onLanternMeshes: (meshes) => {
            glbLanternMeshes = meshes
            boostLanternMaterials(meshes, 0)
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
        await loadEntryModules(scene, Array.from(entryModules.values()), onLoaded, props, [sun, sunsetKey])
        if (!scene.isDisposed) relight()
      }
    },
    async loadStall(stall: Stall, onLoaded: () => void) {
      const { loadEntryModules } = await import('./entryModuleModels')
      if (!scene.isDisposed) {
        await loadEntryModules(scene, stallModules[stall], onLoaded, props, [sun, sunsetKey])
        if (!scene.isDisposed) relight()
      }
    },
    setEnabled(on: boolean) {
      enabled = on
      apply()
    },
    setLite(on: boolean) {
      reduced = on
      apply()
    },
    setEffects(fx: { bloom: boolean; godRays: boolean; reflections: boolean; shadows: boolean; waving: boolean }) {
      fxState.bloom = fx.bloom
      fxState.godRays = fx.godRays
      fxState.reflections = fx.reflections
      fxState.shadows = fx.shadows
      fxState.waving = fx.waving
      apply()
    },
    setOutside(on: boolean) {
      if (outsideNow === on) return
      outsideNow = on
      apply()
    },
    addShadowCaster(node: TransformNode) {
      for (const mesh of node.getChildMeshes()) shadowGen.addShadowCaster(mesh, false)
    },
  }
}
