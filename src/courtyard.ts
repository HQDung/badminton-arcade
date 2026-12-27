import type { BlockPattern } from './blockStyle'
import { shadeCloud } from './cloudShape'
import { CreateTorus } from '@babylonjs/core/Meshes/Builders/torusBuilder'
import { Quaternion } from '@babylonjs/core/Maths/math.vector'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import type { Mesh } from '@babylonjs/core/Meshes/mesh'
import type { Scene } from '@babylonjs/core/scene'
import { gymSign } from './games/badminton/rendering/court/gym'
import { vector, type makeGeometry } from './geometry'
import { placed, roundedRect } from './roundShapes'
import * as build from './buildingShapes'
import * as items from './itemShapes'
import type { Piece } from './peopleShapes'
import { awning, headland, villageHouse } from './clubShapes'
import { bicycle, hipRoof, orangeHalf, spool } from './sceneryShapes'
import { scenery, stalls } from './walkmap'
import { anchors as juiceAnchors } from './assets/club/juice-stand.json'

export type StallFallback = 'juice' | 'strings' | 'stringMachine'

type Block = (hex: string, x: number, y: number, z: number, w: number, h: number, d: number, into?: Mesh[], pat?: BlockPattern) => Mesh

export function makeCourtyard(scene: Scene, geometry: ReturnType<typeof makeGeometry>, block: Block, decorate: (mesh: Mesh, hex: string) => void, selectFallback: (stall?: StallFallback) => void,
  put: (pieces: readonly Piece[], x: number, y: number, z: number, yaw?: number) => void) {
  const { paint, box, ball, blockBeam } = geometry
  const neutral = paint('courtyard props', '#ffffff')
  const cream = '#fff0d3'
  const wood = '#ac704f'
  const trim = '#326d69'
  const charcoal = '#334d54'
  const clay = '#cb604b'
  const signs: Mesh[] = []
  // A hoop, for the racket on the machine.
  const ring = (name: string, x: number, y: number, z: number, w: number, h: number, thickness: number,
    hex: string, horizontal = false, tilt = 0) => {
    const mesh = CreateTorus(name, { diameter: 1, thickness, tessellation: 36 }, scene)
    mesh.scaling.set(w, 1, h)
    if (!horizontal) mesh.rotationQuaternion = Quaternion.RotationAxis(vector(0, 0, 1), tilt)
      .multiply(Quaternion.RotationAxis(vector(1, 0, 0), Math.PI / 2))
    mesh.position.set(x, y, z)
    decorate(mesh, hex)
  }
  const rod = (name: string, a: [number, number, number], b: [number, number, number], width: number, hex: string) =>
    decorate(blockBeam(name, vector(...a), vector(...b), width, neutral), hex)
  const sign = (text: string, accent: string, x: number, y: number, z: number, w: number, h: number) =>
    signs.push(gymSign(scene, geometry, text, accent, x, y, z, w, h))

  // Shaded juice counter, with the ice chest and bottles facing the cross path.
  const juice = stalls.juice
  const jz = juice.counterZ
  selectFallback('juice')
  const [topX, topY, topZ] = juiceAnchors.fallbackCounterTop
  put(build.counter(2.3, topY, 0.98, wood, cream), juice.x + topX, 0, jz + topZ)
  for (const offset of [-1.12, 1.12]) {
    put([items.spun(trim, [[0, 0], [0.09, 0], [0.085, 0.05], [0.05, 0.1], [0.042, 3.0], [0, 3.02]], 0, 0, 0, 12)], juice.x + offset, 0, jz - 0.45)
    put([items.spun(trim, [[0, 0], [0.08, 0], [0.075, 0.05], [0.045, 0.1], [0.038, 2.68], [0, 2.7]], 0, 0, 0, 12)], juice.x + offset, 0, jz + 0.48)
  }
  put(awning(2.6, 3.16, -0.72, 1.45, 0.42, [clay, cream], 9, 0.2), juice.x, 0, jz)
  const [headerX, headerY, headerZ] = juiceAnchors.header
  sign('JUICE', '#ffedb3', juice.x + headerX, headerY, jz + headerZ, 1.36, 0.38)
  selectFallback()
  // Half an orange over the counter.
  const [sliceX, sliceY, sliceZ] = juiceAnchors.orangeSlice
  put(orangeHalf(), juice.x + sliceX, sliceY, jz + sliceZ)
  selectFallback('juice')
  // The ice chest: a round-cornered tub, a lid that overlaps it and a pull.
  put([items.bar('#5eb0ad', [[0, 0, 0, 0.33, 0.23], [0, 0.3, 0, 0.36, 0.26]], { sides: 24, square: 6, ends: 0.06 }), items.bar('#d1e6de', [[0, 0.29, 0, 0.385, 0.28], [0, 0.34, 0, 0.385, 0.28], [0, 0.37, 0, 0.35, 0.25]], { sides: 24, square: 6, ends: 0.1 }), items.bar(cream, [[-0.12, 0.24, 0.25, 0.018], [-0.09, 0.24, 0.29, 0.018], [0.09, 0.24, 0.29, 0.018], [0.12, 0.24, 0.25, 0.018]], { sides: 8, smooth: 2 })], juice.x - 0.63, 1.03, jz - 0.06)
  for (const [i, hex] of ['#edaa42', '#d3714e', '#96b764', '#f5bb54'].entries()) {
    const x = juice.x + 0.05 + i * 0.225
    const z = jz + (i % 2 ? 0.22 : 0.15)
    put(items.bottle(0.068, 0.38, hex, '#fff0cb', trim), x, 1.05, z)
  }
  put([items.bar(wood, [[0, 0, 0, 0.22, 0.14], [0, 0.09, 0, 0.25, 0.17]], { sides: 20, square: 5, ends: 0.05 })], juice.x + 0.87, 1.03, jz + 0.31)
  for (let i = 0; i < 6; i++) put([items.pebble(i % 2 ? '#f6a74a' : '#eb8533', 0, 0, 0, 0.142, 0.134, 0.142)], juice.x + 0.73 + i % 3 * 0.145,
    1.184 + Math.floor(i / 3) * 0.043, jz + 0.25 + Math.floor(i / 3) * 0.151)
  selectFallback()
  const [menuX, menuY, menuZ] = juiceAnchors.menu
  sign('ORANGE · GUAVA · LIME', '#f3d099', juice.x + menuX, menuY, jz + menuZ, 1.08, 0.21)

  const bikeRack = { x: (scenery.bike.x0 + scenery.bike.x1) / 2, z: (scenery.bike.z0 + scenery.bike.z1) / 2 }
  for (const [dx, dz, frame] of [[-0.13, -0.29, '#dd8f55'], [0.13, 0.28, '#57a895']] as const) put(bicycle(frame), bikeRack.x + dx, 0, bikeRack.z + dz)

  // The stringing counter is under the permanent right-hand canopy.
  const strings = stalls.strings
  const sz = strings.counterZ
  const sx = strings.x
  selectFallback('strings')
  put(build.counter(2.2, 1.03, 0.92, '#634f7f', '#b6815a'), sx, 0, sz)
  put([build.panel('#634f7f', roundedRect(2.24, 1.84, 0.12, 5), 0, 0, 0, 0.1), build.panel('#f7deb6', roundedRect(2.04, 1.62, 0.08, 4), 0, 0.02, 0.06, 0.04), ...[-0.9, 0.9].map((x) => items.bar('#634f7f', [[x, -1.05, -0.02, 0.05], [x, -0.8, -0.02, 0.045]], { sides: 10 }))], sx, 2.0, sz - 0.37)
  selectFallback()
  sign('RACKET STRINGING', '#e3cff4', sx - 0.38, 2.53, sz - 0.27, 1.14, 0.42)
  sign('20–28 LBS', '#f7deb6', sx - 0.37, 2.15, sz - 0.274, 1.04, 0.25)
  // A big reel of string on the wall, and three small ones on the counter.
  const facing = (pieces: readonly Piece[]) => pieces.map(({ hex, shape }) => ({ hex, shape: placed(shape, 0, 0, 0, [Math.PI / 2, 0, 0]) }))
  put(facing([
    items.spun('#634f7f', [[0, 0], [0.31, 0], [0.33, 0.02], [0.33, 0.05], [0.31, 0.07], [0, 0.07]], 0, 0, 0, 32),
    items.spun('#e5bd61', [[0, 0.06], [0.27, 0.06], [0.28, 0.085], [0.255, 0.1], [0.262, 0.125], [0.237, 0.14], [0.244, 0.165], [0.2, 0.18], [0, 0.18]], 0, 0, 0, 32),
    items.spun(charcoal, [[0, 0.17], [0.1, 0.17], [0.105, 0.19], [0.09, 0.205], [0, 0.205]], 0, 0, 0, 24), items.spun(cream, [[0, 0.2], [0.045, 0.2], [0.04, 0.215], [0, 0.22]], 0, 0, 0, 16),
  ]), sx + 0.57, 2.4, sz - 0.29)
  put([items.bar('#a9854c', [[0.2, -0.16, 0, 0.012], [0.27, -0.3, 0.02, 0.012], [0.22, -0.42, 0.02, 0.012], [0.3, -0.52, 0, 0.01]], { sides: 6 })], sx + 0.57, 2.4, sz - 0.18)
  for (const [i, hex] of ['#bbd07e', '#dd8a72', '#d7e5d8'].entries()) put(spool(0.095, 0.16, hex, charcoal), sx - 0.83, 1.05, sz - 0.24 + i * 0.22)
  const racketX = sx - 0.08
  const racketZ = sz + 0.12
  selectFallback('stringMachine')
  // The stringing machine: a cast base, a turntable, two clamps and the tension head.
  put([items.bar(charcoal, [[0, 0, 0, 0.6, 0.29], [0, 0.07, 0, 0.6, 0.29], [0, 0.13, 0, 0.5, 0.2]], { sides: 28, square: 5, ends: 0.06 }), items.spun('#629888', [[0, 0.12], [0.2, 0.12], [0.18, 0.15], [0.3, 0.17], [0.31, 0.2], [0.29, 0.22], [0, 0.22]], -0.22, 0, 0.04, 28), items.bar('#629888', [[-0.5, 0.2, 0.04, 0.05, 0.018], [0.44, 0.2, 0.04, 0.05, 0.018]], { sides: 12, square: 3, ends: 0.4 }),
    items.bar(charcoal, [[0.51, 0.08, 0, 0.14, 0.14], [0.51, 0.3, 0, 0.13, 0.13], [0.51, 0.36, 0, 0.1, 0.1]], { sides: 18, square: 4, ends: 0.1 })], sx + 0.14, 1.02, sz + 0.08)
  for (const side of [-1, 1]) put([items.bar(charcoal, [[0, 0, 0, 0.045, 0.06], [0, 0.1, 0, 0.032, 0.045], [-side * 0.03, 0.16, 0, 0.04, 0.075]], { sides: 12, square: 3, smooth: 3 })], racketX + side * 0.29, 1.18, racketZ)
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
  geometry.surface('crank handle', [items.bar('#43555a', [[0.135, 0, -0.02, 0.017], [0.135, 0, 0.02, 0.026], [0.135, 0, 0.066, 0.022]], { sides: 10, smooth: 2 }).shape], metal).parent = crank
  const jaw = geometry.surface('sliding tensioner jaw', [items.bar('#43555a', [[0, -0.05, 0, 0.055, 0.042], [0, 0.02, 0, 0.05, 0.04], [0, 0.05, 0.01, 0.03, 0.03]], { sides: 12, square: 3.5 }).shape], metal)
  jaw.position.set(racketX, 1.385, racketZ - 0.19)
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
  const villageWindows: Mesh[] = []
  const winMat = paint('village warm windows', '#ffd166', 1)
  winMat.disableLighting = true
  winMat.emissiveColor.copyFromFloats(1.0, 0.82, 0.40)

  // Terraced headland across the water on the +x side: stone sides, grass-green terrace tops.
  const villageOffsetX = 6
  put(headland(18, 2.44, 14, '#8f7566', '#4f7842', 1), 21 + villageOffsetX, -2.28, 53)
  put(headland(13, 1.24, 11, '#8f7566', '#5c7840', 4), 23.5 + villageOffsetX, 0.12, 54.5)
  put(headland(8, 1.24, 8, '#8f7566', '#4f7842', 9), 26 + villageOffsetX, 1.3, 56)

  const houses: readonly [number, number, number, number, number, number][] = [
    [14.8, 0.2, 52.5, 5.2, 3.2, 4.6],
    [15.2, 0.2, 47.9, 4.8, 2.8, 3.6],
    [19.3, 1.4, 50.6, 4.6, 2.7, 3.8],
    [19.8, 1.4, 56.5, 4.8, 3.0, 4.2],
    [24.5, 2.6, 54.5, 4.6, 2.9, 4.0],
    [27.5, 2.6, 58.5, 4.2, 2.6, 3.6],
  ]
  for (const [i, [originalX, hy, hz, hw, hh, hd]] of houses.entries()) {
    const hx = originalX + villageOffsetX
    // Terraced stone foundation for hillside houses
    if (hy > 0) put([items.bar('#8f7566', [[0, 0, 0, hw / 2 + 0.42, hd / 2 + 0.42], [0, hy, 0, hw / 2 + 0.28, hd / 2 + 0.28]], { sides: 28, square: 7, ends: 0.04 })], hx, 0, hz)
    put(villageHouse(hw, hh, hd, i % 2 ? '#e6c8a2' : '#efd8b6', i % 2 ? '#357573' : '#55758a'), hx, hy, hz)
    put(hipRoof(hw + 0.7, hd + 0.7, 1.35, i % 2 ? '#b85c48' : '#9c4e43', '#c96b52'), hx, hy + hh + 0.04, hz)
    // Glowing golden panes, facing the plaza and the sea.
    for (const side of [-1, 1]) villageWindows.push(box('bay window', hx - hw / 2 - 0.09, hy + 1.55, hz + side * 0.87, 0.05, 1, 0.76, winMat))
    for (const wx of [-1.45, 1.38]) villageWindows.push(box('village window glow', hx + wx, hy + hh - 0.85, hz - hd / 2 - 0.03, 0.68, 0.7, 0.05, winMat))
  }

  const cloudMaterial = paint('courtyard clouds', '#ffffff', 1)
  cloudMaterial.disableLighting = true
  cloudMaterial.fogEnabled = false
  const sunsetClouds: Mesh[] = []
  const horizonClouds: Mesh[] = []
  for (const [x, y, z, size] of [
    [-16, 19, -36, 2.4], [22, 21, -49, 2.8],
    [-80, 15, 19, 2.7], [-69, 12, 39, 1.6], [78, 16, 24, 2.1],
    [-10.8, 16.8, 8.5, 1.05], [12.6, 19.7, 6.8, 1.2],
    [-24, 19, 49, 1.4], [20, 22, 55, 1.5], [-41, 23, 70, 1.8],
    [40, 25, 75, 1.75], [-63, 26, 101, 2.3], [65, 29, 112, 2.3],
    [-23, 31, 116, 1.65], [25, 35, 122, 1.9], [-52, 32, 94, 1.8],
    [15, 39, 105, 1.8], [0, 35, 80, 1.4],
  ]) {
    for (const [dx, dy, dz, w, h, d] of [
      [-0.35, 0.22, 0, 4.7, 1.34, 2.5],
      [1.8, 0.12, 0.26, 2.9, 0.94, 1.85],
      [-1.8, 0.34, 0.21, 2.05, 0.96, 1.7],
      [-0.55, 0.73, -0.16, 2.9, 0.72, 1.7],
    ]) {
      const puff = ball('sunset cloud lobe', x + dx * size, y + dy * size, z + dz * size,
        w * size, h * size, d * size, cloudMaterial, 8)
      sunsetClouds.push(shadeCloud(puff, y - 0.55 * size, y + 0.24 * size, y + 0.96 * size))
    }
  }
  const summitCloud: Mesh[] = []
  const cloudX = -47, cloudY = 35.5, cloudZ = -67
  for (const [dx, dy, dz, sx, sy, sz] of [
    [-1.65, 0.18, 0, 1.65, 0.9, 1.65], [-0.55, 0.55, 0, 2.25, 1.77, 1.95],
    [0.75, 0.42, -0.05, 2, 1.45, 1.8], [1.75, 0.2, 0, 1.45, 0.95, 1.5],
  ]) {
    const puff = ball('summit cloud lobe', cloudX + dx, cloudY + dy, cloudZ + dz, sx, sy, sz, cloudMaterial, 8)
    summitCloud.push(shadeCloud(puff, cloudY - 0.38, cloudY + 0.18, cloudY + 0.76))
  }
  // Overlap shallow lobes along the horizon, with a warmer shadow at the lower edge.
  for (const [x, y, z, size] of [[-66, 8, 27, 0.58], [64, 10, 28, 0.7], [-51, 13.5, 108, 0.65], [44, 15, 128, 0.72]]) {
    for (const [dx, dy, w, h] of [[-4, 0.05, 18, 0.95], [5.5, -0.06, 15, 0.69]]) {
      const puff = ball('horizon cloud lobe', x + dx * size, y + dy * size, z, w * size, h * size, 3 * size, cloudMaterial, 8)
      horizonClouds.push(shadeCloud(puff, y - 0.66 * size, y + 0.02 * size, y + 0.75 * size))
    }
  }
  return { signs, sunsetClouds, horizonClouds, summitCloud, villageWindows, winMat, demo, stringAt }
}
