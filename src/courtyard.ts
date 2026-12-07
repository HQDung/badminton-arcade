import { CreateCylinder } from '@babylonjs/core/Meshes/Builders/cylinderBuilder'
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
  const { paint, ball, box, beam } = geometry
  const neutral = paint('courtyard props', '#ffffff')
  const cream = '#fff0d3'
  const wood = '#ac704f'
  const trim = '#326d69'
  const charcoal = '#334d54'
  const clay = '#cb604b'
  const signs: Mesh[] = []
  const ring = (name: string, x: number, y: number, z: number, w: number, h: number, thickness: number,
    hex: string, horizontal = false, tilt = 0) => {
    const mesh = CreateTorus(name, { diameter: 1, thickness, tessellation: 16 }, scene)
    mesh.scaling.set(w, 1, h)
    if (!horizontal) mesh.rotationQuaternion = Quaternion.RotationAxis(vector(0, 0, 1), tilt)
      .multiply(Quaternion.RotationAxis(vector(1, 0, 0), Math.PI / 2))
    mesh.position.set(x, y, z)
    decorate(mesh, hex)
  }
  const rod = (name: string, a: [number, number, number], b: [number, number, number], width: number, hex: string) =>
    decorate(beam(name, vector(...a), vector(...b), width, neutral), hex)
  const cylinder = (name: string, x: number, y: number, z: number, bottom: number, top: number, height: number, hex: string) => {
    const mesh = CreateCylinder(name, { diameterBottom: bottom, diameterTop: top, height, tessellation: 10 }, scene)
    mesh.position.set(x, y, z)
    decorate(mesh, hex)
  }
  const round = (name: string, x: number, y: number, z: number, w: number, h: number, d: number, hex: string) =>
    decorate(ball(name, x, y, z, w, h, d, neutral), hex)
  const sign = (text: string, accent: string, x: number, y: number, z: number, w: number, h: number) =>
    signs.push(gymSign(scene, geometry, text, accent, x, y, z, w, h))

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
    const hex = i % 2 ? cream : clay
    block(hex, x, 2.94, jz, 0.319, 0.06, 1.45).rotation.x = 0.28
    block(hex, x, 2.68, jz + 0.71, 0.319, 0.19, 0.05)
    round('canvas scallop', x, 2.588, jz + 0.71, 0.318, 0.137, 0.055, hex)
  }
  const [headerX, headerY, headerZ] = juiceAnchors.header
  sign('NƯỚC ÉP', '#ffedb3', juice.x + headerX, headerY, jz + headerZ, 1.36, 0.38)
  selectFallback()
  const [sliceX, sliceY, sliceZ] = juiceAnchors.orangeSlice
  const citrus = { x: juice.x + sliceX, y: sliceY, z: jz + sliceZ }
  for (const [diameter, offset, hex] of [[0.94, 0, '#dc6f27'], [0.82, 0.038, cream], [0.74, 0.061, '#f9973e']] as const) {
    const slice = CreateCylinder('orange slice sign', { diameter, height: 0.06, arc: 0.5, enclose: true, tessellation: 18 }, scene)
    slice.rotation.x = Math.PI / 2
    slice.position.set(citrus.x, citrus.y, citrus.z + offset)
    decorate(slice, hex)
  }
  for (let i = 1; i < 5; i++) {
    const angle = i * Math.PI / 5
    const z = citrus.z + 0.095
    rod('orange segment', [citrus.x, citrus.y + 0.012, z],
      [citrus.x + 0.359 * Math.cos(angle), citrus.y + 0.359 * Math.sin(angle), z], 0.025, cream)
  }
  selectFallback('juice')
  block('#5eb0ad', juice.x - 0.63, 1.16, jz - 0.06, 0.71, 0.31, 0.51)
  block('#d1e6de', juice.x - 0.63, 1.329, jz - 0.06, 0.77, 0.055, 0.55)
  block(cream, juice.x - 0.63, 1.24, jz + 0.214, 0.25, 0.036, 0.035)
  for (const [i, hex] of ['#edaa42', '#d3714e', '#96b764', '#f5bb54'].entries()) {
    const x = juice.x + 0.05 + i * 0.225
    const z = jz + (i % 2 ? 0.22 : 0.15)
    cylinder('juice bottle', x, 1.207, z, 0.148, 0.129, 0.29, hex)
    cylinder('bottle label', x, 1.195, z, 0.15, 0.15, 0.098, '#fff0cb')
    cylinder('bottle neck', x, 1.37, z, 0.087, 0.072, 0.069, hex)
    cylinder('bottle cap', x, 1.415, z, 0.08, 0.08, 0.027, trim)
  }
  block(wood, juice.x + 0.87, 1.074, jz + 0.31, 0.48, 0.09, 0.32)
  for (let i = 0; i < 6; i++) round('oranges', juice.x + 0.73 + i % 3 * 0.145,
    1.184 + Math.floor(i / 3) * 0.043, jz + 0.25 + Math.floor(i / 3) * 0.151, 0.157, 0.151, 0.153, i % 2 ? '#f6a74a' : '#eb8533')
  selectFallback()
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
    round('bike saddle', bike.x - 0.25, 0.88, bike.z, 0.23, 0.05, 0.146, charcoal)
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
  // An upright spool marks the stall at a distance, even before either GLB arrives.
  const badgeX = sx + 0.57
  const badgeY = 2.40
  const badgeZ = sz - 0.123
  for (const [diameter, depth, z, hex] of [
    [0.68, 0.06, badgeZ - 0.117, '#634f7f'],
    [0.54, 0.151, badgeZ - 0.041, '#e5bd61'],
    [0.68, 0.05, badgeZ + 0.059, '#634f7f'],
    [0.43, 0.02, badgeZ + 0.09, '#f1d28e'],
    [0.168, 0.022, badgeZ + 0.109, charcoal],
    [0.083, 0.023, badgeZ + 0.122, cream],
  ] as const) {
    const disk = CreateCylinder('string spool badge', { diameter, height: depth, tessellation: 18 }, scene)
    disk.position.set(badgeX, badgeY, z)
    disk.rotation.x = Math.PI / 2
    decorate(disk, hex)
  }
  for (const z of [badgeZ - 0.09, badgeZ - 0.044, badgeZ + 0.002]) {
    ring('wound thread ridge', badgeX, badgeY, z, 0.535, 0.535, 0.023, '#a9854c')
  }
  rod('loose string on badge', [badgeX + 0.17, badgeY - 0.21, badgeZ + 0.039],
    [badgeX + 0.28, badgeY - 0.40, badgeZ + 0.041], 0.035, '#a9854c')
  for (const [i, hex] of ['#bbd07e', '#dd8a72', '#d7e5d8'].entries()) {
    const z = sz - 0.24 + i * 0.22
    cylinder('string spool flange', sx - 0.83, 1.075, z, 0.195, 0.195, 0.059, charcoal)
    cylinder('wound strings', sx - 0.83, 1.131, z, 0.143, 0.143, 0.098, hex)
    cylinder('string spool flange', sx - 0.83, 1.19, z, 0.185, 0.185, 0.039, charcoal)
  }
  const racketX = sx - 0.08
  const racketZ = sz + 0.12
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
    const line = beam('weaving string', a, b, 0.008, thread)
    line.parent = demo
    return line
  })
  const crank = new TransformNode('tensioner crank', scene)
  crank.parent = demo
  crank.position.set(sx + 0.75, 1.28, sz + 0.25)
  const metal = paint('tensioner lever', '#43555a')
  beam('crank lever', vector(0, 0, 0), vector(0.135, 0, 0), 0.024, metal).parent = crank
  ball('crank handle', 0.135, 0, 0.018, 0.044, 0.044, 0.079, metal).parent = crank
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

  // Low roofline behind the boundary. Clouds are stationary light geometry.
  for (const [i, x] of [-12, -6, 2.4, 9.4, 15.4].entries()) {
    const z = 40.2 + (i % 2) * 1.7
    const height = 2.4 + (i % 3) * 0.44
    block(i % 2 ? '#e2c1a0' : '#e9d5b5', x, height / 2, z, 5.6, height, 4.8)
    for (const side of [-1, 1]) block(i % 2 ? '#ac6659' : '#797b69', x, height + 0.4, z + side * 1.23,
      5.95, 0.14, 2.84).rotation.x = side * 0.29
    for (const windowX of [-1.42, 1.22]) block('#54747a', x + windowX, height - 0.58, z - 2.417, 0.76, 0.72, 0.035)
  }
  const cloud = paint('soft white cloud', '#fff9e7', 0.7)
  cloud.disableLighting = true
  cloud.emissiveColor.copyFromFloats(0.95, 0.97, 0.98)
  const clouds: Mesh[] = []
  for (const [x, y, z, size] of [[-6.1, 11.6, 16.8, 0.9], [5.3, 13.0, 16.1, 1.14], [-13, 10.8, 39, 1.4],
    [9, 12, 43, 1.5], [-17, 10.2, 20, 1.1], [18, 12.8, 23, 1.6]]) {
    for (const [dx, dy, w, h] of [[-1.5, 0, 2.4, 0.61], [-0.48, 0.32, 2.4, 1.04], [0.69, 0.19, 2.85, 0.89], [1.9, 0, 1.7, 0.60]]) {
      clouds.push(ball('cloud', x + dx * size, y + dy * size, z, w * size, h * size, 1.64 * size, cloud))
    }
  }
  return { signs, clouds, demo, stringAt }
}
