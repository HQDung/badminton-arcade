import { DynamicTexture } from '@babylonjs/core/Materials/Textures/dynamicTexture'
import { Constants } from '@babylonjs/core/Engines/constants'
import { Color3 } from '@babylonjs/core/Maths/math.color'
import { Matrix, Quaternion, Vector3 } from '@babylonjs/core/Maths/math.vector'
import { HemisphericLight } from '@babylonjs/core/Lights/hemisphericLight'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import { Mesh } from '@babylonjs/core/Meshes/mesh'
import { VertexBuffer } from '@babylonjs/core/Buffers/buffer'
import { CreateGround } from '@babylonjs/core/Meshes/Builders/groundBuilder'
import { RegisterThinInstanceMesh } from '@babylonjs/core/Meshes/thinInstanceMesh.pure'
import type { Scene } from '@babylonjs/core/scene'
import { makeCourtyard, type StallFallback } from './courtyard'
import { makeDuck } from './lobbyAvatar'
import { gymSign } from './gym'
import { birdOffset, butterflyOffset, lanternGlowLevel, sailboatX, visitorStateAt, type VisitorPath } from './outdoor'
import type { EntryModule } from './entryModuleModels'
import type { StaticPlacement } from './staticPlacement'
import { vector, type makeGeometry } from './geometry'
import { clubStops, plaza, roof, roofHeight, scenery, shelter, sideAisles, stalls, wallZ, doorHalf, type Rect, type Stall } from './walkmap'

// Everything outside the foyer plus the foyer furniture. Built only when the player first picks "Đi dạo".
export function buildWalkway(scene: Scene, geometry: ReturnType<typeof makeGeometry>) {
  RegisterThinInstanceMesh()
  const { box, paint } = geometry
  const solid = paint('walkway solid', '#ffffff')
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

  function tint(mesh: Mesh, hex: string) {
    const { r, g, b } = Color3.FromHexString(hex)
    const colors = new Float32Array(mesh.getTotalVertices() * 4)
    for (let i = 0; i < colors.length; i += 4) colors.set([r, g, b, 1], i)
    mesh.setVerticesData(VertexBuffer.ColorKind, colors)
    return mesh
  }
  const block = (hex: string, x: number, y: number, z: number, w: number, h: number, d: number, into = fillers) => {
    const mesh = tint(box('walkway block', x, y, z, w, h, d, solid), hex)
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

  // The stone spine reaches the court gate. Two wings join a loop around the planted islands.
  const plot = centre(plaza)
  block('#8ba76a', plot.x, -0.141, plot.z, plot.hx * 2, 0.2, plot.hz * 2)
  block('#e3c6a1', 0, -0.018, 14.52, 2.08, 0.032, 10.21)
  block('#d1b18d', 0, -0.015, 8.47, 2.08, 0.032, 1.9)
  for (const x of [-0.95, 0.95]) block('#dbb076', x, 0.001, 15.15, 0.035, 0.014, 8.95)
  block('#b49178', 0, -0.045, 29.5, 29.6, 0.06, 20)
  const pavers = ['#d3ad91', '#dbb698', '#e2bda0', '#d4b097', '#d9b098']
  const stone = ['#efd8b9', '#e8cfae', '#ebd0aa']
  for (let j = 0; j < 25; j++) {
    const z = plaza.z0 + (j + 0.5) * 0.8
    for (let i = -18; i <= 18; i++) {
      const spine = Math.abs(i) <= 2
      const wing = Math.abs(i) >= 14 || j < 7 || (j >= 15 && j <= 20)
      const index = (i * i + j * 37 + j * i) % pavers.length
      const hex = spine ? stone[j % 3] : wing ? pavers[index] : ['#a1ab75', '#a4ad79', '#a8b07d'][j % 3]
      block(hex, i * 0.80, -0.018, z, 0.78, 0.033, 0.78)
    }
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
  block('#c9b48b', leftRailX, 0.30, plot.z, 0.35, 0.6, 20)
  profile(leftRailX, 1.16, plot.z, 0.115, 0.11, 20, 'z')
  for (let i = 0; i < 17; i++) block(teal, leftRailX, 0.87, 19.95 + i * 1.19, 0.12, 0.56, 0.10)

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

  // Coastal peninsula seawall, expansive sunlit ocean around both flanks, and stepped voxel mountain ranges (0 extra draw calls).
  block('#dad8ce', 0, -0.42, 18.0, 36.2, 0.56, 62.0)
  block('#67b46a', -20.5, -0.34, 16.0, 5.2, 0.36, 56.0)
  block('#67b46a', 20.5, -0.34, 8.0, 5.2, 0.36, 38.0)
  // Expansive ocean surrounding the peninsula on left, right, and north horizon.
  block('#3d95d9', -66, -0.78, 14, 92, 0.12, 175)
  block('#3d95d9', 68, -0.78, 14, 96, 0.12, 175)
  block('#2e82cb', 0, -0.82, -56, 230, 0.12, 95)
  block('#56aee8', 25, -0.70, 31, 9, 0.08, 32)
  block('#56aee8', -24, -0.70, 28, 9, 0.08, 34)
  // Stepped Minecraft voxel mountain silhouettes on the distant ocean horizon (right, left, and far north).
  const mountainPeaks: readonly [number, number, number, number][] = [
    [64, 18, 28, 14], [72, 36, 32, 18], [58, -10, 26, 12],
    [-64, 24, 30, 15], [-70, 4, 28, 13], [-58, -18, 24, 11],
    [-22, -78, 34, 16], [18, -82, 38, 19],
  ]
  for (const [mx, mz, baseW, peakH] of mountainPeaks) {
    block('#56857a', mx, peakH * 0.18 - 0.8, mz, baseW, peakH * 0.36, baseW * 0.85)
    block('#66948a', mx, peakH * 0.50 - 0.8, mz, baseW * 0.68, peakH * 0.32, baseW * 0.60)
    block('#7ba39d', mx, peakH * 0.78 - 0.8, mz, baseW * 0.38, peakH * 0.24, baseW * 0.36)
    block('#eef6f8', mx, peakH * 0.94 - 0.8, mz, baseW * 0.18, peakH * 0.12, baseW * 0.18)
  }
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
  for (let i = -19; i <= 19; i++) {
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

  // Blocky Minecraft walkway lanterns mounted on existing lamp spots + entrance canopy sides.
  const lanternMaterial = paint('walkway lantern cores', '#ffd884', 0.22)
  lanternMaterial.disableLighting = true
  const lanternCores: Mesh[] = []
  const lanternSpots = [
    ...scenery.lamps.map((rect) => {
      const { x, z } = centre(rect)
      return { x, z, y: 2.55, post: true }
    }),
    { x: -2.45, z: 24.4, y: 3.18, post: false },
    { x: 2.45, z: 24.4, y: 3.18, post: false },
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
  const dayLanternColor = Color3.FromHexString('#d9c29c')
  const nightLanternColor = Color3.FromHexString('#ffcb59')
  function setLanternGlow(nightFactor: number) {
    const glowAmount = lanternGlowLevel(nightFactor)
    Color3.LerpToRef(dayLanternColor, nightLanternColor, glowAmount, lanternMaterial.emissiveColor)
    lanternMaterial.emissiveColor.scaleInPlace(0.35 + glowAmount * 1.15)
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
  const rendered: Mesh[] = [merge(fillers, solid), merge(lamps, glow), lanternMesh, sign, recordsSign, replaySign, ...glass, ...courtyard.signs,
    merge(courtyard.clouds, courtyard.clouds[0].material)]
  const lite: Mesh[] = []

  // Three stepped Minecraft voxel tree shapes, each one mesh drawn once for all its instances.
  function shape(name: string, parts: [Mesh, string][]) {
    for (const [mesh, hex] of parts) tint(mesh, hex)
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
      [vBox(0, 1.25, 0, 0.34, 2.5, 0.34), '#845a41'],
      [vBox(0, 2.35, 0, 2.25, 0.85, 2.25), '#61965a'],
      [vBox(-0.15, 2.95, 0.1, 1.75, 0.72, 1.75), '#759e58'],
      [vBox(0.12, 3.48, -0.08, 1.08, 0.55, 1.08), '#8eb262'],
    ]),
    conifer: shape('conifer', [
      [vBox(0, 0.45, 0, 0.28, 0.9, 0.28), '#5c4130'],
      [vBox(0, 1.35, 0, 1.85, 0.88, 1.85), '#2f6b4a'],
      [vBox(0, 2.18, 0, 1.38, 0.82, 1.38), '#2f7a55'],
      [vBox(0, 2.92, 0, 0.90, 0.72, 0.90), '#38875c'],
      [vBox(0, 3.52, 0, 0.44, 0.52, 0.44), '#449868'],
    ]),
    slender: shape('slender tree', [
      [vBox(0, 0.4, 0, 0.26, 0.8, 0.26), '#5c4130'],
      [vBox(0, 1.85, 0, 1.08, 2.1, 1.08), '#3b7a4a'],
      [vBox(0, 3.45, 0, 0.82, 1.25, 0.82), '#498c56'],
      [vBox(0, 4.35, 0, 0.52, 0.65, 0.52), '#599d63'],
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
    rendered.push(place(flowers, clumps))
  }

  const sun = new HemisphericLight('courtyard sun bounce', vector(0.2, 0.55, 1), scene)
  sun.intensity = 0.36
  sun.diffuse = Color3.FromHexString('#fff1d2')
  sun.groundColor = Color3.FromHexString('#b5a692')
  sun.includedOnlyMeshes = [...rendered, ...Object.values(stallModules).flatMap((modules) => modules.flatMap((module) => module.fallback))]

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
  lite.push(place(quad('blob shadows', radial('blob shadow', '0,0,0', 0.42), false), blobs, true))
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
  lite.push(place(quad('leaf shadows', leaves, false), [
    { x: -6.15, z: 26.0, scale: [3.0, 1, 2.2], turn: 0.21 },
    { x: 8.55, z: 26.6, scale: [2.7, 1, 2.2], turn: -0.29 },
    { x: -5.85, z: 31.15, scale: [2.2, 1, 1.7] },
  ], true))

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

  // 3 voxel sailboats drifting on the coastal waters flanking the plaza — 1 draw call via thinInstances.
  const sailboatMesh = shape('walkway voxel sailboats', [
    [vBox(0, 0.32, 0, 3.2, 0.64, 1.25), '#b56e45'],
    [vBox(0, 0.68, 0, 2.8, 0.14, 1.05), '#e8cca0'],
    [vBox(-0.1, 2.1, 0, 0.20, 2.8, 0.20), '#5c4130'],
    [vBox(0.42, 2.25, 0, 1.75, 2.05, 0.14), '#fffaf0'],
    [vBox(-0.42, 3.4, 0, 0.68, 0.28, 0.12), '#e3645b'],
  ])
  const boatRoutes = [
    { x: 34, baseZ: 24, speed: 0.45, scale: 1.05 },
    { x: 46, baseZ: 36, speed: -0.36, scale: 1.25 },
    { x: -34, baseZ: 22, speed: 0.38, scale: 1.1 },
  ]
  const boatMatrices = new Float32Array(boatRoutes.length * 16)
  const boatMat = Matrix.Identity()
  const boatScale = Vector3.One()
  const boatQuat = Quaternion.Identity()
  const boatPos = Vector3.Zero()
  function updateCoastalBoats(now: number) {
    for (let i = 0; i < boatRoutes.length; i++) {
      const b = boatRoutes[i]
      const z = sailboatX(b.baseZ - 20, b.speed, now, 34) + 20
      Quaternion.FromEulerAnglesToRef(Math.sin(now * 0.0016 + i) * 0.04, b.speed > 0 ? Math.PI / 2 : -Math.PI / 2, 0, boatQuat)
      Matrix.ComposeToRef(boatScale.setAll(b.scale), boatQuat, boatPos.set(b.x, -0.72, z), boatMat)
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
    if (moving && now - lastVisitorFrame < 50) return false
    lastVisitorFrame = now
    visitorNodes.forEach(({ root, duck, path }, index) => {
      const pose = visitorStateAt(now, path, index, moving)
      root.rotation.y = pose.heading
      root.position.set(pose.x, 0, pose.z)
      duck.walk(pose.stride, pose.moving, pose.bounceY)
    })
    if (moving) {
      updateButterflies(now)
      updateCoastalBoats(now)
      updateBirds(now)
    }
    return true
  }
  animateVisitors(0, false)

  let hasBirches = false
  let enabled = false
  let reduced = false
  function apply() {
    for (const mesh of rendered) mesh.setEnabled(enabled)
    entryFallback.setEnabled(enabled)
    shapes.round.setEnabled(enabled && !hasBirches)
    props.setEnabled(enabled)
    courtyard.demo.setEnabled(enabled)
    sun.setEnabled(enabled)
    for (const { root } of visitorNodes) root.setEnabled(enabled)
    if (reduced) animateVisitors(0, false)
    for (const mesh of lite) mesh.setEnabled(enabled && !reduced)
  }
  apply()
  return {
    stringAt: courtyard.stringAt,
    animateVisitors,
    setLanternGlow,
    async loadDecorations() {
      const { loadClubProps } = await import('./clubProps')
      if (scene.isDisposed) return
      await loadClubProps(scene, props, () => { hasBirches = true })
      if (!scene.isDisposed) apply()
    },
    async loadArchitecture(onLoaded: () => void) {
      const { loadEntryModules } = await import('./entryModuleModels')
      if (!scene.isDisposed) await loadEntryModules(scene, Array.from(entryModules.values()), onLoaded, props)
    },
    async loadStall(stall: Stall, onLoaded: () => void) {
      const { loadEntryModules } = await import('./entryModuleModels')
      if (!scene.isDisposed) await loadEntryModules(scene, stallModules[stall], onLoaded, props, sun)
    },
    setEnabled(on: boolean) {
      enabled = on
      apply()
    },
    setLite(on: boolean) {
      reduced = on
      apply()
    },
  }
}
