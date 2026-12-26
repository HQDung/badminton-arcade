// Takes the pictures behind the door: the tall map of its levels, and every plant, fruit and zombie its
// screens show. Not part of the game: see README.md in this folder.
import { Camera } from '@babylonjs/core/Cameras/camera'
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera'
import { Engine } from '@babylonjs/core/Engines/engine'
import { DirectionalLight } from '@babylonjs/core/Lights/directionalLight'
import { HemisphericLight } from '@babylonjs/core/Lights/hemisphericLight'
import { ShadowGenerator } from '@babylonjs/core/Lights/Shadows/shadowGenerator'
import '@babylonjs/core/Lights/Shadows/shadowGeneratorSceneComponent'
import { Color3, Color4 } from '@babylonjs/core/Maths/math.color'
import { Matrix, Vector3 } from '@babylonjs/core/Maths/math.vector'
import type { Mesh } from '@babylonjs/core/Meshes/mesh'
import { Scene } from '@babylonjs/core/scene'
import { cuts, solid } from '../../src/blockShapes'
import { busShelter, cheCart, cottage, fountain, parkBench } from '../../src/cityShapes'
import { doorLamps, doorOutline, doorShapes, face, headAt, leafHinge, plantPieces, zombieJoints } from '../../src/doorShapes'
import { flatWorld } from '../../src/flatTone'
import { parkPlantIds } from '../../src/friends'
import { hips, zombieFolk } from '../../src/folkShapes'
import { makeGeometry } from '../../src/geometry'
import { bar, move, pebble, spun } from '../../src/itemShapes'
import { headHeight, movedPieces, personPieces, shade, type Piece } from '../../src/peopleShapes'
import { cutData, flagstone, slabData, tablet, type Spot } from '../../src/roundShapes'
import { floraPieces } from '../../src/safariShapes'
import { roundTree, slenderTree } from '../../src/sceneryShapes'

const canvas = document.querySelector('canvas')!
const engine = new Engine(canvas, true, { preserveDrawingBuffer: true, premultipliedAlpha: false })
flatWorld()
const rand = (seed: number) => { const v = Math.sin(seed * 127.1 + 11.7) * 43758.5453; return v - Math.floor(v) }

function stage(light = [1, 1, 1], sky?: string, shadows = false) {
  const scene = new Scene(engine)
  scene.useRightHandedSystem = true
  scene.clearColor = sky ? Color4.FromHexString(`${sky}ff`) : new Color4(0, 0, 0, 0)
  if (sky) { scene.fogMode = Scene.FOGMODE_EXP2; scene.fogColor = Color3.FromHexString(sky); scene.fogDensity = 0.0001 }
  const tone = new Color3(light[0] * 1.79, light[1] * 1.38, light[2] * 1.1)
  const sun = new DirectionalLight('sun', new Vector3(0.55, -1, -0.5), scene)
  sun.diffuse = tone.scale(0.6)
  sun.position = new Vector3(-14, 26, 14)
  new HemisphericLight('sky', new Vector3(0, 1, 0), scene).diffuse = tone.scale(0.4)
  const geometry = makeGeometry(scene), white = geometry.paint('white', '#ffffff')
  const shadow = shadows ? new ShadowGenerator(2048, sun) : null
  if (shadow) { shadow.usePercentageCloserFiltering = true; shadow.bias = 0.003; shadow.normalBias = 0.02; shadow.darkness = 0.1 }
  const cast = (mesh: Mesh) => { shadow?.addShadowCaster(mesh); mesh.receiveShadows = true; return mesh }
  const item = (pieces: readonly Piece[], x = 0, y = 0, z = 0, yaw = 0, size = 1) => {
    const mesh = geometry.item('item', pieces, x, y, z, white)
    mesh.rotation.y = yaw
    mesh.scaling.setAll(size)
    return cast(mesh)
  }
  const flat = (hex: string, outline: Spot[], x: number, y: number, z: number, thick: number) => {
    const mesh = geometry.shaped('flat', x, y, z, slabData(outline, thick), geometry.paint(hex, hex))
    mesh.receiveShadows = true
  }
  const cutOut = (hex: string, outline: Spot[], x: number, y: number, z: number, thick: number, lit = 0) => geometry.shaped('cut', x, y, z, cutData(outline, thick), geometry.paint(`${hex} ${lit}`, hex, lit))
  return { scene, item, flat, cutOut, cast }
}
type Stage = ReturnType<typeof stage>

/** A whole zombie in one piece, on its way. */
const zombie = (name: 'zombie' | 'zombie-toc'): Piece[] => {
  const parts = doorShapes[name], pose: Record<string, [number, number, number]> = { armL: [-1.15, 0, 0], armR: [-1.45, 0, 0], legL: [-0.35, 0, 0], legR: [0.25, 0, 0], head: [0.1, 0.1, -0.16], weed: [0.1, 0.1, -0.16] }
  return Object.entries(parts).flatMap(([part, pieces]) => movedPieces([...pieces], ...zombieJoints[part as keyof typeof zombieJoints] as [number, number, number], pose[part]))
}
const hero = (): Piece[] => [...personPieces({ shirt: '#f4efe3', pants: '#2f4a7a', skin: '#eab896', shoes: '#e0584d', hair: '#2e2430' }),
  ...movedPieces([solid('#e0483e', cuts.block, [[0.075, 0.512, 0.488, 0, 0], [0.14, 0.512, 0.488, 0, 0]], 0.09, [0.012, 0.012]),
    bar('#e0483e', [[0.1, 0.1, -0.24, 0.035, 0.03], [0.17, 0, -0.34, 0.05, 0.015], [0.14, -0.12, -0.37, 0.05, 0.012]])], 0, headHeight, 0)]
const nestRoots = (): Piece[] => [pebble('#4a3a3a', 0, 0.1, 0, 3.4, 1, 3), pebble('#584547', 0.3, 0.35, -0.3, 2.3, 1, 1.9), ...Array.from({ length: 11 }, (_, i) => {
  const a = i / 11 * Math.PI * 2
  return bar(i % 2 ? '#5d4a48' : '#443536', [[Math.sin(a) * 2.3, 0, Math.cos(a) * 2, 0.09], [Math.sin(a) * 1.6, 0.7 + i % 3 * 0.2, Math.cos(a) * 1.4, 0.17], [Math.sin(a) * 0.95, 1.5 + i % 2 * 0.3, Math.cos(a) * 0.85, 0.15], [Math.sin(a + 0.5) * 0.7, 2.1 + i % 3 * 0.35, Math.cos(a + 0.5) * 0.6, 0.03]], { sides: 9, smooth: 4 })
}), pebble('#c8f27a', 0, 1, 0.25, 1.35, 1.5, 1.2)]

function door(s: Stage, x: number, y: number, z: number, yaw: number, size: number, leaf = false) {
  const set = (mesh: Mesh) => { mesh.rotation.y = yaw; mesh.scaling.setAll(size) }
  s.item([...doorShapes.door.frame, ...doorLamps('#ffe9a8')], x, y, z, yaw, size)
  set(s.cutOut('#ffe2a0', doorOutline(), x, y, z, 0.03, 1))
  if (leaf) s.item(doorShapes.door.leaf, x + leafHinge.x, y, z + leafHinge.z, leafHinge.open)
}

// --- The map: the other city from above, from the door (below) to its far end ---
const step = 13, way = (n: number) => Math.sin(n * 1.62 + 0.4) * 2.55
const zAt = (n: number) => { const q = Math.min(4, Math.floor(n / 4)), f = n - q * 4; return 18.2 - q * step - (f <= 3 ? f * 2.9 : 8.7 + (f - 3) * 4.3) }
const wide = 780, high = 3180
function mapStage(build: (s: Stage) => void, sky?: string) {
  const s = stage([0.7, 0.86, 0.92], sky, !!sky)
  build(s)
  const camera = new FreeCamera('above', new Vector3(0, 60, 34.4), s.scene)
  camera.setTarget(new Vector3(0, 0, -12.2))
  camera.minZ = 0.2
  camera.maxZ = 400
  camera.mode = Camera.ORTHOGRAPHIC_CAMERA
  camera.orthoLeft = -6.4; camera.orthoRight = 6.4; camera.orthoTop = 6.4 * high / wide; camera.orthoBottom = -6.4 * high / wide
  return { ...s, camera }
}
function island(s: Stage) {
  const blob = (q: number, rx: number, rz: number): Spot[] => Array.from({ length: 90 }, (_, i) => {
    const a = i / 90 * Math.PI * 2, r = 1 + 0.03 * Math.sin(a * 5 + q)
    return [Math.sign(Math.cos(a)) * Math.abs(Math.cos(a)) ** 0.7 * rx * r, Math.sign(Math.sin(a)) * Math.abs(Math.sin(a)) ** 0.7 * rz * r]
  })
  const tint = [['#5f8f64', '#8fa39a'], ['#7f8a6a', '#b0a08a'], ['#4f8f5e', '#8fa39a'], ['#46665f', '#7f8f92'], ['#9a8a56', '#b8a272']]
  tint.forEach(([grass], q) => {
    const z = 20 - q * step - step / 2 + 0.4
    s.flat('#4f8a94', blob(q, 6.2, 6), 0, -0.5, z, 0.12)
    s.flat('#6b5a4e', blob(q * 2, 5.95, 5.55), 0, -0.38, z, 0.4)
    s.flat(grass, blob(q * 2, 5.8, 5.4), 0, 0, z, 0.2)
  })
  for (let i = 0; i <= 95; i++) for (const o of [-0.34, 0.34]) {
    const t = i / 5
    s.flat(shade(tint[Math.min(4, Math.floor(t / 4))][1], 0.95 + rand(i + o) * 0.15), flagstone(0.66, 0.6, i + o * 9), way(t) + o, 0.2, zAt(t), 0.07)
  }
  for (let n = 0; n < 20; n++) s.item(n % 4 === 3 ? nestRoots() : pad('#a9b8b2'), way(n), n % 4 === 3 ? 0.15 : 0.18, zAt(n), n % 4 === 3 ? n : 0, n % 4 === 3 ? 0.42 : 1)
  const at = (q: number, x: number, down: number, pieces: Piece[], yaw = 0, size = 1) => s.item(pieces, x, 0.18, 20 - q * step - down, yaw, size)
  const grey = (wall: string, roof: string) => cottage(3, 2.4, wall, roof, '#4a4450', '#4a4450', '#5f7a7a')
  door(s, -3.9, 0.18, 18.2, 0.45, 0.85)
  for (const part of Object.values(fountain('#93a59c', '#7a8c86', '#a5b5ac', '#5f9aa0'))) if (Array.isArray(part)) at(0, -3.2, 7.4, part as Piece[], 0, 0.6)
  at(0, 4.4, 8.6, grey('#8fa39a', '#5d6f7a'), -0.4, 0.62); at(0, 4.7, 4.4, floraPieces.chay(), 1, 0.7); at(0, -4.6, 10.6, roundTree(), 0, 0.55)
  for (const [x, down, yaw] of [[-4.1, 3.4, 0.4], [4.5, 7.4, -0.4], [-4.5, 8.4, 0.5]]) at(1, x, down, grey(x < 0 ? '#a09a86' : '#94a094', x < 0 ? '#7a5a56' : '#5d6f7a'), yaw, 0.64)
  at(1, 3.4, 10.6, cheCart(), -0.4, 0.95); at(1, 4.6, 2.6, busShelter('#4a5a66'), -0.3, 0.5)
  s.flat('#4f8f98', Array.from({ length: 22 }, (_, i): Spot => { const a = i / 22 * Math.PI * 2; return [Math.cos(a) * 1.75, Math.sin(a) * 1.3 * (1 + 0.1 * Math.sin(i))] }), -3.4, 0.24, 20 - 2 * step - 4.6, 0.05)
  for (const [x, down, size] of [[4.2, 1.8, 0.62], [4.6, 5.6, 0.7], [-4.6, 9, 0.7], [3.7, 10.6, 0.6], [-4.7, 1.8, 0.6]]) at(2, x, down, size > 0.65 ? slenderTree() : roundTree(), x, size * 0.95)
  at(2, 3.3, 7.8, parkBench(1.6), -0.6, 0.9); at(2, -3.4, 4.6, plantPieces('sen'), 0, 0.6)
  for (let i = 0; i < 13; i++) {
    const mesh = s.cutOut(['#8d9a9e', '#a0aaa8', '#7c8a90'][i % 3], tablet(0.6, 0.95), (i % 2 ? 1 : -1) * (3.1 + rand(i) * 1.8), 0.18, 20 - 3 * step - 1.6 - i * 0.75, 0.16)
    mesh.rotation.y = rand(i) * 0.5 - 0.25
    s.cast(mesh)
  }
  at(3, 4.7, 3.2, floraPieces.chay(), 2, 0.75); at(3, -4.8, 7.6, floraPieces.chay(), 0, 0.8)
  at(4, -4, 3.4, floraPieces.baobab(), 0, 0.42); at(4, 4.2, 4.4, floraPieces.acacia(), 0, 0.6); at(4, 4.2, 9.4, floraPieces.ghe(), 0, 0.9); at(4, -4.2, 9.2, floraPieces.xrong(), 0, 0.8); at(4, -2.6, 6.4, floraPieces.co(), 0, 0.9)
  for (const [n, o, name] of [[1.5, -1.5, 'zombie'], [5.5, -1.3, 'zombie'], [6.4, -1.4, 'zombie-toc'], [9.5, -1.5, 'zombie-toc'], [13.5, -1.3, 'zombie']] as const) s.item(zombie(name), way(n) + o, 0.18, zAt(n), 0, 0.8)
}
const pad = (hex: string): Piece[] => [spun(hex, [[0, 0], [0.86, 0], [0.86, 0.16], [0.78, 0.22], [0, 0.22]], 0, 0, 0, 30)]

const loaded = (src: string) => new Promise<HTMLImageElement>((done) => { const image = new Image(); image.onload = () => done(image); image.src = src })
async function taken(width: number, height: number, from: CanvasImageSource, cut = [0, 0, width, height], quality = 0.86) {
  const out = document.createElement('canvas'), pen = out.getContext('2d')!
  out.width = width; out.height = height
  pen.imageSmoothingQuality = 'high'
  pen.drawImage(from, cut[0], cut[1], cut[2], cut[3], 0, 0, width, height)
  return out.toDataURL('image/webp', quality)
}
async function map() {
  engine.setSize(wide, high)
  const s = mapStage(island, '#3f7480')
  await s.scene.whenReadyAsync()
  s.scene.render(); s.scene.render()
  const spots = Array.from({ length: 20 }, (_, n) => {
    const p = Vector3.Project(new Vector3(way(n), 0.3, zAt(n)), Matrix.Identity(), s.scene.getTransformMatrix(), s.camera.viewport.toGlobal(wide, high))
    return [p.x / wide, p.y / high].map((v) => Math.round(v * 1e4) / 1e4)
  })
  const url = await taken(wide, high, await loaded(canvas.toDataURL('image/png')))
  s.scene.dispose()
  return { url, spots }
}

/** One thing on a clear ground, filling a square. */
async function icon(make: (s: Stage) => void, size: number, turn = 0.35, tilt = 0.25) {
  const s = stage(), big = size * 3
  make(s)
  const camera = new FreeCamera('eye', new Vector3(Math.sin(turn) * 30 * Math.cos(tilt), Math.sin(tilt) * 30, Math.cos(turn) * 30 * Math.cos(tilt)), s.scene)
  camera.setTarget(Vector3.Zero())
  camera.mode = Camera.ORTHOGRAPHIC_CAMERA
  const view = camera.getViewMatrix(true), low = new Vector3(99, 99, 99), top = new Vector3(-99, -99, -99)
  for (const mesh of s.scene.meshes) {
    const points = mesh.getVerticesData('position') ?? [], matrix = mesh.computeWorldMatrix(true).multiply(view)
    for (let i = 0; i < points.length; i += 3) { const p = Vector3.TransformCoordinates(new Vector3(points[i], points[i + 1], points[i + 2]), matrix); low.minimizeInPlace(p); top.maximizeInPlace(p) }
  }
  const x = (low.x + top.x) / 2, y = (low.y + top.y) / 2, half = Math.max(top.x - low.x, top.y - low.y) / 2 * 1.03
  camera.orthoLeft = x - half; camera.orthoRight = x + half; camera.orthoBottom = y - half; camera.orthoTop = y + half
  engine.setSize(big, big)
  await s.scene.whenReadyAsync()
  s.scene.render(); s.scene.render()
  const url = await taken(size, size, await loaded(canvas.toDataURL('image/png')), [0, 0, big, big])
  s.scene.dispose()
  return url
}

// Where the face sits on each of the safari's plants: size, height, how far forward.
const wild: Record<string, [number, number, number]> = {
  acacia: [0.75, 4.05, 1.75], co: [0.24, 0.42, 0.34], baobab: [0.85, 2, 1.02], hoa: [0.15, 0.76, 0.12], oaihuong: [0.17, 0.62, 0.22], anhdao: [0.75, 3.55, 1.4], xrong: [0.38, 1.55, 0.25], bui: [0.24, 0.36, 0.34],
  lau: [0.28, 0.9, 0.3], duoc: [0.75, 3.35, 1.2], rung: [1.1, 5.7, 1.95], duongxi: [0.26, 0.45, 0.42], mo: [0.85, 5.1, 1.8], nam: [0.42, 2.95, 0.86], thong: [0.5, 1.62, 1.02], chay: [0.3, 1.3, 0.13],
}
// The bamboo and the coconut palm of the far side are shorter and thicker than the safari's.
const greens = ['#3f8a3c', '#57a548', '#6fba52'], golden = 2.39996
const leaf = (hex: string, a: number, y: number, long: number, wide: number, up: number): Piece => bar(hex, [[0, y, 0, 0.02, 0.02], [Math.sin(a) * long * 0.5, y + long * up, Math.cos(a) * long * 0.5, wide, 0.025], [Math.sin(a) * long, y + long * up * 0.5, Math.cos(a) * long, 0.02, 0.02]], { sides: 10, smooth: 4 })
const soil = (): Piece[] => [pebble('#5b3d2c', 0, 0.02, 0, 1.25, 0.3, 1.1), pebble('#6e4b34', 0.12, 0.09, 0.1, 0.8, 0.2, 0.7)]
const bamboo = (): Piece[] => [...soil(), ...[-0.42, -0.14, 0.14, 0.42].flatMap((x, i) => {
  const h = 1.35 + (i % 2) * 0.25
  return [spun(i % 2 ? '#8fae4a' : '#a4bd58', [...Array.from({ length: 9 }, (_, k) => [k % 2 ? 0.115 : 0.13, k * h / 8] as const), [0.02, h + 0.02] as const], x, 0, (i % 2) * 0.12), ...move([leaf('#6d9c3d', i * 2.2, h * 0.8, 0.5, 0.08, 0.3), leaf('#8fbf55', i * 2.2 + 2.4, h, 0.5, 0.08, 0.3)], x, 0, 0)]
}), ...move(face(0.42, 0, 0), 0, 0.85, 0.2)]
const coconut = (): Piece[] => [...soil(), bar('#8a6a48', [[0, 0, 0, 0.2], [0.06, 0.6, 0, 0.15], [0, 1.15, 0, 0.13]]), ...Array.from({ length: 9 }, (_, i) => leaf(greens[i % 3], i * golden, 1.72, 1.05, 0.17, 0.12)), ...move([pebble('#8a5a38', 0, 0, 0, 0.92, 0.9, 0.9, undefined, 24), ...Array.from({ length: 40 }, (_, i) => {
  const y = 1 - 2 * (i + 0.5) / 40, q = Math.sqrt(1 - y * y), a = i * golden
  return Math.cos(a) > 0.3 && Math.abs(y) < 0.6 ? [] : [bar(i % 2 ? '#a5744a' : '#74492c', [[q * Math.sin(a) * 0.44, y * 0.43 + 0.06, q * Math.cos(a) * 0.43, 0.012], [q * Math.sin(a) * 0.475, y * 0.45 - 0.02, q * Math.cos(a) * 0.465, 0.012]])]
}).flat(), pebble('#d8b27a', 0, 0.43, 0, 0.3, 0.08, 0.3), ...face(0.45, 0, 0.42)], 0, 1.4, 0.05, 0, 0.92)]
const pictures: [string, () => Promise<string>][] = [
  ...parkPlantIds.map((id): [string, () => Promise<string>] => [`book/${id}`, () => icon((s) => s.item(plantPieces(id)), 160)]),
  ...Object.entries(wild).map(([id, [r, y, z]]): [string, () => Promise<string>] => [`book/${id}`, () => icon((s) => s.item([...floraPieces[id as keyof typeof floraPieces](), ...move(face(r, 0, 0), 0, y, z)]), 160, 0.25, 0.12)]),
  ['book/tre', () => icon((s) => s.item(bamboo()), 160)], ['book/dua', () => icon((s) => s.item(coconut()), 160)],
  ...parkPlantIds.filter((id) => id !== 'sen').map((id): [string, () => Promise<string>] => [`ui/${id}`, () => icon((s) => s.item(move([...doorShapes[id].fruit, ...doorShapes[id].eyes], 0, 0, 0, 0, headAt[id].size)), 96, 0.3, 0.15)]),
  ...(['zombie', 'zombie-toc'] as const).map((name): [string, () => Promise<string>] => [`ui/${name}`, () => icon((s) => s.item(zombie(name)), 160, 0.45, 0.12)]),
  ['ui/door', () => icon((s) => door(s, 0, 0, 0, 0, 1, true), 384, 0.35, 0.12)],
  ['ui/held', () => icon((s) => s.item(pad('#ffd98a')), 160, 0, 0.91)],
  ['ui/next', () => icon((s) => s.item(pad('#ff8a66')), 160, 0, 0.91)],
  ['ui/bitten', () => icon((s) => { const { body, one, two } = zombieFolk('#5f8fc4', '#4a4a58'); s.item([...body, ...movedPieces(one, 0, hips.person, 0, [-0.35, 0, 0]), ...movedPieces(two, 0, hips.person, 0, [0.25, 0, 0])]) }, 256, 0.45, 0.12)],
  ['ui/cured', () => icon((s) => s.item(personPieces({ shirt: '#5f8fc4', pants: '#4a4a58', style: 'bun' })), 256, 0.45, 0.12)],
  ['ui/hero', () => icon((s) => s.item(hero()), 128, 0.1, 0.91)],
]
const show = (src: string, name: string) => {
  const link = document.createElement('a'), image = document.createElement('img')
  image.src = link.href = src
  link.download = `${name.split('/').pop()}.webp`
  link.dataset.name = name
  link.append(image, name)
  document.body.append(link)
}
const only = new URLSearchParams(location.search).get('only')?.split(',')
if (!only || only.includes('map')) {
  const { url, spots } = await map()
  show(url, 'map')
  const note = document.createElement('pre')
  note.id = 'spots'
  note.textContent = `${JSON.stringify(spots)}\n`
  document.body.append(note)
}
for (const [name, take] of pictures) if (!only || only.includes(name.split('/')[1])) show(await take(), name)
document.body.dataset.done = '1'
