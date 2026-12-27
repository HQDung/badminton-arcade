// The evening outside the tent and the hall inside it: light, crowd, bulbs and paper.
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera'
import type { Engine } from '@babylonjs/core/Engines/engine'
import { Constants } from '@babylonjs/core/Engines/constants'
import { DirectionalLight } from '@babylonjs/core/Lights/directionalLight'
import { HemisphericLight } from '@babylonjs/core/Lights/hemisphericLight'
import { FresnelParameters } from '@babylonjs/core/Materials/fresnelParameters'
import type { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial'
import { Color3, Color4 } from '@babylonjs/core/Maths/math.color'
import { Matrix, Vector3 } from '@babylonjs/core/Maths/math.vector'
import type { AbstractMesh } from '@babylonjs/core/Meshes/abstractMesh'
import { Mesh } from '@babylonjs/core/Meshes/mesh'
import '@babylonjs/core/Meshes/thinInstanceMesh'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData'
import { Scene } from '@babylonjs/core/scene'
import { harbourLamp, lampGlass } from '../../../../src/clubShapes'
import { makeGeometry } from '../../../../src/geometry'
import { move, pebble, spun, bar } from '../../../../src/itemShapes'
import { armPieces, fanPieces, headHeight, headPieces, legPieces, movedPieces, personPieces, torsoPieces, type HairStyle, type Piece } from '../../../../src/peopleShapes'
import { forTheWorld } from '../../../../src/roundShapes'
import { flower, roundTree, sheetData, tuft } from '../../../../src/sceneryShapes'
import { actHeight, distanceFor } from './frame'
import * as kit from './kit'
import { writeCrowd, writePaper, type Crowd, type Mind, type Paper } from './stage.hot'

export type Mood = 'watch' | 'clap' | 'hush' | 'burst'
export type Stage = {
  scene: Scene
  camera: FreeCamera
  geometry: ReturnType<typeof makeGeometry>
  showTent(): void
  showRing(done: () => void): void
  setMood(mood: Mood): void
  gasp(): void
  /** Shuts the curtain, lets `behind` change the stage, and opens it again. */ redraw(behind: () => void, done: () => void): void
  /** The stars over the arch, one after the other; 0 takes them away. */ showStars(earned: number): void
  /** The clock the crowd claps by. */ readonly clock: number
  setBulbs(lit: number): void
  follow(x: number, y: number): void
  keepLit(meshes: readonly AbstractMesh[]): void
  /** A round glow facing us, dark until `strength` is above 0. */ halo(hex: string): { place(x: number, y: number, z: number, size: number, strength: number): void }
  /** The camera steps back by this share, 0 for the usual place. */ stepBack(share: number): void
  /** Moves everything on without drawing it. */ update(seconds: number): void
  render(seconds: number): void
}

const fov = 0.8
const shirts = ['#d9577e', '#e7b04e', '#2f9c95', '#5f7fb8', '#e98a4a', '#efe3c8']
const hairs = ['#3a2a22', '#241d1f', '#6b4630', '#8a6a48', '#59504c', '#3a2a22']
const skins = ['#dfb28c', '#c98f66', '#f0c7a2', '#8f5c40', '#dfb28c', '#b77b55']
const beamHues = ['#ff7fa8', '#5fe0d0', '#ffd45c', '#ff9f5c', '#8fa8ff', '#ff7fa8']
const papers = ['#ff7fa8', '#5fe0d0', '#ffd45c', '#fff3dc', '#ff8a5c', '#9db4ff']
const own = (i: number, k = 1) => { const v = Math.sin(i * 127.1 * k + 11.7) * 43758.5453; return v - Math.floor(v) }
const ease = (t: number) => t * t * (3 - 2 * t)

export function makeStage(engine: Engine, calm: boolean): Stage {
  const scene = new Scene(engine)
  scene.useRightHandedSystem = true
  scene.skipPointerMovePicking = true
  const camera = new FreeCamera('eye', new Vector3(0, 4, 16), scene)
  camera.fov = fov
  camera.minZ = 0.2
  camera.maxZ = 160
  const sun = new DirectionalLight('house sun', new Vector3(0.5, -0.62, -0.55), scene)
  const sky = new HemisphericLight('house sky', new Vector3(0, 1, 0), scene)
  // The flat tone reads both lights as one colour: 1.79, 1.38 and 1.1 together are full light.
  const light = (r: number, g: number, b: number) => { sun.diffuse.set(1.074 * r, 0.828 * g, 0.66 * b); sky.diffuse.set(0.716 * r, 0.552 * g, 0.44 * b) }
  const geometry = makeGeometry(scene), { item, paint } = geometry, white = paint('circus', '#ffffff')
  const outside = new TransformNode('outside', scene), inside = new TransformNode('inside', scene)
  const lay = (name: string, pieces: readonly Piece[], parent: TransformNode, material: StandardMaterial = white) => {
    const mesh = item(name, pieces, 0, 0, 0, material)
    mesh.parent = parent
    mesh.isPickable = false
    return mesh
  }
  const still = (mesh: Mesh) => { mesh.freezeWorldMatrix(); return mesh }

  /** Light one can see through: it only ever adds. */
  function shine(name: string, hex: string, alpha: number) {
    const material = paint(name, '#000000')
    material.emissiveColor = Color3.FromHexString(hex)
    material.disableLighting = true
    material.alphaMode = Constants.ALPHA_ADD
    material.disableDepthWrite = true
    material.backFaceCulling = false
    material.alpha = alpha
    return material
  }
  /** Rings of points with their own strength of light: a disc, or a cone hanging from its tip. */
  function glowMesh(name: string, layers: readonly (readonly (readonly [r: number, y: number, a: number])[])[], material: StandardMaterial, sides = 28) {
    const positions: number[] = [], colors: number[] = [], indices: number[] = []
    for (const line of layers) {
      const base = positions.length / 3
      for (const [r, y, a] of line) for (let i = 0; i <= sides; i++) { const t = i / sides * Math.PI * 2; positions.push(Math.cos(t) * r, y, Math.sin(t) * r); colors.push(1, 1, 1, a) }
      for (let j = 0; j < line.length - 1; j++) for (let i = 0; i < sides; i++) { const p = base + j * (sides + 1) + i; indices.push(p, p + 1, p + sides + 1, p + 1, p + sides + 2, p + sides + 1) }
    }
    const mesh = new Mesh(name, scene), data = new VertexData()
    Object.assign(data, { positions, colors, indices, normals: positions.map((v, i) => { if (i % 3 === 1) return layers[0].at(-1)![1] === 0 ? 1 : 0; const r = Math.hypot(positions[i - i % 3], positions[i - i % 3 + 2]) || 1; return layers[0].at(-1)![1] === 0 ? 0 : v / r }) })
    data.applyToMesh(mesh)
    mesh.hasVertexAlpha = true
    mesh.isPickable = false
    mesh.material = material
    return mesh
  }
  const discLine = [[0, 0, 1], [0.25, 0, 0.72], [0.5, 0, 0.36], [0.75, 0, 0.1], [1, 0, 0]] as const
  /** A cone of light. It thins out towards its rim, where one looks through less of it. */
  const cone = [[[0.03, 0, 1], [0.3, -0.3, 0.6], [0.65, -0.65, 0.3], [1, -1, 0.08]]] as const
  const thinRim = (material: StandardMaterial) => {
    const rim = new FresnelParameters()
    rim.leftColor = Color3.Black(); rim.rightColor = Color3.White(); rim.power = 1.6; rim.bias = 0
    material.emissiveFresnelParameters = rim
    return material
  }

  // --- Outside ---
  forTheWorld(() => {
    still(lay('evening ground', [
      spun('#75845c', [[0, 0], [90, 0], [90, -0.2], [0, -0.2]], 0, 0, 0, 40), spun('#c9a878', [[0, 0.015], [8.2, 0.015], [8.2, -0.1], [0, -0.1]], 0, 0, 0, 48),
      { hex: '#c9a878', shape: sheetData((u, v) => [(u - 0.5) * (2.3 + v * 0.8) + Math.sin(v * 5) * 0.5, 0.02, 7 + v * 44], 4, 24, 0.01) },
    ], outside))
    still(lay('tent', kit.tentPieces(), outside))
    still(lay('tent velvet', [...movedPieces(kit.curtain(1.5, 2.75, 1, 0.55), -1.5, 0, 6.35), ...movedPieces(kit.curtain(1.5, 2.75, -1, 0.55), 1.5, 0, 6.35)], outside))
    for (const [x, z, k] of [[-7.4, -6, 1.5], [7.2, -8, 1.7], [-14, -9, 2], [13.5, -5, 1.9], [-10.6, 1, 1.35], [10.4, 0, 1.4], [-4.5, -15, 2.1], [4.8, -17, 2.2], [-5.6, 15.5, 0.8], [5.9, 17, 0.85]]) {
      const tree = still(lay('evening tree', roundTree(), outside))
      tree.unfreezeWorldMatrix(); tree.position.set(x, 0, z); tree.rotation.y = x; tree.scaling.setAll(k); tree.freezeWorldMatrix()
    }
    for (const s of [-1, 1]) {
      const post = lay('evening lamp', harbourLamp(), outside)
      post.position.set(s * 2.6, 0, 11.2); post.freezeWorldMatrix()
    }
  })
  // Flowers and grass along the path, and people on their way to the show.
  const pathX = (z: number) => Math.sin((z - 7) / 44 * 5) * 0.5
  forTheWorld(() => still(lay('verge', Array.from({ length: 46 }, (_, i) => {
    const z = 8.8 + own(i) * 13, s = i % 2 ? 1 : -1, x = pathX(z) + s * (1.75 + own(i, 2) ** 2 * 3.4)
    return i % 3 ? move(tuft(['#8fa866', '#5f7f4a', '#a9b86f']), x, 0, z, i, 0.7 + own(i, 4) * 0.5) : [0, 1, 2].flatMap((k) => move(flower(papers[(i + k) % papers.length], 0.22 + own(i + k, 5) * 0.1), x + (own(i + k, 6) - 0.5) * 0.4, 0, z + (own(i + k, 7) - 0.5) * 0.4, k, 1.25))
  }).flat(), outside)))
  const guests = [
    { x: -0.62, z: 13.6, yaw: Math.PI - 0.1, k: 0.64, look: { shirt: '#5f7fb8', pants: '#3d4a6b', hair: '#241d1f' } },
    { x: 0.16, z: 13.4, yaw: Math.PI + 0.12, k: 0.44, look: { shirt: '#ffd45c', pants: '#5d4038', hair: '#6b4630', style: 'bob' as const }, balloon: '#ff7fa8' },
    { x: 1.25, z: 10.7, yaw: Math.PI + 0.3, k: 0.63, look: { shirt: '#d9577e', pants: '#4a5260', hair: '#3a2a22', style: 'long' as const } },
    { x: 0.7, z: 10.4, yaw: Math.PI - 0.1, k: 0.62, look: { shirt: '#2f9c95', pants: '#3d3340', hair: '#8a6a48' }, balloon: '#5fe0d0' },
  ]
  const guestPaint = paint('guest', '#ffffff')
  for (const { x, z, yaw, k, look, balloon } of guests) {
    const mesh = lay('guest', [...personPieces(look), ...(balloon ? [
      bar('#fff3dc', [[-0.24, 0.72, 0.1, 0.008], [-0.3, 1.5, 0.12, 0.008], [-0.26, 2.3, 0.1, 0.008]], { sides: 5 }), pebble(balloon, -0.26, 2.62, 0.1, 0.5, 0.62, 0.5, undefined, 24), pebble(balloon, -0.26, 2.3, 0.1, 0.09, 0.08, 0.09),
    ] : [])], outside, guestPaint)
    mesh.position.set(x + pathX(z), 0, z); mesh.rotation.y = yaw; mesh.scaling.setAll(k); mesh.freezeWorldMatrix()
  }
  const doorDark = lay('tent door', [spun('#3a1d2c', [[0, 0], [1.75, 0], [1.75, 2.8], [0, 2.8]], 0, 0, 4.7, 24)], outside, paint('tent door', '#ffffff', 0.12))
  still(doorDark)
  const skyDome = new Mesh('evening sky', scene)
  {
    const data = new VertexData(), positions: number[] = [], colors: number[] = [], indices: number[] = [], n = 32
    const bands = [[-6, '#f0a07a'], [4, '#e58a86'], [14, '#a8689a'], [30, '#5c4a8c'], [60, '#33306a'], [88, '#26255a']] as const
    for (const [y, hex] of bands) { const c = Color3.FromHexString(hex), r = Math.sqrt(Math.max(1, 90 * 90 - y * y)); for (let i = 0; i <= n; i++) { const a = i / n * Math.PI * 2; positions.push(Math.cos(a) * r, y, Math.sin(a) * r); colors.push(c.r, c.g, c.b, 1) } }
    for (let j = 0; j < bands.length - 1; j++) for (let i = 0; i < n; i++) { const p = j * (n + 1) + i; indices.push(p, p + 1, p + n + 1, p + 1, p + n + 2, p + n + 1) }
    Object.assign(data, { positions, colors, indices })
    data.applyToMesh(skyDome)
    const material = paint('evening sky', '#000000')
    material.emissiveColor = Color3.White(); material.disableLighting = true; material.backFaceCulling = false
    skyDome.material = material; skyDome.hasVertexAlpha = false; skyDome.parent = outside; skyDome.applyFog = false
  }
  // Stars, and a thin moon over the flag.
  const nightSky = Array.from({ length: 70 }, (_, i): [number, number, number] => { const a = Math.PI + (own(i, 2) - 0.5) * 1.5, h = 24 + own(i, 3) * 52; return [Math.sin(a) * 74, h, Math.cos(a) * 60] })
  const starPaint = paint('star', '#fff1d8', 1)
  many(lay('stars', [spun('#ffffff', [[0, -0.13], [0.13, 0], [0, 0.13]], 0, 0, 0, 8)], outside, starPaint), matricesAt(nightSky))
  still(lay('moon', [{ hex: '#ffffff', shape: sheetData((u, v) => { const a = (v - 0.5) * 3.1 - 0.5, wide = Math.cos((v - 0.5) * Math.PI) * 1.15; return [13 - Math.cos(a) * (3.4 - wide * u), 43 - Math.sin(a) * (3.4 - wide * u), -62] }, 4, 24, 0.02) }], outside, paint('moon', '#ffe9c0', 1)))
  // Small flags on two lines, from the pole down to the lamps.
  const lines = [-1, 1].flatMap((s) => Array.from({ length: 15 }, (_, i): Piece => {
    const at = (t: number): [number, number, number] => [s * (0.1 + t * 2.5), 8.6 - t * 5.9 - Math.sin(t * Math.PI) * 0.7, t * 11.2]
    const [x0, y0, z0] = at((i + 0.16) / 15), [x1, y1, z1] = at((i + 0.84) / 15)
    return { hex: papers[i % papers.length], shape: sheetData((u, v) => { const e = 0.5 + (u - 0.5) * (1 - v * 0.96); return [x0 + (x1 - x0) * e, y0 + (y1 - y0) * e - v * 0.34, z0 + (z1 - z0) * e] }, 3, 4, 0.012) }
  }))
  still(lay('bunting', lines, outside))
  function matricesAt(spots: readonly (readonly [number, number, number])[], k = 1) {
    const out = new Float32Array(spots.length * 16)
    spots.forEach(([x, y, z], i) => Matrix.Scaling(k, k, k).multiply(Matrix.Translation(x, y, z)).copyToArray(out, i * 16))
    return out
  }
  function many(mesh: Mesh, matrices: Float32Array, live = false) { mesh.thinInstanceSetBuffer('matrix', matrices, 16, !live); mesh.alwaysSelectAsActiveMesh = true; return mesh }
  const lampSpots: [number, number, number][] = kit.tentBulbs()
  const eaves = [0, 1, 2].map((phase) => {
    const glass = paint('tent bulb ' + phase, '#ffe2a0', 1), spots = lampSpots.filter((_, i) => i % 3 === phase)
    many(lay('tent bulbs', [spun('#ffffff', [[0, -0.12], [0.025, -0.114], [0.047, -0.096], [0.061, -0.068], [0.063, -0.04], [0.055, -0.012], [0.041, 0.012], [0.032, 0.03], [0.03, 0.05], [0, 0.05]], 0, 0, 0, 14)], outside, glass), matricesAt(spots))
    const halo = shine('tent bulb halo ' + phase, '#ffb35c', 0.5)
    const disc = glowMesh('tent halo', [discLine], halo, 12)
    disc.bakeTransformIntoVertices(Matrix.RotationX(Math.PI / 2))
    disc.parent = outside
    many(disc, matricesAt(spots.map(([x, y, z]) => [x, y - 0.04, z + 0.05]), 0.24))
    return { glass, halo }
  })
  many(lay('evening lamp glass', lampGlass('#ffffff', 0.13, 0.3), outside, paint('evening lamp glass', '#ffd48a', 1)), matricesAt([-2.6, 2.6].map((x) => [x, 2.42, 11.2] as const)))
  const doorGlow = glowMesh('door glow', [discLine], shine('door glow', '#ff9a4c', 0.55))
  doorGlow.parent = outside; doorGlow.position.set(0, 0.04, 8.4); doorGlow.scaling.set(2.6, 1, 2.6)

  // --- Inside ---
  forTheWorld(() => {
    still(lay('hall cloth', kit.hallPieces(), inside))
    still(lay('ring floor', kit.floorPieces(), inside))
    still(lay('stand', kit.standPieces(), inside))
    still(lay('front benches', kit.frontBenches(), inside))
  })
  still(lay('ring edge', kit.curbPieces(), inside))
  still(lay('arch', kit.archPieces(), inside))
  still(lay('back velvet', [...movedPieces(kit.curtain(1, 2.3, 1, 0, 7), -1, 0, -5.45), ...movedPieces(kit.curtain(1, 2.3, -1, 0, 7), 1, 0, -5.45)], inside))

  // The crowd: six looks, each with its bodies and its two kinds of arms.
  // The people right before us are whole figures, the others the light ones of the stadium.
  const styles: HairStyle[] = ['short', 'bob', 'bun', 'short', 'long', 'short']
  const seats = kit.seats().map((seat, i) => ({ ...seat, look: Math.floor(own(i, 3) * 6), here: own(i, 7) > 0.08 })).filter(({ here }) => here)
  const crowds: { crowd: Crowd; meshes: Mesh[] }[] = [false, true].flatMap((close) => shirts.map((shirt, look) => {
    const mine = seats.filter((seat) => seat.look === look && close === seat.near), n = mine.length
    const at = new Float32Array(n * 5)
    mine.forEach(({ x, y, z, yaw }, i) => at.set([x, y, z, yaw, own(i + look * 40)], i * 5))
    const crowd: Crowd = { n, at, body: new Float32Array(n * 16), left: new Float32Array(n * 16), right: new Float32Array(n * 16) }
    const person = { shirt, hair: hairs[look], skin: skins[look], pants: ['#4a5260', '#5d4038', '#3d4a6b'][look % 3], style: styles[look] }, fan = fanPieces(person)
    const body = close ? movedPieces([...legPieces(person, true), ...torsoPieces(person), ...movedPieces(headPieces(person), 0, headHeight, 0)], 0, -0.74, 0) : [...fan.body, ...movedPieces(fan.head, 0, 0.68, 0.01)]
    const arm = (side: 1 | -1) => close ? armPieces(person, side, 0.1, 0.5) : fan.arm(side)
    const skin = paint('crowd ' + look, '#ffffff')
    const meshes = [many(lay('crowd', body, inside, skin), crowd.body, true),
      many(lay('crowd arm', arm(-1), inside, skin), crowd.left, true), many(lay('crowd arm', arm(1), inside, skin), crowd.right, true)]
    return { crowd, meshes }
  }))
  const mind: Mind = { time: 0, clap: 0, hush: 0, burst: 0, gasp: 0, sinceBurst: 9 }

  // The ten bulbs that count.
  const starGold = Color3.FromHexString('#ffc94a'), starDim = Color3.FromHexString('#4a2440')
  const stars = kit.stars().map(({ at, shape }, i) => {
    const gold = paint('star over the arch ' + i, '#ffffff'), mesh = lay('star over the arch', [{ hex: '#ffffff', shape }], inside, gold)
    mesh.position.set(...at); mesh.setEnabled(false)
    return { mesh, paint: gold, age: -99 }
  })
  const bulbs = kit.bulbSpots().map(([x, y, z], i) => {
    const glass = paint('bulb ' + i, '#7a5a55'), mesh = lay('bulb', kit.bulbGlass(), inside, glass)
    mesh.position.set(x, y, z)
    const halo = shine('bulb halo ' + i, '#ffc861', 0), disc = glowMesh('bulb halo', [discLine], halo, 20)
    disc.bakeTransformIntoVertices(Matrix.RotationX(Math.PI / 2))
    disc.parent = inside; disc.position.set(x, y, z + 0.14); disc.scaling.setAll(0.75)
    return { glass, halo, mesh, lit: 0, want: 0 }
  })

  // The coloured lights.
  const beams = beamHues.map((hex, i) => {
    const pivot = new TransformNode('lamp', scene), x = (i - 2.5) * 1.35
    pivot.parent = inside; pivot.position.set(x, 9.3 - Math.abs(i - 2.5) * 0.25, -2.6)
    lay('lamp can', kit.lampCan(), pivot)
    const material = thinRim(shine('beam ' + i, hex, 0)), ray = glowMesh('beam', cone, material, 40)
    ray.parent = pivot; ray.scaling.set(1.35, 9.6, 1.35)
    const pool = shine('beam pool ' + i, hex, 0), disc = glowMesh('beam pool', [discLine], pool)
    disc.parent = inside; disc.scaling.set(1.7, 1, 1.7); disc.position.y = 0.05 + i * 0.002
    return { pivot, material, pool, disc, x }
  })
  const spot = new TransformNode('follow lamp', scene)
  spot.parent = inside; spot.position.set(0, 11, 1.2)
  const spotLight = thinRim(shine('follow light', '#fff1d0', 0)), spotCone = glowMesh('follow light', cone, spotLight, 48)
  spotCone.parent = spot
  const spotPool = shine('follow pool', '#fff1d0', 0), spotDisc = glowMesh('follow pool', [discLine], spotPool, 40)
  spotDisc.parent = inside; spotDisc.position.y = 0.07; spotDisc.scaling.set(1.9, 1, 1.9)
  const wanted = new Vector3(0, 3.6, 0), aimed = wanted.clone(), way = new Vector3()

  // Paper.
  const n = calm ? 60 : 240
  const paper: Paper = { n, at: new Float32Array(n * 3).fill(-9), speed: new Float32Array(n * 3), turn: new Float32Array(n * 3), matrices: new Float32Array(n * 16), left: 0 }
  const paperPaint = paint('paper', '#ffffff', 0)
  paperPaint.backFaceCulling = false
  const scraps = many(lay('paper', kit.scrap(), inside, paperPaint), paper.matrices, true), tints = new Float32Array(n * 4)
  for (let i = 0; i < n; i++) { const c = Color3.FromHexString(papers[i % papers.length]); tints.set([c.r, c.g, c.b, 1], i * 4) }
  scraps.thinInstanceSetBuffer('color', tints, 4)
  scraps.setEnabled(false)
  function throwPaper() {
    for (let i = 0; i < n; i++) {
      const side = i % 2 ? 1 : -1
      paper.at.set([side * (3.6 + own(i) * 0.4), 0.6 + own(i, 2) * 0.4, 0.8 + own(i, 3) * 1.2], i * 3)
      paper.speed.set([-side * (1.5 + own(i, 4) * 5.5), 7 + own(i, 5) * 6.5, (own(i, 6) - 0.4) * 3.4], i * 3)
      paper.turn.set([own(i, 8) * 6, own(i, 9) * 6, 0], i * 3)
    }
    paper.left = 5
  }

  // The velvet right before the eye, for the change from the street to the hall.
  const veil = new TransformNode('veil', scene)
  veil.parent = camera
  veil.position.z = -3
  const drapes = ([-1, 1] as const).map((s) => {
    const mesh = lay('veil', movedPieces(kit.curtain(4.4, 6, s, 0, 18, '#8f2f3a', 0.16), 0, -3, 0), veil)
    mesh.renderingGroupId = 2
    return { mesh, s }
  })
  veil.setEnabled(false)

  // Whoever acts stays in full light while the hall goes dark: they are drawn after it.
  let house: readonly [number, number, number] = [1, 1, 1]
  scene.setRenderingAutoClearDepthStencil(1, false)
  scene.onBeforeRenderingGroupObservable.add(({ renderingGroupId }) => { if (renderingGroupId === 0) light(...house); else if (renderingGroupId === 1) light(1, 1, 1); else light(0.8, 0.8, 0.8) })

  let mood: Mood = 'watch', gaspLeft = 0, view: 'tent' | 'ring' = 'tent', back = 0, backWanted = 0, passage = 0, passed: (() => void) | null = null, behindVeil: (() => void) | null = null, time = 0, level = 0.62
  const near = (value: number, to: number, seconds: number, speed = 7) => value + (to - value) * (1 - Math.exp(-seconds * speed))
  const levels: Record<Mood, number> = { watch: 0.6, clap: 0.72, hush: 0.055, burst: 1 }

  function frameCamera() {
    const aspect = engine.getAspectRatio(camera)
    if (view === 'tent') {
      const far = distanceFor(aspect, fov, 13.6, 11), walk = passage > 0 && passed ? ease(Math.min(1, passage / 1.1)) : 0
      camera.position.set(0, 2.6 - walk * 0.9, 6.4 + (far - 1) * (1 - walk) + walk * 1.2)
      camera.setTarget(new Vector3(0, 4.2 - walk * 2.4, 0))
    } else {
      const far = distanceFor(aspect, fov) * (1 + back)
      // An upright phone sees much more above and below than the act needs; what is left over goes to the lights.
      const over = Math.max(0, 2 * far * Math.tan(fov / 2) - actHeight) * 0.1
      camera.position.set(0, 3.9 + over * 0.5, far)
      camera.setTarget(new Vector3(0, 4.05 + over * (1 + back * 7.5), 0))
    }
  }
  function showOnly(which: 'tent' | 'ring') {
    view = which
    outside.setEnabled(which === 'tent')
    inside.setEnabled(which === 'ring')
    scene.clearColor = Color4.FromHexString(which === 'tent' ? '#33306aff' : '#1d1024ff')
  }
  showOnly('tent')
  return {
    scene, camera, geometry,
    get clock() { return time },
    showTent() { showOnly('tent'); passage = 0; passed = behindVeil = null; veil.setEnabled(false) },
    showRing(done) { if (passed) return; passed = done; behindVeil = () => showOnly('ring'); passage = 1e-3 },
    redraw(behind, done) { if (passed) return; passed = done; behindVeil = behind; passage = 0.75 },
    showStars(earned) { stars.forEach((star, i) => { star.age = earned ? -i * 0.32 : -99; star.mesh.setEnabled(false); star.paint.diffuseColor.copyFrom(i < earned ? starGold : starDim); star.paint.diffuseColor.scaleToRef(i < earned ? 0.45 : 0.1, star.paint.emissiveColor) }) },
    setMood(next) {
      if (next === 'burst' && mood !== 'burst') { mind.sinceBurst = 0; throwPaper() }
      mood = next
    },
    gasp() { gaspLeft = 0.3 },
    setBulbs(lit) { bulbs.forEach((bulb, i) => { bulb.want = i < lit ? 1 : 0 }) },
    follow(x, y) { wanted.set(x, y, 0) },
    keepLit(meshes) { for (const mesh of meshes) mesh.renderingGroupId = 1 },
    halo(hex) {
      const glow = shine('hands ' + hex, hex, 0), disc = glowMesh('hands', [discLine], glow, 24)
      disc.parent = inside; disc.rotation.x = Math.PI / 2; disc.renderingGroupId = 1
      return { place(x, y, z, size, strength) { disc.setEnabled(strength > 0.01); disc.position.set(x, y, z); disc.scaling.setAll(size); glow.alpha = strength } }
    },
    stepBack(share) { backWanted = share },
    update,
    render(seconds) { update(seconds); scene.render() },
  }

  function update(seconds: number) {
    {
      time += seconds
      // --- moods, smoothly ---
      mind.time = time
      mind.clap = near(mind.clap, mood === 'clap' ? 1 : 0, seconds)
      mind.hush = near(mind.hush, mood === 'hush' ? 1 : 0, seconds)
      mind.burst = near(mind.burst, mood === 'burst' ? 1 : 0, seconds, 9)
      mind.sinceBurst += seconds
      gaspLeft = Math.max(0, gaspLeft - seconds)
      mind.gasp = near(mind.gasp, gaspLeft > 0 ? 1 : 0, seconds, 12)
      back = near(back, backWanted, seconds, 3.2)
      level = near(level, levels[mood], seconds, mood === 'burst' ? 12 : 5)
      const show = 1 - mind.hush, hue = time * 0.5, tint = calm ? 0.06 : 0.16 * show
      house = view === 'tent' ? [0.7, 0.62, 0.86] : [level * (1 + tint * Math.sin(hue)), level * (1 - tint * 0.6 + tint * 0.5 * Math.sin(hue + 2.1)), level * (1 + tint * Math.sin(hue + 4.2))]
      if (view === 'tent') {
        eaves.forEach(({ glass, halo }, i) => { const on = calm ? 1 : 0.72 + 0.28 * Math.sin(time * 2.2 + i * 2.1); glass.emissiveColor.set(on, 0.84 * on, 0.52 * on); halo.alpha = 0.5 * on })
      } else {
        for (const { crowd, meshes } of crowds) {
          writeCrowd(crowd, mind)
          for (const mesh of meshes) mesh.thinInstanceBufferUpdated('matrix')
        }
        beams.forEach(({ pivot, material, pool, disc, x }, i) => {
          const sweep = calm ? 0 : mood === 'burst' ? 1.7 : 0.75
          const side = Math.sin(time * sweep + i * 1.9) * 0.34 - x * 0.05, deep = Math.sin(time * sweep * 0.7 + i) * 0.16 + 0.1
          pivot.rotation.set(-deep, 0, side)
          const strength = (0.34 + 0.3 * mind.clap + 0.62 * mind.burst) * show
          material.alpha = strength * 0.36
          pool.alpha = strength * 0.5
          disc.position.x = pivot.position.x + Math.sin(side) * pivot.position.y
          disc.position.z = pivot.position.z + Math.sin(deep) * pivot.position.y
        })
        Vector3.LerpToRef(aimed, wanted, 1 - Math.exp(-seconds * 9), aimed)
        aimed.subtractToRef(spot.position, way)
        const long = way.length() * 1.28
        spot.rotation.set(-Math.asin(way.z / way.length()), 0, Math.atan2(way.x, -way.y))
        spotCone.scaling.set(1.45, long, 1.45)
        spotLight.alpha = 0.2 + 0.42 * mind.hush
        spotPool.alpha = 0.3 + 0.45 * mind.hush
        spotDisc.position.x = aimed.x * 1.2
        for (const bulb of bulbs) {
          bulb.lit = near(bulb.lit, bulb.want, seconds, 8)
          const glow = bulb.lit * (1 - 0.45 * mind.hush)
          bulb.glass.emissiveColor.set(glow, 0.88 * glow, 0.58 * glow)
          bulb.halo.alpha = 0.85 * glow
          bulb.mesh.scaling.setAll(1 + 0.35 * Math.sin(Math.PI * Math.min(1, bulb.lit)))
        }
        for (const star of stars) {
          star.age += seconds
          if (star.age <= 0 || star.age > 1.2) continue
          const k = Math.min(1, star.age / 0.5)
          star.mesh.setEnabled(true)
          star.mesh.scaling.setAll(k < 1 ? k * (1 + 0.6 * Math.sin(k * Math.PI)) : 1)
          star.mesh.rotation.y = calm ? 0 : (1 - k) * 2.4
        }
        const flying = paper.left > 0
        scraps.setEnabled(flying)
        if (flying) { writePaper(paper, seconds); scraps.thinInstanceBufferUpdated('matrix') }
      }
      // --- through the door ---
      if (passed) {
        passage += seconds
        if (passage > 0.75) veil.setEnabled(true)
        const shut = behindVeil ? ease(Math.min(1, Math.max(0, (passage - 0.75) / 0.45))) : 1 - ease(Math.min(1, Math.max(0, (passage - 1.35) / 0.9)))
        for (const { mesh, s } of drapes) mesh.position.x = s * (1 - shut) * 4.6
        if (behindVeil && passage > 1.25) { behindVeil(); behindVeil = null }
        if (passage > 2.3) { const done = passed; passed = null; veil.setEnabled(false); done() }
      }
      frameCamera()
    }
  }
}
