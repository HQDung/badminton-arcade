import { CreateTorus } from '@babylonjs/core/Meshes/Builders/torusBuilder'
import { Quaternion } from '@babylonjs/core/Maths/math.vector'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import type { Mesh } from '@babylonjs/core/Meshes/mesh'
import type { Scene } from '@babylonjs/core/scene'
import { gymSign } from './gym'
import { vector, type makeGeometry } from './geometry'
import { scenery, stalls } from './walkmap'
import { anchors as juiceAnchors } from './assets/club/juice-stand.json'

export type StallFallback = 'juice' | 'strings' | 'stringMachine'

type Block = (hex: string, x: number, y: number, z: number, w: number, h: number, d: number) => Mesh

export function makeCourtyard(scene: Scene, geometry: ReturnType<typeof makeGeometry>, block: Block, decorate: (mesh: Mesh, hex: string) => void, selectFallback: (stall?: StallFallback) => void) {
  const { paint, box, blockBeam } = geometry
  const neutral = paint('courtyard props', '#ffffff')
  const cream = '#fff0d3'
  const wood = '#ac704f'
  const trim = '#326d69'
  const charcoal = '#334d54'
  const clay = '#cb604b'
  const signs: Mesh[] = []
  // Chamfered 8-sided voxel ring (wheels, racket frame).
  const ring = (name: string, x: number, y: number, z: number, w: number, h: number, thickness: number,
    hex: string, horizontal = false, tilt = 0) => {
    const mesh = CreateTorus(name, { diameter: 1, thickness, tessellation: 8 }, scene)
    mesh.scaling.set(w, 1, h)
    if (!horizontal) mesh.rotationQuaternion = Quaternion.RotationAxis(vector(0, 0, 1), tilt)
      .multiply(Quaternion.RotationAxis(vector(1, 0, 0), Math.PI / 2))
    else mesh.rotation.y = Math.PI / 8
    mesh.position.set(x, y, z)
    decorate(mesh, hex)
  }
  const rod = (name: string, a: [number, number, number], b: [number, number, number], width: number, hex: string) =>
    decorate(blockBeam(name, vector(...a), vector(...b), width, neutral), hex)
  const sign = (text: string, accent: string, x: number, y: number, z: number, w: number, h: number) =>
    signs.push(gymSign(scene, geometry, text, accent, x, y, z, w, h))

  const villageWindows: Mesh[] = []
  // Shaded juice counter, with the ice chest and bottles facing the cross path.
  const juice = stalls.juice
  const jz = juice.counterZ
  selectFallback('juice')
  block(wood, juice.x, 0.48, jz, 2.26, 0.96, 0.98)
  const [topX, topY, topZ] = juiceAnchors.fallbackCounterTop
  const counterThickness = 0.095
  block(cream, juice.x + topX, topY - counterThickness / 2, jz + topZ, 2.44, counterThickness, 1.07)
  for (let i = -5; i <= 5; i++) block(i % 2 ? '#bf8b5e' : '#d39565', juice.x + i * 0.198,
    0.54, jz + 0.501, 0.185, 0.73, 0.04)
  for (const offset of [-1.12, 1.12]) {
    block(trim, juice.x + offset, 1.7, jz - 0.45, 0.09, 3.3, 0.09)
    block(trim, juice.x + offset, 1.41, jz + 0.48, 0.074, 2.83, 0.08)
  }
  for (let i = 0; i < 8; i++) {
    const x = juice.x + (i - 3.5) * 0.32
    const hex = i % 2 ? '#f7f3e6' : '#2c9a94'
    block(hex, x, 2.94, jz, 0.319, 0.06, 1.45).rotation.x = 0.28
    block(hex, x, 2.68, jz + 0.71, 0.319, 0.19, 0.05)
    block(hex, x, 2.575, jz + 0.71, 0.26, 0.09, 0.055)
  }
  const [headerX, headerY, headerZ] = juiceAnchors.header
  sign('NƯỚC ÉP', '#ffedb3', juice.x + headerX, headerY, jz + headerZ, 1.36, 0.38)
  selectFallback()
  // Stepped voxel half-orange slice sign (Minecraft pixel arch).
  const [sliceX, sliceY, sliceZ] = juiceAnchors.orangeSlice
  const citrus = { x: juice.x + sliceX, y: sliceY, z: jz + sliceZ }
  const orangeRows: readonly [number, number, number, number][] = [
    [0.06, 0.94, 0.82, 0.72],
    [0.18, 0.88, 0.76, 0.64],
    [0.30, 0.74, 0.62, 0.50],
    [0.41, 0.50, 0.36, 0.24],
  ]
  for (const [dy, rindW, pithW, pulpW] of orangeRows) {
    block('#dc6f27', citrus.x, citrus.y + dy, citrus.z, rindW, 0.12, 0.065)
    block(cream, citrus.x, citrus.y + dy, citrus.z + 0.036, pithW, 0.11, 0.04)
    block('#f9973e', citrus.x, citrus.y + dy, citrus.z + 0.06, pulpW, 0.10, 0.032)
  }
  for (let i = 1; i < 5; i++) {
    const angle = i * Math.PI / 5
    const z = citrus.z + 0.088
    rod('orange segment', [citrus.x, citrus.y + 0.02, z],
      [citrus.x + 0.34 * Math.cos(angle), citrus.y + 0.34 * Math.sin(angle), z], 0.024, cream)
  }
  selectFallback('juice')
  block('#5eb0ad', juice.x - 0.63, 1.16, jz - 0.06, 0.71, 0.31, 0.51)
  block('#d1e6de', juice.x - 0.63, 1.329, jz - 0.06, 0.77, 0.055, 0.55)
  block(cream, juice.x - 0.63, 1.24, jz + 0.214, 0.25, 0.036, 0.035)
  for (const [i, hex] of ['#edaa42', '#d3714e', '#96b764', '#f5bb54'].entries()) {
    const x = juice.x + 0.05 + i * 0.225
    const z = jz + (i % 2 ? 0.22 : 0.15)
    block(hex, x, 1.207, z, 0.135, 0.28, 0.135)
    block('#fff0cb', x, 1.195, z, 0.145, 0.095, 0.145)
    block(hex, x, 1.37, z, 0.078, 0.068, 0.078)
    block(trim, x, 1.415, z, 0.084, 0.028, 0.084)
  }
  block(wood, juice.x + 0.87, 1.074, jz + 0.31, 0.48, 0.09, 0.32)
  for (let i = 0; i < 6; i++) block(i % 2 ? '#f6a74a' : '#eb8533', juice.x + 0.73 + i % 3 * 0.145,
    1.184 + Math.floor(i / 3) * 0.043, jz + 0.25 + Math.floor(i / 3) * 0.151, 0.14, 0.14, 0.14)
  selectFallback()
  // Wooden stools in front of the juice counter (collision rects live in walkmap `stallProps`).
  for (const [dx, dz] of [[2.1, 0.5], [3.15, 0.5]]) {
    const x = juice.x + dx
    const z = jz + dz
    block('#b9794a', x, 0.58, z, 0.4, 0.07, 0.4)
    block('#f1d9a7', x, 0.625, z, 0.3, 0.025, 0.3)
    for (const [lx, lz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) block('#8c5634', x + lx * 0.15, 0.27, z + lz * 0.15, 0.06, 0.54, 0.06)
    block('#8c5634', x, 0.2, z, 0.3, 0.04, 0.04)
  }
  const [menuX, menuY, menuZ] = juiceAnchors.menu
  sign('CAM · ỔI · CHANH', '#f3d099', juice.x + menuX, menuY, jz + menuZ, 1.08, 0.21)

  const bikeRack = { x: (scenery.bike.x0 + scenery.bike.x1) / 2, z: (scenery.bike.z0 + scenery.bike.z1) / 2 }
  const framePoints: [number, number][] = [[-0.52, 0.306], [0, 0.34], [-0.19, 0.75], [-0.52, 0.306], [0.33, 0.72], [0, 0.34], [0.33, 0.72], [0.52, 0.306]]
  for (const [dx, dz, frame] of [[-0.13, -0.29, '#dd8f55'], [0.13, 0.28, '#57a895']] as const) {
    const bike = { x: bikeRack.x + dx, z: bikeRack.z + dz }
    const wheel = 0.56
    for (const side of [-1, 1]) {
      const x = bike.x + side * 0.52
      ring('bicycle tire', x, 0.306, bike.z, wheel, wheel, 0.095, charcoal)
      ring('bicycle rim', x, 0.306, bike.z, wheel * 0.91, wheel * 0.91, 0.02, cream)
      for (let i = 0; i < 6; i++) {
        const angle = i * Math.PI / 3
        rod('bicycle spoke', [x, 0.306, bike.z], [x + Math.cos(angle) * 0.25, 0.306 + Math.sin(angle) * 0.25, bike.z], 0.009, '#d8d4bf')
      }
    }
    for (let i = 1; i < framePoints.length; i++) {
      const [x0, y0] = framePoints[i - 1]
      const [x1, y1] = framePoints[i]
      rod('bicycle frame', [bike.x + x0, y0, bike.z], [bike.x + x1, y1, bike.z], 0.046, frame)
    }
    rod('seat tube', [bike.x - 0.19, 0.74, bike.z], [bike.x - 0.23, 0.857, bike.z], 0.025, charcoal)
    block(charcoal, bike.x - 0.25, 0.88, bike.z, 0.22, 0.055, 0.14)
    rod('steerer', [bike.x + 0.33, 0.72, bike.z], [bike.x + 0.28, 0.98, bike.z], 0.029, charcoal)
    rod('handlebar', [bike.x + 0.28, 0.98, bike.z - 0.145], [bike.x + 0.28, 0.98, bike.z + 0.145], 0.04, charcoal)
  }

  // The stringing counter is under the permanent right-hand canopy.
  const strings = stalls.strings
  const sz = strings.counterZ
  const sx = strings.x
  selectFallback('strings')
  block('#634f7f', sx, 0.48, sz, 2.19, 0.96, 0.91)
  block('#b6815a', sx, 0.99, sz, 2.28, 0.08, 1)
  for (const x of [-0.73, 0, 0.73]) block('#8977a3', sx + x, 0.57, sz + 0.462, 0.642, 0.56, 0.024)
  block('#634f7f', sx, 2.00, sz - 0.37, 2.22, 1.80, 0.10)
  block('#f7deb6', sx, 2.02, sz - 0.308, 2.04, 1.62, 0.032)
  selectFallback()
  sign('ĐAN VỢT', '#e3cff4', sx - 0.38, 2.53, sz - 0.27, 1.14, 0.42)
  sign('20–28 LBS', '#f7deb6', sx - 0.37, 2.15, sz - 0.274, 1.04, 0.25)
  // Stepped voxel string spool badge & counter spools.
  const badgeX = sx + 0.57
  const badgeY = 2.40
  const badgeZ = sz - 0.123
  for (const [w, depth, z, hex] of [
    [0.64, 0.06, badgeZ - 0.117, '#634f7f'],
    [0.50, 0.15, badgeZ - 0.041, '#e5bd61'],
    [0.64, 0.05, badgeZ + 0.059, '#634f7f'],
    [0.42, 0.024, badgeZ + 0.09, '#f1d28e'],
    [0.17, 0.024, badgeZ + 0.11, charcoal],
    [0.085, 0.024, badgeZ + 0.124, cream],
  ] as const) {
    block(hex, badgeX, badgeY, z, w, w * 0.76, depth)
    block(hex, badgeX, badgeY, z, w * 0.76, w, depth)
  }
  for (const z of [badgeZ - 0.085, badgeZ - 0.041, badgeZ + 0.003]) {
    block('#a9854c', badgeX, badgeY, z, 0.52, 0.40, 0.02)
  }
  rod('loose string on badge', [badgeX + 0.17, badgeY - 0.21, badgeZ + 0.039],
    [badgeX + 0.28, badgeY - 0.40, badgeZ + 0.041], 0.035, '#a9854c')
  for (const [i, hex] of ['#bbd07e', '#dd8a72', '#d7e5d8'].entries()) {
    const z = sz - 0.24 + i * 0.22
    block(charcoal, sx - 0.83, 1.075, z, 0.19, 0.055, 0.19)
    block(hex, sx - 0.83, 1.131, z, 0.14, 0.098, 0.14)
    block(charcoal, sx - 0.83, 1.19, z, 0.18, 0.038, 0.18)
  }
  const racketX = sx - 0.08
  const racketZ = sz + 0.12
  // Red-and-white striped awning, warm hanging lanterns and a shuttlecock A-frame sign.
  const glowMat = paint('stall lantern glow', '#ffd166', 1)
  glowMat.disableLighting = true
  glowMat.emissiveColor.copyFromFloats(1, 0.8, 0.38)
  for (let i = 0; i < 8; i++) {
    const x = sx + (i - 3.5) * 0.3
    const hex = i % 2 ? '#f7f3e6' : '#c8473d'
    block(hex, x, 1.9, sz - 0.02, 0.3, 0.06, 0.62).rotation.x = 0.3
    block(hex, x, 1.72, sz + 0.3, 0.3, 0.18, 0.05)
  }
  for (const side of [-1, 1]) {
    const x = sx + side * 1.0
    block('#8c5634', x, 1.58, sz + 0.3, 0.025, 0.2, 0.025)
    block('#4a3326', x, 1.46, sz + 0.3, 0.16, 0.03, 0.16)
    villageWindows.push(box('stall lantern glow', x, 1.36, sz + 0.3, 0.13, 0.18, 0.13, glowMat))
    block('#4a3326', x, 1.25, sz + 0.3, 0.16, 0.03, 0.16)
  }
  const frameX = sx - 2.15
  const frameZ = 22.68
  for (const [dz, tilt] of [[0.07, -0.16], [-0.07, 0.16]]) block('#8c5634', frameX, 0.46, frameZ + dz, 0.62, 0.9, 0.05).rotation.x = tilt
  block('#f5ead0', frameX, 0.5, frameZ + 0.12, 0.5, 0.7, 0.02).rotation.x = -0.16
  block('#e3b07a', frameX, 0.3, frameZ + 0.14, 0.1, 0.08, 0.03)
  for (const [w, y] of [[0.14, 0.4], [0.2, 0.5], [0.26, 0.6]]) block('#ffffff', frameX, y, frameZ + 0.135, w, 0.1, 0.03)
  selectFallback('stringMachine')
  block(charcoal, sx + 0.14, 1.09, sz + 0.08, 1.18, 0.15, 0.55)
  block('#629888', sx + 0.14, 1.185, sz + 0.08, 0.98, 0.07, 0.42)
  block(charcoal, sx + 0.65, 1.27, sz + 0.08, 0.29, 0.18, 0.3)
  for (const x of [-0.29, 0.29]) block(charcoal, racketX + x, 1.26, racketZ, 0.08, 0.17, 0.16)
  selectFallback()
  ring('racket on machine', racketX, 1.325, racketZ, 0.51, 0.37, 0.07, clay, true)
  rod('machine racket handle', [racketX + 0.25, 1.325, racketZ], [racketX + 0.57, 1.325, racketZ], 0.043, '#e1a148')

  const demo = new TransformNode('stringing demo', scene)
  const thread = paint('demo string', '#f9df8a', 0.3)
  const threads = Array.from({ length: 10 }, (_, i) => {
    const v = (i % 5 - 2) * 0.052
    const span = Math.sqrt(1 - (v / 0.183) ** 2)
    const a = i < 5 ? vector(racketX - 0.23 * span, 1.329, racketZ + v) : vector(racketX + v, 1.334, racketZ - 0.169 * span)
    const b = i < 5 ? vector(racketX + 0.23 * span, 1.329, racketZ + v) : vector(racketX + v, 1.334, racketZ + 0.169 * span)
    const line = blockBeam('weaving string', a, b, 0.009, thread)
    line.parent = demo
    return line
  })
  const crank = new TransformNode('tensioner crank', scene)
  crank.parent = demo
  crank.position.set(sx + 0.75, 1.28, sz + 0.25)
  const metal = paint('tensioner lever', '#43555a')
  blockBeam('crank lever', vector(0, 0, 0), vector(0.135, 0, 0), 0.026, metal).parent = crank
  box('crank handle', 0.135, 0, 0.022, 0.048, 0.048, 0.082, metal).parent = crank
  const jaw = box('sliding tensioner jaw', racketX, 1.385, racketZ - 0.19, 0.105, 0.096, 0.082, metal)
  jaw.parent = demo
  function stringAt(progress: number) {
    const pulled = Math.floor(progress * threads.length + 1e-6)
    threads.forEach((mesh, index) => mesh.setEnabled(index < pulled))
    crank.rotation.z = -progress * Math.PI * 6
    jaw.position.x = racketX - 0.10 + Math.min(pulled % 5, 4) * 0.05
    jaw.position.z = racketZ - 0.175 + Math.sin(progress * Math.PI * 10) * 0.023
  }
  stringAt(0)

  // Hillside coastal village (stepped terracotta tile roofs, warm cream walls, glowing sunset windows).
  const winMat = paint('village warm windows', '#ffd166', 1)
  winMat.disableLighting = true
  winMat.emissiveColor.copyFromFloats(1.0, 0.82, 0.40)

  const houses: readonly [number, number, number, number, number, number][] = [
    [-19.5, 1.4, 34.5, 5.2, 3.2, 4.6],
    [-16.2, 0.6, 38.6, 5.4, 3.0, 4.8],
    [-11.8, 0.0, 40.4, 5.6, 2.7, 4.8],
    [-6.0, 0.0, 41.8, 5.6, 3.1, 4.8],
    [2.4, 0.0, 40.2, 5.6, 2.6, 4.8],
    [9.4, 0.0, 41.9, 5.6, 3.0, 4.8],
    [15.4, 0.0, 40.3, 5.4, 2.8, 4.8],
  ]
  for (const [i, [hx, hy, hz, hw, hh, hd]] of houses.entries()) {
    // Terraced stone foundation for hillside houses
    if (hy > 0) block('#8f7566', hx, hy / 2, hz, hw + 0.6, hy, hd + 0.6)
    block(i % 2 ? '#e6c8a2' : '#efd8b6', hx, hy + hh / 2, hz, hw, hh, hd)
    // Stepped voxel terracotta tile roof (3 tiers)
    const roofHex = i % 2 ? '#b85c48' : '#9c4e43'
    block(roofHex, hx, hy + hh + 0.22, hz, hw + 0.48, 0.44, hd + 0.48)
    block(roofHex, hx, hy + hh + 0.64, hz, hw - 0.55, 0.40, hd - 0.65)
    block('#c96b52', hx, hy + hh + 0.98, hz, hw - 1.65, 0.28, hd - 1.75)
    // Glowing golden windows facing the plaza
    for (const wx of [-1.45, 0, 1.38]) {
      block('#5c3d32', hx + wx, hy + hh - 0.85, hz - hd / 2 - 0.02, 0.86, 0.82, 0.06)
      villageWindows.push(box('village window glow', hx + wx, hy + hh - 0.85, hz - hd / 2 - 0.055, 0.68, 0.64, 0.03, winMat))
    }
  }

  // Asymmetric 3-tone sunset voxel clouds (purple-pink underside, vivid orange rim, peach-gold crown).
  const makeCloudMat = (name: string, hex: string, r: number, g: number, b: number) => {
    const m = paint(name, hex, 1)
    m.disableLighting = true
    m.emissiveColor.copyFromFloats(r, g, b)
    m.fogEnabled = false
    return m
  }
  const cloudUnderside = makeCloudMat('sunset cloud underside', '#a95978', 0.66, 0.35, 0.47)
  const cloudRim = makeCloudMat('sunset cloud rim', '#ff9f5a', 1.0, 0.62, 0.35)
  const cloudCrown = makeCloudMat('sunset cloud crown', '#ffd89b', 1.0, 0.85, 0.61)
  const cloudBottoms: Mesh[] = []
  const cloudRims: Mesh[] = []
  const cloudTops: Mesh[] = []
  for (const [x, y, z, size] of [
    [-7.5, 12.2, 16.5, 0.95], [6.2, 13.4, 15.8, 1.15], [-15, 11.4, 38, 1.4],
    [11, 12.6, 42, 1.55], [-21, 11.2, 20, 1.2], [20, 13.4, 22, 1.65],
    [44, 17.5, 26, 2.2], [-46, 16.5, 22, 2.0], [18, 19.5, -34, 2.3],
    [52, 18.2, -48, 2.5], [-36, 17.0, -44, 2.2], [2, 22.0, -58, 2.4],
  ]) {
    cloudBottoms.push(box('voxel cloud base', x, y, z, 5.2 * size, 0.56 * size, 2.5 * size, cloudUnderside))
    cloudBottoms.push(box('voxel cloud tail', x + 2.1 * size, y + 0.12 * size, z + 0.4 * size, 2.4 * size, 0.42 * size, 1.6 * size, cloudUnderside))
    cloudRims.push(box('voxel cloud mid', x - 0.3 * size, y + 0.44 * size, z - 0.1 * size, 4.1 * size, 0.50 * size, 2.1 * size, cloudRim))
    cloudRims.push(box('voxel cloud spur', x - 1.9 * size, y + 0.36 * size, z + 0.28 * size, 1.9 * size, 0.38 * size, 1.4 * size, cloudRim))
    cloudTops.push(box('voxel cloud crown', x - 0.55 * size, y + 0.88 * size, z - 0.16 * size, 2.6 * size, 0.42 * size, 1.5 * size, cloudCrown))
  }
  return { signs, cloudBottoms, cloudRims, cloudTops, villageWindows, demo, stringAt }
}
