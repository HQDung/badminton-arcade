import { DynamicTexture } from '@babylonjs/core/Materials/Textures/dynamicTexture'
import { Constants } from '@babylonjs/core/Engines/constants'
import { Color3 } from '@babylonjs/core/Maths/math.color'
import { Matrix } from '@babylonjs/core/Maths/math.vector'
import { HemisphericLight } from '@babylonjs/core/Lights/hemisphericLight'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import { Mesh } from '@babylonjs/core/Meshes/mesh'
import { VertexBuffer } from '@babylonjs/core/Buffers/buffer'
import { CreateCylinder } from '@babylonjs/core/Meshes/Builders/cylinderBuilder'
import { CreateGround } from '@babylonjs/core/Meshes/Builders/groundBuilder'
import { CreateSphere } from '@babylonjs/core/Meshes/Builders/sphereBuilder'
import { RegisterThinInstanceMesh } from '@babylonjs/core/Meshes/thinInstanceMesh.pure'
import type { Scene } from '@babylonjs/core/scene'
import { makeCourtyard, type StallFallback } from './courtyard'
import { makeDuck } from './lobbyAvatar'
import { gymSign } from './gym'
import type { EntryModule } from './entryModuleModels'
import type { StaticPlacement } from './staticPlacement'
import { vector, type makeGeometry } from './geometry'
import { clubStops, plaza, roof, roofHeight, scenery, shelter, sideAisles, stalls, wallZ, doorHalf, type Rect, type Stall } from './walkmap'

// Everything outside the foyer plus the foyer furniture. Built only when the player first picks "Đi dạo".
export function buildWalkway(scene: Scene, geometry: ReturnType<typeof makeGeometry>) {
  RegisterThinInstanceMesh()
  const { ball, box, paint } = geometry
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
    block(wall, side * 9.37, 6.07, 4.3, 0.26, 1.45, 30.4)
    for (let z = -8.5; z <= 17.8; z += 3.75) {
      block(edge, side * 9.55, 3.32, z, 0.38, 6.64, 0.34)
      block(timber, side * 9.75, 3.62, z, 0.13, 6.04, 0.20)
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
  // Open railings keep the site edge legible from the camera.
  for (const side of [-1, 1]) {
    const x = side * (plaza.x1 - 0.18)
    block('#c9b48b', x, 0.30, plot.z, 0.35, 0.6, 20)
    profile(x, 1.16, plot.z, 0.115, 0.11, 20, 'z')
    for (let i = 0; i < 17; i++) block(teal, x, 0.87, 19.95 + i * 1.19, 0.12, 0.56, 0.10)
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
  const rendered: Mesh[] = [merge(fillers, solid), merge(lamps, glow), sign, recordsSign, replaySign, ...glass, ...courtyard.signs,
    merge(courtyard.clouds, courtyard.clouds[0].material)]
  const lite: Mesh[] = []

  // Three tree shapes, each one mesh drawn once for all its instances.
  function shape(name: string, parts: [Mesh, string][]) {
    for (const [mesh, hex] of parts) tint(mesh, hex)
    const mesh = Mesh.MergeMeshes(parts.map(([part]) => part), true)!
    mesh.name = name
    mesh.material = solid
    mesh.isPickable = false
    return mesh
  }
  const sphere = (w: number, h: number, y: number) => {
    const mesh = CreateSphere('crown', { diameterX: w, diameterY: h, diameterZ: w, segments: 8 }, scene)
    mesh.position.y = y
    return mesh
  }
  const crown = (x: number, y: number, z: number, w: number, h: number) => {
    const mesh = sphere(w, h, y)
    mesh.position.set(x, y, z)
    return mesh
  }
  const cone = (bottom: number, top: number, h: number, y: number, name = 'cone') => {
    const mesh = CreateCylinder(name, { diameterBottom: bottom, diameterTop: top, height: h, tessellation: 8 }, scene)
    mesh.position.y = y
    return mesh
  }
  const shapes = {
    round: shape('round tree', [[cone(0.35, 0.2, 2.6, 1.3), '#845a41'],
      [crown(0.02, 2.43, 0, 2.55, 1.83), '#6d9d58'],
      [crown(-0.7, 2.52, 0.2, 1.64, 1.27), '#61965a'],
      [crown(0.62, 2.72, 0.19, 1.71, 1.38), '#759e58'],
      [crown(-0.39, 3.02, -0.12, 1.84, 1.34), '#86ac5e'],
      [crown(0.5, 3.16, -0.27, 1.57, 1.2), '#90b464']]),
    conifer: shape('conifer', [[cone(0.24, 0.2, 0.8, 0.4), '#5c4130'], [cone(2, 0.2, 1.6, 1.6), '#2f6b4a'],
      [cone(1.5, 0.1, 1.4, 2.5), '#2f7a55'], [cone(1, 0, 1.3, 3.3), '#38875c']]),
    slender: shape('slender tree', [[cone(0.26, 0.2, 0.6, 0.3), '#5c4130'], [sphere(1.1, 4.4, 2.7), '#3b7a4a']]),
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
    ball('garden plant', x, y, z, w, h, d, solid, 1)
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

  const visitors = [
    { x: -5.55, z: 26.6, dx: 0.99, dz: -2.92, pause: 1.65, scale: 0.72, pace: 0.93, colors: ['#e1b677', '#f6dcad'] },
    { x: 4.6, z: 26.0, dx: 4.0, dz: 0, scale: 0.87, pace: 0.81, colors: ['#89a994', '#c6d9ae'] },
    { x: -12.0, z: 28.0, dx: 0, dz: 4.2, scale: 0.95, pace: 0.89, colors: ['#bb8167', '#ffccb1'] },
  ].map(({ colors, ...path }) => {
    const root = new TransformNode('club visitor', scene)
    root.scaling.setAll(path.scale)
    const duck = makeDuck(scene, geometry, root, [colors[0], colors[1]])
    return { root, duck, ...path }
  })
  let lastVisitorFrame = 0
  function animateVisitors(now: number, moving = true) {
    if (moving && now - lastVisitorFrame < 50) return false
    lastVisitorFrame = now
    visitors.forEach(({ root, duck, x, z, dx, dz, pace, pause = 0 }, index) => {
      const stride = now * pace / 1000 + 2 * index
      const length = Math.hypot(dx, dz)
      const returnAt = length + pause * pace
      const phase = stride % (length + returnAt)
      const returning = phase >= returnAt
      const waiting = phase >= length && !returning
      const portion = moving ? Math.min(1, (returning ? length + returnAt - phase : phase) / length) : 0.45
      const heading = Math.atan2(-dx, -dz)
      root.rotation.y = heading + (moving && returning ? Math.PI : 0)
      root.position.set(x + portion * dx, 0, z + portion * dz)
      duck.walk(stride, moving && !waiting)
    })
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
    for (const { root } of visitors) root.setEnabled(enabled)
    if (reduced) animateVisitors(0, false)
    for (const mesh of lite) mesh.setEnabled(enabled && !reduced)
  }
  apply()
  return {
    stringAt: courtyard.stringAt,
    animateVisitors,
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
