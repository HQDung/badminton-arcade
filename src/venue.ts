import { VertexBuffer } from '@babylonjs/core/Buffers/buffer'
import { Color3 } from '@babylonjs/core/Maths/math.color'
import { DynamicTexture } from '@babylonjs/core/Materials/Textures/dynamicTexture'
import { Matrix, Quaternion, Vector3 } from '@babylonjs/core/Maths/math.vector'
import '@babylonjs/core/Meshes/thinInstanceMesh'
import { Mesh } from '@babylonjs/core/Meshes/mesh'
import { CreateGround } from '@babylonjs/core/Meshes/Builders/groundBuilder'
import { CreatePlane } from '@babylonjs/core/Meshes/Builders/planeBuilder'
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import type { Scene } from '@babylonjs/core/scene'
import type { CourtArchitecture } from './courtArchitecture'
import { isPressureRimActive, streakSignTier } from './feel'
import { sailboatX } from './outdoor'
import { makeOceanRippleTexture, makePlazaPaverTexture, makeSunsetSkyDome } from './sunsetSky'
import { gymSign, type makeGym } from './gym'
import { color, vector } from './geometry'
import type { Point } from './game'
import type { makeGeometry } from './geometry'

const rand = (i: number) => {
  const h = Math.sin(i * 127.1 + 311.7) * 43758.5453
  return h - Math.floor(h)
}

// Open-air coastal sunset terrace around the singles court (Sunset Resort voxel look).
export function makeVenue(scene: Scene, geometry: ReturnType<typeof makeGeometry>,
  _gym: ReturnType<typeof makeGym>, architecture: CourtArchitecture) {
  const { paint, box, blockBeam } = geometry
  const existing = new Set(scene.meshes)

  function tintMesh(mesh: Mesh, hex: string) {
    const { r, g, b } = Color3.FromHexString(hex)
    const colors = new Float32Array(mesh.getTotalVertices() * 4)
    for (let i = 0; i < colors.length; i += 4) colors.set([r, g, b, 1], i)
    mesh.setVerticesData(VertexBuffer.ColorKind, colors)
    return mesh
  }

  // Static voxel terrace (stone, wood, hedges, stalls, village): every block is vertex-tinted into one mesh.
  const worldMaterial = paint('coastal terrace blocks', '#ffffff', 0.04)
  const worldParts: Mesh[] = []
  function worldBlock(hex: string, x: number, y: number, z: number, w: number, h: number, d: number, yaw = 0, pitch = 0) {
    const mesh = tintMesh(box('world block', x, y, z, w, h, d, worldMaterial), hex)
    mesh.rotation.y = yaw
    mesh.rotation.x = pitch
    worldParts.push(mesh)
    return mesh
  }
  function beamBlock(hex: string, a: Vector3, b: Vector3, width: number) {
    worldParts.push(tintMesh(blockBeam('world beam', a, b, width, worldMaterial), hex))
  }

  // Warm glowing lanterns and windows: one emissive mesh, brightened by setAtmosphere.
  const glowMaterial = paint('coastal lantern glow', '#ffd77a', 0.75)
  glowMaterial.disableLighting = true
  const glowParts: Mesh[] = []
  function glowBlock(x: number, y: number, z: number, w: number, h: number, d: number, yaw = 0) {
    const mesh = box('lantern glow', x, y, z, w, h, d, glowMaterial)
    mesh.rotation.y = yaw
    glowParts.push(mesh)
  }

  // Local frame helper: place blocks relative to an anchor rotated about Y.
  function frame(ox: number, oz: number, yaw = 0) {
    const c = Math.cos(yaw)
    const s = Math.sin(yaw)
    const wx = (lx: number, lz: number) => ox + lx * c + lz * s
    const wz = (lx: number, lz: number) => oz - lx * s + lz * c
    return {
      b: (hex: string, lx: number, y: number, lz: number, w: number, h: number, d: number, pitch = 0) =>
        worldBlock(hex, wx(lx, lz), y, wz(lx, lz), w, h, d, yaw, pitch),
      glow: (lx: number, y: number, lz: number, w: number, h: number, d: number) =>
        glowBlock(wx(lx, lz), y, wz(lx, lz), w, h, d, yaw),
    }
  }
  type Frame = ReturnType<typeof frame>

  const stone = ['#bdb19b', '#aea089', '#c4b8a1']
  const woodDark = '#6b4528'
  const woodMid = '#8b5a36'
  const woodLight = '#b4764a'
  const greens = ['#3f7a3a', '#4d8c3f', '#357033', '#5a9a46']

  // Terrace body, water-edge stone lip and white sea foam.
  worldBlock('#8d7466', 0, -0.345, 2, 23.4, 0.55, 28.6)
  worldBlock('#b9ad98', 0, -0.2, -12.4, 23.8, 0.32, 0.3)
  worldBlock('#f4fcff', 0, -0.5, -12.85, 25, 0.04, 0.5)
  for (const side of [-1, 1]) {
    worldBlock('#b9ad98', side * 11.85, -0.2, 2, 0.3, 0.32, 28.8)
    worldBlock('#f4fcff', side * 12.25, -0.5, 2, 0.5, 0.04, 29.4)
  }
  for (let i = 0; i < 16; i++) {
    worldBlock('#dff4f8', -12 + i * 1.6, -0.5, -13.6 - i % 3 * 0.4, 0.9, 0.04, 0.18)
  }

  // Low stone-and-wood seafront balustrade with glowing lantern pillars.
  function balustradeRun(alongX: boolean, fixed: number, from: number, to: number) {
    const length = to - from
    const mid = (from + to) / 2
    const put = (hex: string, a: number, y: number, along: number, depth: number, h: number) =>
      alongX ? worldBlock(hex, a, y, fixed, along, h, depth) : worldBlock(hex, fixed, y, a, depth, h, along)
    for (let a = from, i = 0; a < to - 0.01; a += 1.2, i++) {
      const seg = Math.min(1.2, to - a)
      put(stone[i % 3], a + seg / 2, 0.21, seg, 0.42, 0.42)
    }
    put(woodMid, mid, 0.96, length, 0.16, 0.07)
    for (let a = from + 0.17; a < to; a += 0.34) put(woodLight, a, 0.69, 0.07, 0.07, 0.5)
  }
  balustradeRun(true, -11.7, -11.3, 11.3)
  for (const side of [-1, 1]) balustradeRun(false, side * 11.3, -11.7, 2.7)

  function lanternPillar(x: number, z: number) {
    worldBlock('#b3a58f', x, 0.5, z, 0.56, 1.0, 0.56)
    worldBlock('#c9bda6', x, 1.04, z, 0.66, 0.08, 0.66)
    glowBlock(x, 1.34, z, 0.34, 0.44, 0.34)
    for (const dx of [-1, 1]) for (const dz of [-1, 1]) worldBlock(woodDark, x + dx * 0.19, 1.34, z + dz * 0.19, 0.05, 0.46, 0.05)
    worldBlock('#5b3a22', x, 1.62, z, 0.46, 0.07, 0.46)
    worldBlock('#5b3a22', x, 1.7, z, 0.12, 0.1, 0.12)
  }
  for (let i = 0; i < 7; i++) lanternPillar(-10.8 + i * 3.6, -11.7)
  for (const side of [-1, 1]) {
    lanternPillar(side * 11.3, -11.7)
    for (const z of [-8.1, -4.5, -0.9, 2.7]) lanternPillar(side * 11.3, z)
  }

  // Stone lantern pedestals at the court corners.
  function pedestal(x: number, z: number) {
    worldBlock('#a89a84', x, 0.14, z, 0.8, 0.28, 0.8)
    worldBlock('#c4b8a1', x, 0.62, z, 0.6, 0.68, 0.6)
    worldBlock('#d3c8b0', x, 1.0, z, 0.7, 0.08, 0.7)
    glowBlock(x, 1.28, z, 0.42, 0.48, 0.42)
    worldBlock('#9c8f78', x, 1.58, z, 0.54, 0.12, 0.54)
  }
  for (const side of [-1, 1]) {
    pedestal(side * 5.55, -10.4)
    pedestal(side * 5.7, -0.9)
  }

  // Trimmed voxel boxwood hedges in brick curbs along the court apron.
  function hedge(x: number, z0: number, z1: number) {
    for (let z = z0, i = 0; z < z1 - 0.01; z += 0.5, i++) {
      const zc = z + 0.25
      worldBlock(i % 2 ? '#a8553f' : '#b8654d', x, 0.15, zc, 0.6, 0.3, 0.5)
      const h = 0.46 + rand(i + x * 7) * 0.14
      worldBlock(greens[i % 4], x, 0.3 + h / 2, zc, 0.54, h, 0.5)
      worldBlock(greens[(i + 2) % 4], x + (rand(i * 3 + x) - 0.5) * 0.3, 0.3 + h + 0.05, zc, 0.22, 0.12, 0.22)
    }
  }
  hedge(-5.15, -7.2, -2)
  hedge(5.15, -8.9, -2)

  function flowerbed(x: number, z: number, w: number) {
    worldBlock('#a8553f', x, 0.17, z, w, 0.34, 0.8)
    worldBlock('#5b3a28', x, 0.36, z, w - 0.14, 0.06, 0.66)
    const palette = ['#e86fa6', '#f2a0c8', '#f6c844', '#f7e082']
    for (let gx = 0; gx < w / 0.24 - 1; gx++) {
      for (let gz = 0; gz < 3; gz++) {
        const i = gx * 3 + gz + x * 5
        const fx = x - w / 2 + 0.2 + gx * 0.24
        const fz = z - 0.22 + gz * 0.22
        worldBlock('#4d8c3f', fx, 0.5, fz, 0.05, 0.2, 0.05)
        worldBlock(palette[Math.floor(rand(i) * 4)], fx, 0.64 + rand(i + 9) * 0.06, fz, 0.15, 0.12, 0.15)
      }
    }
  }
  flowerbed(-9.4, -2.8, 2.2)
  flowerbed(9.4, -3.4, 2.2)

  function bench(x: number, z: number, yaw: number) {
    const g = frame(x, z, yaw)
    g.b(woodLight, 0, 0.46, 0, 1.5, 0.06, 0.44)
    g.b(woodMid, 0, 0.82, -0.2, 1.5, 0.3, 0.05)
    for (const dx of [-0.65, 0.65]) {
      g.b('#4a3326', dx, 0.22, 0.12, 0.08, 0.44, 0.08)
      g.b('#4a3326', dx, 0.35, -0.2, 0.08, 0.7, 0.08)
    }
  }
  bench(7.2, -5.3, -Math.PI / 2)

  function shuttle(g: Frame, lx: number, y: number, lz: number, s: number) {
    g.b('#e3b07a', lx, y, lz, 0.1 * s, 0.08 * s, 0.04 * s)
    for (const [i, w] of [0.14, 0.2, 0.26, 0.32].entries()) g.b('#fffdf4', lx, y + (0.075 + i * 0.07) * s, lz, w * s, 0.07 * s, 0.03 * s)
    g.b('#c8473d', lx, y + 0.38 * s, lz, 0.34 * s, 0.03 * s, 0.032 * s)
  }

  // Wooden badminton entrance archway: chunky timber posts on stone plinths, carved emblem, banners and lanterns.
  const gate = frame(-7.0, -8.0)
  for (const side of [-1, 1]) {
    const x = side * 1.35
    gate.b('#a89a84', x, 0.12, 0, 1.1, 0.24, 1.1)
    gate.b('#b3a58f', x, 0.62, 0, 0.92, 0.76, 0.92)
    gate.b('#c4b8a1', x, 1.04, 0, 1.0, 0.1, 1.0)
    gate.b('#9c8f78', x - 0.3, 0.45, 0.47, 0.3, 0.3, 0.04)
    gate.b(woodDark, x, 2.6, 0, 0.6, 3.2, 0.6)
    gate.b('#7b5232', x, 2.6, 0.31, 0.2, 3.2, 0.05)
    for (const y of [1.5, 2.2]) gate.b('#4a3326', x, y, 0.32, 0.66, 0.08, 0.06)
    gate.b('#4a3326', x + side * 0.5, 3.0, 0.2, 0.6, 0.1, 0.1)
    gate.b('#4a3326', x + side * 0.72, 2.72, 0.2, 0.06, 0.5, 0.06)
    gate.glow(x + side * 0.72, 2.3, 0.2, 0.4, 0.56, 0.4)
    gate.b('#4a3326', x + side * 0.72, 2.02, 0.2, 0.46, 0.07, 0.46)
    gate.b('#4a3326', x + side * 0.72, 2.6, 0.2, 0.46, 0.07, 0.46)
    gate.b('#2c8c86', x - side * 0.95, 3.35, 0.2, 0.46, 1.5, 0.06)
    gate.b('#f7f3e6', x - side * 0.95, 3.0, 0.24, 0.46, 0.16, 0.03)
    gate.b('#2c8c86', x - side * 0.95, 2.52, 0.2, 0.2, 0.2, 0.06, 0.8)
  }
  gate.b('#7a4d2f', 0, 4.2, 0, 4.0, 0.5, 0.56)
  gate.b('#5b3a22', 0, 4.52, 0, 4.2, 0.14, 0.64)
  for (const side of [-1, 1]) {
    beamBlock(woodMid, vector(-7.0 + side * 1.35, 3.4, -8.0 + 0.3), vector(-7.0 + side * 0.65, 4.0, -8.0 + 0.3), 0.2)
    gate.b('#5b3a22', side * 1.98, 4.2, 0, 0.3, 0.5, 0.62)
  }
  gate.b('#a5502f', 0, 5.3, 0, 3.0, 1.3, 0.24)
  gate.b('#e0b878', 0, 5.3, 0.13, 3.14, 0.07, 0.05)
  gate.b('#e0b878', 0, 5.3 + 0.62, 0.13, 3.14, 0.07, 0.05)
  gate.b('#e0b878', 0, 5.3 - 0.62, 0.13, 3.14, 0.07, 0.05)
  for (const side of [-1, 1]) {
    gate.b('#e0b878', side * 1.07, 5.3, 0.14, 0.9, 0.9, 0.04)
    gate.b('#35574f', side * 1.07, 5.3, 0.17, 0.74, 0.74, 0.04)
    for (const o of [-0.22, 0, 0.22]) {
      gate.b('#d9c690', side * 1.07 + o, 5.3, 0.2, 0.04, 0.74, 0.03)
      gate.b('#d9c690', side * 1.07, 5.3 + o, 0.2, 0.74, 0.04, 0.03)
    }
  }
  shuttle(gate, 0, 4.85, 0.16, 3.2)
  gate.b('#4a3326', 0, 3.55, 0.1, 0.03, 0.9, 0.03)
  gate.glow(0, 3.0, 0.1, 0.34, 0.46, 0.34)
  for (const side of [-1, 1]) {
    gate.b('#4a3326', side * 0.8, 3.55, 0.1, 0.03, 0.9, 0.03)
    gate.glow(side * 0.8, 3.1, 0.1, 0.26, 0.36, 0.26)
  }

  // Three badminton rackets leaning against the archway plinth.
  for (let i = 0; i < 3; i++) {
    const base = vector(-6.45 + i * 0.3, 0.02, -7.05)
    const dir = vector(0.09 * (i - 1), 1, -0.3).normalize()
    const side = Vector3.Cross(dir, vector(0, 0, 1)).normalize()
    const hex = ['#d94a3d', '#3d86d9', '#2c8c86'][i]
    beamBlock('#e0b878', base, base.add(dir.scale(0.5)), 0.05)
    beamBlock('#d8d8d0', base.add(dir.scale(0.5)), base.add(dir.scale(0.78)), 0.03)
    const center = base.add(dir.scale(1.0))
    const ring = Array.from({ length: 10 }, (_, k) => {
      const a = k / 10 * Math.PI * 2
      return center.add(side.scale(Math.cos(a) * 0.17)).add(dir.scale(Math.sin(a) * 0.23))
    })
    for (let k = 0; k < 10; k++) beamBlock(hex, ring[k], ring[(k + 1) % 10], 0.045)
    beamBlock('#f3f3f3', center.add(dir.scale(-0.21)), center.add(dir.scale(0.21)), 0.012)
    beamBlock('#f3f3f3', center.add(side.scale(-0.15)), center.add(side.scale(0.15)), 0.012)
  }

  // Gnarled voxel hero trees with hanging lanterns.
  function tree(x: number, z: number, s: number, lanterns: boolean, lean = 0, lift = 0) {
    const cx = x + lean
    for (let i = 0; i < 7 + Math.round(lift / 0.5); i++) {
      const w = Math.max(0.5, 0.9 - i * 0.05) * s
      worldBlock(i % 2 ? '#7b5232' : woodDark, x + Math.sin(i * 1.7) * 0.18 * s + lean * Math.max(0, i - 4) * 0.12, (0.3 + i * 0.5) * s, z + Math.cos(i * 2.3) * 0.12 * s, w, 0.5 * s, w)
    }
    for (const [dx, dz] of [[0.5, 0.2], [-0.45, 0.3], [0.1, -0.5]]) worldBlock(woodDark, x + dx * s, 0.12 * s, z + dz * s, 0.38 * s, 0.24 * s, 0.38 * s)
    beamBlock(woodDark, vector(x, (2.2 + lift) * s, z), vector(cx + 1.5 * s, (3.4 + lift) * s, z + 0.2 * s), 0.3 * s)
    beamBlock(woodDark, vector(x, (2.6 + lift) * s, z), vector(cx - 1.5 * s, (3.5 + lift) * s, z - 0.1 * s), 0.28 * s)
    for (const [i, [layer, radius]] of [[3.9, 2.3], [4.6, 2.1], [5.2, 1.4]].entries()) {
      const step = 0.85 * s
      for (let dx = -3; dx <= 3; dx++) {
        for (let dz = -3; dz <= 3; dz++) {
          const r = Math.hypot(dx, dz) * step
          const n = rand(i * 49 + dx * 7 + dz * 13 + x)
          if (r > radius * s || n < 0.18) continue
          worldBlock(greens[Math.floor(n * 4)], cx + dx * step, (layer + lift) * s, z + dz * step, 0.9 * s, 0.7 * s, 0.9 * s)
        }
      }
    }
    if (!lanterns) return
    for (const [dx, dz, drop] of [[-1.5, 0.9, 0.5], [0.3, 1.5, 0.9], [1.7, 0.4, 0.3], [-0.6, -1.2, 0.7]]) {
      const lx = cx + dx
      const lz = z + dz
      const top = (3.7 + lift) * s
      worldBlock('#4a3326', lx, top - drop / 2, lz, 0.025, drop, 0.025)
      glowBlock(lx, top - drop - 0.12, lz, 0.22, 0.3, 0.22)
    }
  }
  tree(-10.3, -10.5, 1, true, 2.0, 0.4)
  tree(9.6, -7.4, 0.8, false, -1, 0.6)

  // Coastal stalls flanking the court: wooden counter, striped awning, hanging lanterns and goods.
  function stall(cx: number, cz: number, stripe: string, goods: 'produce' | 'drinks') {
    const g = frame(cx, cz)
    g.b(woodMid, 0, 0.48, 0, 2.2, 0.96, 0.9)
    for (let i = -4; i <= 4; i++) g.b(i % 2 ? woodLight : '#a06a40', i * 0.24, 0.5, 0.46, 0.2, 0.8, 0.04)
    g.b('#c99562', 0, 0.99, 0, 2.4, 0.08, 1.05)
    for (const side of [-1, 1]) {
      g.b(woodDark, side * 1.15, 1.4, -0.5, 0.14, 2.8, 0.14)
      g.b(woodDark, side * 1.15, 1.15, 0.5, 0.12, 2.3, 0.12)
    }
    g.b('#7a4d2f', 0, 1.55, -0.5, 2.3, 0.08, 0.14)
    g.b('#7a4d2f', 0, 1.05, -0.5, 2.3, 0.08, 0.14)
    for (let i = 0; i < 8; i++) {
      const x = (i - 3.5) * 0.3
      const hex = i % 2 ? '#f7f3e6' : stripe
      g.b(hex, x, 2.62, 0, 0.3, 0.07, 1.25, 0.3)
      g.b(hex, x, 2.34, 0.6, 0.3, 0.22, 0.06)
    }
    for (const side of [-1, 1]) {
      g.b('#4a3326', side * 0.95, 2.18, 0.58, 0.025, 0.2, 0.025)
      g.glow(side * 0.95, 1.98, 0.58, 0.16, 0.22, 0.16)
    }
    g.b('#4a3326', 0, 2.14, -0.2, 0.025, 0.4, 0.025)
    g.glow(0, 1.88, -0.2, 0.16, 0.22, 0.16)
    for (let i = 0; i < 7; i++) {
      const x = (i - 3) * 0.28
      if (goods === 'produce') {
        g.b(['#f08a3c', '#d9453b', '#8fbf4f', '#f6c844'][i % 4], x, 1.12, 0.1 + (i % 2) * 0.16, 0.17, 0.17, 0.17)
        g.b('#a06a40', x, 1.07, 0.1 + (i % 2) * 0.16, 0.24, 0.08, 0.24)
      } else {
        g.b('#f7f3e6', x, 1.12, 0.1 + (i % 2) * 0.16, 0.11, 0.17, 0.11)
        g.b(i % 2 ? '#2c9a94' : '#f6c844', x, 1.23, 0.1 + (i % 2) * 0.16, 0.13, 0.04, 0.13)
      }
    }
    return g
  }
  stall(-8.2, -10.6, '#c8473d', 'produce')
  stall(8.3, -10.0, '#2f8f8a', 'drinks')

  // Shuttlecock A-frame sign by the left stall.
  const aframe = frame(-6.5, -9.7, 0.2)
  for (const [dz, tilt] of [[0.07, -0.16], [-0.07, 0.16]] as const) aframe.b(woodMid, 0, 0.46, dz, 0.64, 0.92, 0.05, tilt)
  aframe.b('#f5ead0', 0, 0.5, 0.13, 0.5, 0.7, 0.02, -0.16)
  shuttle(aframe, 0, 0.3, 0.15, 1.6)

  // Iced-drink cup sign and wooden stools by the right stall.
  const cupSign = frame(6.2, -9.1, -0.2)
  cupSign.b(woodMid, 0, 0.46, 0, 0.64, 0.92, 0.05)
  cupSign.b('#f5ead0', 0, 0.5, 0.03, 0.5, 0.7, 0.02)
  cupSign.b('#f7f3e6', 0, 0.42, 0.045, 0.2, 0.3, 0.02)
  cupSign.b('#2c9a94', 0, 0.54, 0.05, 0.22, 0.06, 0.02)
  cupSign.b('#f08a3c', 0, 0.72, 0.045, 0.04, 0.2, 0.02)
  for (const [x, z] of [[6.3, -7.4], [7.0, -6.7], [7.7, -8.1]]) {
    worldBlock('#b9794a', x, 0.5, z, 0.4, 0.07, 0.4)
    for (const [lx, lz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) worldBlock('#8c5634', x + lx * 0.15, 0.24, z + lz * 0.15, 0.06, 0.48, 0.06)
  }

  // Hillside coastal village (stepped terracotta roofs, warm glowing windows) behind the left of the plaza.
  for (const [i, [cx, cz, w, d, top]] of ([[-14.5, -28, 14, 8, 0.8], [-16, -32.5, 14, 8, 2.0], [-17.5, -37, 16, 8, 3.3]] as const).entries()) {
    worldBlock('#a58463', cx, (top - 0.6) / 2, cz, w, top + 0.6, d)
    worldBlock('#6aa04f', cx, top - 0.08, cz, w, 0.16, d)
    for (let k = 0; k < 3; k++) {
      const hx = cx - w / 2 + 2.4 + k * 4.4
      const hz = cz + d / 2 - 2
      const h = 2.0 + ((i + k) % 2) * 0.5
      worldBlock(k % 2 ? '#e6c8a2' : '#efd8b6', hx, top + h / 2, hz, 3.2, h, 2.6)
      const roof = (i + k) % 2 ? '#b85c48' : '#9c4e43'
      worldBlock(roof, hx, top + h + 0.2, hz, 3.6, 0.4, 3.0)
      worldBlock(roof, hx, top + h + 0.55, hz, 2.6, 0.34, 2.1)
      worldBlock('#c96b52', hx, top + h + 0.85, hz, 1.6, 0.26, 1.2)
      for (const wx of [-0.8, 0.8]) {
        worldBlock('#5c3d32', hx + wx, top + h * 0.6, hz + 1.31, 0.62, 0.6, 0.04)
        glowBlock(hx + wx, top + h * 0.6, hz + 1.34, 0.46, 0.44, 0.03)
      }
    }
  }

  // Layered stepped coastal mountains across the distant ocean horizon (0 extra draw calls).
  const mountainTiers = ['#2e543a', '#3f4b73', '#6a5a86', '#cf7f7a', '#e39a7b']
  for (const [mx, mz, bw, ph, lean] of [
    [-54, -96, 36, 15, 1], [-24, -104, 30, 19, -1], [36, -102, 32, 14, 1], [66, -90, 30, 12, -1],
    [-70, -66, 22, 8, -1], [44, -72, 22, 8, 1],
  ] as const) {
    for (const [k, hex] of mountainTiers.entries()) {
      const w = bw * (1 - 0.17 * k)
      const h = ph / 5
      worldBlock(hex, mx + lean * k * bw * 0.04, k * h + h / 2 - 0.5, mz, w, h, w * 0.7)
    }
  }
  const worldMesh = Mesh.MergeMeshes(worldParts, true, true)
  if (worldMesh) {
    worldMesh.name = 'coastal terrace'
    worldMesh.isPickable = false
    worldMesh.freezeWorldMatrix()
  }
  const glowMesh = Mesh.MergeMeshes(glowParts, true, true)
  if (glowMesh) {
    glowMesh.name = 'coastal lanterns'
    glowMesh.isPickable = false
    glowMesh.freezeWorldMatrix()
  }

  // Warm cobblestone plaza apron around the court.
  const paverMaterial = paint('coastal plaza pavers', '#ffffff')
  paverMaterial.emissiveColor = color('#3a1f0e')
  paverMaterial.diffuseTexture = makePlazaPaverTexture(scene, 23.2 / 1.6, 28.4 / 1.6)
  const plaza = CreateGround('coastal plaza apron', { width: 23.2, height: 28.4 }, scene)
  plaza.position.set(0, -0.05, 2)
  plaza.material = paverMaterial
  plaza.isPickable = false

  // Close coastal ocean with animated pixel ripples.
  const ripples = makeOceanRippleTexture(scene, 45, 31)
  const oceanMaterial = paint('coastal ocean', '#ffffff', 0.3)
  oceanMaterial.diffuseTexture = ripples.texture
  const ocean = CreateGround('coastal ocean', { width: 360, height: 250 }, scene)
  ocean.position.set(0, -0.52, -105)
  ocean.material = oceanMaterial
  ocean.isPickable = false

  // Seamless spherical sunset sky dome synchronized with plaza + smooth transition to starry night.
  const skyDome = makeSunsetSkyDome(scene, 145, 0, -10)

  // Glowing sunset voxel sun + golden shimmer path on the ocean (1 draw call, fades into night).
  const courtSunMat = paint('coastal sunset sun', '#ffffff', 1)
  courtSunMat.disableLighting = true
  courtSunMat.fogEnabled = false
  const courtSunParts: Mesh[] = [
    tintMesh(box('court sun core', 12, 5.8, -112, 10, 10, 2, courtSunMat), '#fff6c2'),
    tintMesh(box('court sun inner', 12, 5.8, -113, 14, 14, 1.6, courtSunMat), '#ffe27e'),
    tintMesh(box('court sun mid', 12, 5.8, -114, 19, 19, 1.3, courtSunMat), '#ffc96a'),
    tintMesh(box('court sun outer', 12, 5.8, -115, 26, 26, 1.0, courtSunMat), '#ffb865'),
  ]
  for (let i = 0; i < 14; i++) {
    const t = i / 13
    courtSunParts.push(tintMesh(
      box('court ocean shimmer', 12 - t * 5 + Math.sin(i * 2.1) * 1.2, -0.50, -104 + t * 90, 3.5 + t * 6.5, 0.04, 1.6 + t * 0.6, courtSunMat),
      i % 2 === 0 ? '#ffe484' : '#ffa74a',
    ))
  }
  const courtSunMesh = Mesh.MergeMeshes(courtSunParts, true, true)
  if (courtSunMesh) {
    courtSunMesh.name = 'coastal sunset sun'
    courtSunMesh.isPickable = false
    courtSunMesh.freezeWorldMatrix()
  }

  // Asymmetric 3-tone sunset voxel clouds well above the horizon and shuttle trajectory — 1 draw call.
  const cloudMaterial = paint('stadium voxel clouds', '#ffffff')
  cloudMaterial.disableLighting = true
  cloudMaterial.emissiveColor.copyFromFloats(1, 1, 1)
  cloudMaterial.fogEnabled = false
  const cloudParts: Mesh[] = []
  function cloudBlock(hex: string, x: number, y: number, z: number, w: number, h: number, d: number) {
    cloudParts.push(tintMesh(box('voxel cloud', x, y, z, w, h, d, cloudMaterial), hex))
  }
  for (const [cx, cy, cz, scaleX] of [
    [-21, 18.8, -54, 1.05],
    [-4.5, 21.4, -64, 0.95],
    [16, 19.2, -56, 1.1],
    [-12, 26.8, -62, 0.88],
    [11, 28.4, -66, 0.82],
    [32, 17.5, -50, 0.85],
    [-34, 17.2, -48, 0.9],
  ]) {
    cloudBlock('#a95978', cx, cy - 0.14, cz, 8.8 * scaleX, 0.42, 3.6)
    cloudBlock('#ff9f5a', cx - 0.5 * scaleX, cy + 0.42, cz, 7.6 * scaleX, 0.78, 3.2)
    cloudBlock('#ffd89b', cx - 1.2 * scaleX, cy + 1.12, cz - 0.25, 4.8 * scaleX, 0.62, 2.5)
  }
  const cloudsMesh = Mesh.MergeMeshes(cloudParts, true, true)
  if (cloudsMesh) {
    cloudsMesh.name = 'stadium clouds'
    cloudsMesh.isPickable = false
    cloudsMesh.freezeWorldMatrix()
  }

  // Blocky Minecraft voxel stars across the upper sky dome in front of camera — 1 draw call (night only).
  const starMaterial = paint('stadium voxel stars', '#ffffff')
  starMaterial.disableLighting = true
  starMaterial.emissiveColor.copyFromFloats(1, 1, 1)
  starMaterial.fogEnabled = false
  starMaterial.alpha = 0
  const starParts: Mesh[] = []
  const starPalette = ['#ffffff', '#dceeff', '#c4e0ff', '#fff3c4']
  for (let i = 0; i < 72; i++) {
    const h1 = Math.sin(i * 127.1 + 311.7) * 43758.5453
    const h2 = Math.sin(i * 269.5 + 183.3) * 43758.5453
    const h3 = Math.sin(i * 419.2 + 73.1) * 43758.5453
    const u = h1 - Math.floor(h1)
    const v = h2 - Math.floor(h2)
    const w = h3 - Math.floor(h3)
    const sx = (u - 0.5) * 86
    const sy = 15.2 + v * 20.5
    const sz = -68 + w * 32
    const size = i % 7 === 0 ? 0.48 : i % 3 === 0 ? 0.34 : 0.24
    starParts.push(tintMesh(box('voxel star', sx, sy, sz, size, size, size, starMaterial), starPalette[i % starPalette.length]))
  }
  const starsMesh = Mesh.MergeMeshes(starParts, true, true)
  if (starsMesh) {
    starsMesh.name = 'stadium night stars'
    starsMesh.isPickable = false
    starsMesh.setEnabled(false)
    starsMesh.freezeWorldMatrix()
  }

  // Wooden sign gantry behind the court: "Sân đấu đơn" board (the streak LED sign sits above it).
  const gantry = frame(0, -11.0)
  for (const side of [-1, 1]) {
    gantry.b('#a89a84', side * 3.05, 0.2, 0, 1.0, 0.4, 0.9)
    gantry.b('#b3a58f', side * 3.05, 0.7, 0, 0.84, 0.6, 0.76)
    gantry.b(woodDark, side * 3.05, 3.0, 0, 0.5, 4.4, 0.5)
    gantry.b('#7b5232', side * 3.05, 3.0, 0.26, 0.16, 4.4, 0.04)
    gantry.glow(side * 3.05, 5.45, 0, 0.34, 0.46, 0.34)
    gantry.b('#4a3326', side * 3.05, 5.14, 0, 0.44, 0.07, 0.44)
    gantry.b('#4a3326', side * 3.05, 5.74, 0, 0.44, 0.07, 0.44)
  }
  gantry.b('#7a4d2f', 0, 4.35, -0.1, 4.7, 1.12, 0.1)
  gantry.b('#5b3a22', 0, 4.97, 0, 6.2, 0.3, 0.4)
  gantry.b('#6b4528', 0, 4.82, 0.1, 5.2, 0.12, 0.2)
  for (const [lx, y, w, h] of [[0, 4.35 + 0.51, 4.55, 0.14], [0, 4.35 - 0.51, 4.55, 0.14], [-2.28, 4.35, 0.14, 1.1], [2.28, 4.35, 0.14, 1.1]] as const) {
    gantry.b('#8b5a36', lx, y, 0.0, w, h, 0.16)
  }
  for (const side of [-1, 1]) shuttle(gantry, side * 3.05, 1.9, 0.28, 1.4)
  gymSign(scene, geometry, 'Sân đấu đơn', '#e9f6ef', 0, 4.35, -10.93, 4.35, 0.92)

  // Camera-facing Minecraft Streak LED sign + 2 flanking blocky light columns (STREAK 5+ / 10+).
  const streakTexture = new DynamicTexture('streak led texture', { width: 512, height: 96 }, scene, true)
  streakTexture.update()
  const streakSignMaterial = paint('streak led sign', '#ffffff')
  streakSignMaterial.disableLighting = true
  streakSignMaterial.emissiveTexture = streakTexture
  streakSignMaterial.backFaceCulling = false
  const streakSign = CreatePlane('streak led board', { width: 3.4, height: 0.62 }, scene)
  streakSign.position.set(0, 5.62, -10.9)
  streakSign.material = streakSignMaterial
  streakSign.isPickable = false
  streakSign.setEnabled(false)
  streakSign.freezeWorldMatrix()

  const streakColumnMaterial = paint('streak light columns', '#d3f65a', 1)
  streakColumnMaterial.disableLighting = true
  const streakColumns = Mesh.MergeMeshes([
    box('streak column left', -2.56, 4.35, -10.92, 0.24, 1.08, 0.16, streakColumnMaterial),
    box('streak column right', 2.56, 4.35, -10.92, 0.24, 1.08, 0.16, streakColumnMaterial),
  ], true, true)
  if (streakColumns) {
    streakColumns.name = 'streak light columns'
    streakColumns.isPickable = false
    streakColumns.setEnabled(false)
    streakColumns.freezeWorldMatrix()
  }
  let lastStreakTier: 0 | 1 | 2 = 0
  const tier1Color = color('#d3f65a')
  const tier2Color = color('#ff9a2e')
  function drawStreakTexture(tier: 1 | 2) {
    const ctx = streakTexture.getContext()
    ctx.fillStyle = tier === 2 ? '#451508' : '#122b20'
    ctx.fillRect(0, 0, 512, 96)
    ctx.strokeStyle = tier === 2 ? '#ff9a2e' : '#d3f65a'
    ctx.lineWidth = 8
    ctx.strokeRect(4, 4, 504, 88)
    ctx.fillStyle = tier === 2 ? '#fff099' : '#d3f65a'
    ctx.font = '900 54px system-ui'
    const label = tier === 2 ? '🔥 STREAK 10+ 🔥' : '★ STREAK 5+ ★'
    ctx.fillText(label, (512 - Math.min(470, ctx.measureText(label).width)) / 2, 66, 470)
    streakTexture.update()
  }
  // Glowing blocky court perimeter rim activated at streak >= 10 (1 static merged mesh).
  const rimMaterial = paint('court pressure rim', '#ff9a2e', 1)
  rimMaterial.disableLighting = true
  rimMaterial.emissiveColor = color('#ff9a2e')
  const courtPressureRim = Mesh.MergeMeshes([
    box('rim left', -3.14, 0.018, 0, 0.09, 0.022, 13.62, rimMaterial),
    box('rim right', 3.14, 0.018, 0, 0.09, 0.022, 13.62, rimMaterial),
    box('rim far', 0, 0.018, -6.78, 6.37, 0.022, 0.09, rimMaterial),
    box('rim near', 0, 0.018, 6.78, 6.37, 0.022, 0.09, rimMaterial),
  ], true, true)
  if (courtPressureRim) {
    courtPressureRim.name = 'court pressure rim'
    courtPressureRim.isPickable = false
    courtPressureRim.setEnabled(false)
    courtPressureRim.freezeWorldMatrix()
  }

  function setStreakLights(streak: number, at: number, reducedMotion: boolean) {
    const tier = streakSignTier(streak)
    const active = tier > 0
    const rimActive = isPressureRimActive(streak)
    streakSign.setEnabled(active)
    streakColumns?.setEnabled(active)
    courtPressureRim?.setEnabled(rimActive)
    if (rimActive) {
      const rimPulse = reducedMotion ? 0.92 : 0.65 + 0.35 * Math.sin(at * 0.014)
      tier2Color.scaleToRef(rimPulse, rimMaterial.emissiveColor)
      rimMaterial.alpha = reducedMotion ? 0.85 : 0.68 + 0.27 * rimPulse
    }
    if (tier === 0) {
      lastStreakTier = 0
      return
    }
    if (tier !== lastStreakTier) {
      lastStreakTier = tier
      drawStreakTexture(tier)
    }
    const pulse = reducedMotion ? 1 : 0.72 + 0.28 * Math.sin(at * (tier === 2 ? 0.016 : 0.0085))
    const base = tier === 2 ? tier2Color : tier1Color
    base.scaleToRef(pulse, streakColumnMaterial.emissiveColor)
    streakSignMaterial.alpha = reducedMotion ? 1 : 0.85 + 0.15 * pulse
  }

  // 2 blocky Minecraft sailboats drifting on the ocean just beyond the balustrade — 1 draw call via thinInstances.
  const boatParts = [
    tintMesh(box('boat hull', 0, 0.35, 0, 3.6, 0.72, 1.35, worldMaterial), '#b56e45'),
    tintMesh(box('boat deck', 0, 0.76, 0, 3.2, 0.14, 1.15, worldMaterial), '#e5c89e'),
    tintMesh(box('boat mast', -0.1, 2.35, 0, 0.22, 3.2, 0.22, worldMaterial), '#5c4130'),
    tintMesh(box('boat sail', 0.45, 2.55, 0, 1.85, 2.25, 0.14, worldMaterial), '#fff9eb'),
    tintMesh(box('boat pennant', -0.45, 3.82, 0, 0.75, 0.32, 0.12, worldMaterial), '#e3645b'),
  ]
  const sailboatsMesh = Mesh.MergeMeshes(boatParts, true, true)
  const boatConfigs = [
    { baseX: -9, z: -17, speed: 0.42, scale: 0.9 },
    { baseX: 10, z: -21, speed: -0.32, scale: 1.05 },
  ]
  const boatMatrices = new Float32Array(boatConfigs.length * 16)
  const boatMat = Matrix.Identity()
  const boatScale = Vector3.One()
  const boatRot = Quaternion.Identity()
  const boatPos = Vector3.Zero()
  let glbHorizonBoats: TransformNode[] = []
  void import('./clubProps').then(({ loadSunsetSailboats }) => {
    if (scene.isDisposed) return
    return loadSunsetSailboats(scene, boatConfigs.length).then((boats) => {
      if (scene.isDisposed || boats.length !== boatConfigs.length) return
      glbHorizonBoats = boats
      sailboatsMesh?.setEnabled(false)
      updateSailboats(performance.now())
    })
  }).catch(() => {})

  function updateSailboats(at: number) {
    if (glbHorizonBoats.length === boatConfigs.length) {
      for (let i = 0; i < boatConfigs.length; i++) {
        const cfg = boatConfigs[i]
        const x = sailboatX(cfg.baseX, cfg.speed, at, 44)
        const boat = glbHorizonBoats[i]
        boat.position.set(x, -0.52 + Math.sin(at * 0.0018 + i) * 0.08, cfg.z)
        boat.rotation.set(Math.sin(at * 0.0014 + i) * 0.04, cfg.speed > 0 ? Math.PI / 2 : -Math.PI / 2, 0)
        boat.scaling.setAll(cfg.scale)
      }
      return
    }
    if (!sailboatsMesh) return
    for (let i = 0; i < boatConfigs.length; i++) {
      const cfg = boatConfigs[i]
      const x = sailboatX(cfg.baseX, cfg.speed, at, 44)
      Quaternion.FromEulerAnglesToRef(0, cfg.speed < 0 ? Math.PI : 0, Math.sin(at * 0.0014 + i) * 0.04, boatRot)
      Matrix.ComposeToRef(boatScale.setAll(cfg.scale), boatRot, boatPos.set(x, -0.52, cfg.z), boatMat)
      boatMat.copyToArray(boatMatrices, i * 16)
    }
    sailboatsMesh.thinInstanceSetBuffer('matrix', boatMatrices, 16, false)
  }
  if (sailboatsMesh) {
    sailboatsMesh.name = 'coastal voxel sailboats'
    sailboatsMesh.isPickable = false
    sailboatsMesh.alwaysSelectAsActiveMesh = true
    updateSailboats(0)
  }

  const replaceable = new Set([
    plaza,
    ocean,
    skyDome.mesh,
    streakSign,
    ...(courtSunMesh ? [courtSunMesh] : []),
    ...(streakColumns ? [streakColumns] : []),
    ...(courtPressureRim ? [courtPressureRim] : []),
    ...(sailboatsMesh ? [sailboatsMesh] : []),
    ...(worldMesh ? [worldMesh] : []),
    ...(glowMesh ? [glowMesh] : []),
    ...(cloudsMesh ? [cloudsMesh] : []),
    ...(starsMesh ? [starsMesh] : []),
  ])
  for (const mesh of replaceable) mesh.freezeWorldMatrix()
  const staticMeshes = new Map<Mesh['material'], Mesh[]>()
  for (const mesh of scene.meshes) {
    if (!(mesh instanceof Mesh) || mesh.parent || existing.has(mesh) || replaceable.has(mesh) || architecture.containsFallback(mesh)) continue
    const batch = staticMeshes.get(mesh.material) ?? []
    batch.push(mesh)
    staticMeshes.set(mesh.material, batch)
  }
  for (const meshes of staticMeshes.values()) {
    const mesh = meshes.length > 1 ? Mesh.MergeMeshes(meshes, true) : meshes[0]
    mesh?.freezeWorldMatrix()
  }

  let rippling = true
  function rallyCrowd(at: number, _point: Point, _applauseAge: number, simplified: boolean, _hush = false, _fireCheerAge = -1) {
    if (simplified) return
    if (rippling) ripples.update(at)
    updateSailboats(at)
  }

  const dayWorldTint = color('#fff0dc')
  const dayPaverTint = color('#ffe0b8')
  const nightWorldTint = color('#5f738f')
  const dayGlow = color('#ffd77a')
  const nightGlow = color('#fff0b0')
  function setAtmosphere(night: number) {
    const t = Math.max(0, Math.min(1, night))
    skyDome.setNight(t)
    Color3.LerpToRef(dayWorldTint, nightWorldTint, t, worldMaterial.diffuseColor)
    Color3.LerpToRef(dayPaverTint, nightWorldTint, t, paverMaterial.diffuseColor)
    Color3.LerpToRef(dayWorldTint, nightWorldTint, t, oceanMaterial.diffuseColor)
    Color3.LerpToRef(dayGlow, nightGlow, t, glowMaterial.diffuseColor)
    glowMaterial.emissiveColor.copyFrom(glowMaterial.diffuseColor).scaleInPlace(0.8 + t * 0.7)
    if (courtSunMesh) {
      courtSunMat.alpha = Math.max(0, 1 - t * 1.45)
      courtSunMesh.setEnabled(t < 0.72)
    }
    if (cloudsMesh) {
      cloudMaterial.alpha = Math.max(0, 1 - t * 1.35)
      cloudsMesh.setEnabled(t < 0.75)
    }
    if (starsMesh) {
      const starAlpha = Math.max(0, Math.min(1, (t - 0.12) / 0.65))
      starMaterial.alpha = starAlpha
      starsMesh.setEnabled(starAlpha > 0.01)
    }
  }

  function showCrowd(visible: boolean) {
    rippling = visible
  }

  function phoneFlashes(_at: number, _visible: boolean) {}

  return { rallyCrowd, showCrowd, phoneFlashes, setAtmosphere, setStreakLights }
}
