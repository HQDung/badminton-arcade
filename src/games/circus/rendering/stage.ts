// The hall of the circus and the room behind it: light, crowd, bulbs, paper and the velvet between the two.
import { actWidth } from './frame'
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
import { makeGeometry } from '../../../geometry'
import { armPieces, fanPieces, headHeight, headPieces, legPieces, movedPieces, torsoPieces, type HairStyle, type Piece } from '../../../peopleShapes'
import { forTheWorld } from '../../../roundShapes'
import { curtain } from '../../../circusShapes'
import * as kit from './kit'
import { stepStage, type Crowd, type Mind, type Mood, type Paper, type StageState } from './stage.hot'

export type View = 'ring' | 'wings'
export type Stage = {
  scene: Scene
  camera: FreeCamera
  geometry: ReturnType<typeof makeGeometry>
  /** What belongs to the ring, and to the room behind it. Only one of them is drawn. */
  inside: TransformNode
  wings: TransformNode
  readonly view: View
  /** Shuts the velvet, lets `behind` change the stage, and opens it on `view`. */
  through(view: View, behind: () => void, done: () => void): void
  /** The velvet is on its way. */ readonly passing: boolean
  setMood(mood: Mood): void
  gasp(): void
  /** The stars over the arch, one after the other; 0 takes them away. */ showStars(earned: number): void
  setBulbs(lit: number): void
  /** The colours the lamps sweep with. */ setHues(hues: readonly string[]): void
  /** The colour of the whole house for an act that wants one, 1 for each of red, green and blue as it is. */ setTint(tint: readonly number[]): void
  /** How many metres the act needs from side to side. */ setWidth(metres: number, lower?: number): void
  follow(x: number, y: number): void
  keepLit(meshes: readonly AbstractMesh[]): void
  /** Two round glows that face us and two that lie on the sand, dark until their strength is above 0. */ sparks: readonly Halo[]
  marks: readonly Halo[]
  /** One more round glow, in the room behind the ring. */ wingsGlow(hex: string): Halo
  /** Small round lamps that always shine, with their glow. */ lamps(spots: readonly (readonly [number, number, number])[], parent: TransformNode): void
  /** A flat shape of light that faces us: points with the strength of each, joined by triangles. */ light(hex: string, points: readonly (readonly [x: number, y: number, strength: number])[], triangles: readonly number[], parent?: TransformNode, /** Its points and their strength change while it shines. */ living?: boolean): Light
  /** Metres from the middle of the act to what is seen at `x` on the screen, -1 at its left edge and 1 at its right. */ metresAt(x: number): number
  /** The place at z = 0, in metres, that is seen at a point of the screen: -1 to 1 from the left and from the bottom. */ placeAt(x: number, y: number): readonly [number, number]
  /** Where a place in the hall is on the screen: 0 to 1 from the left and from the top. */ screenAt(x: number, y: number, z: number): readonly [number, number]
  /** The eye goes along the room behind the ring to this place, or is there at once. */ goTo(x: number, atOnce?: boolean): void
  /** The camera steps back by this share, 0 for the usual place. */ stepBack(share: number): void
  /** The clock the crowd claps by. */ readonly clock: number
  /** Moves everything on without drawing it. */ update(seconds: number): void
  render(seconds: number): void
}
export type Halo = { place(x: number, y: number, z: number, size: number, strength: number): void }
export type Light = { mesh: Mesh; /** 0 puts it out. */ glow(strength: number): void }

const fov = 0.8
const shirts = ['#d9577e', '#e7b04e', '#2f9c95', '#5f7fb8', '#e98a4a', '#efe3c8']
const hairs = ['#3a2a22', '#241d1f', '#6b4630', '#8a6a48', '#59504c', '#3a2a22']
const skins = ['#dfb28c', '#c98f66', '#f0c7a2', '#8f5c40', '#dfb28c', '#b77b55']
const beamHues = ['#ff7fa8', '#5fe0d0', '#ffd45c', '#ff9f5c', '#8fa8ff', '#ff7fa8']
const papers = ['#ff7fa8', '#5fe0d0', '#ffd45c', '#fff3dc', '#ff8a5c', '#9db4ff']
const own = (i: number, k = 1) => { const v = Math.sin(i * 127.1 * k + 11.7) * 43758.5453; return v - Math.floor(v) }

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
  const inside = new TransformNode('inside', scene), wings = new TransformNode('wings', scene)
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

  function matricesAt(spots: readonly (readonly [number, number, number])[], k = 1) {
    const out = new Float32Array(spots.length * 16)
    spots.forEach(([x, y, z], i) => Matrix.Scaling(k, k, k).multiply(Matrix.Translation(x, y, z)).copyToArray(out, i * 16))
    return out
  }
  function many(mesh: Mesh, matrices: Float32Array, live = false) { mesh.thinInstanceSetBuffer('matrix', matrices, 16, !live); mesh.alwaysSelectAsActiveMesh = true; return mesh }
  // --- Inside ---
  forTheWorld(() => {
    still(lay('hall cloth', kit.hallPieces(), inside))
    still(lay('ring floor', kit.floorPieces(), inside))
    still(lay('stand', kit.standPieces(), inside))
    still(lay('front benches', kit.frontBenches(), inside))
  })
  still(lay('ring edge', kit.curbPieces(), inside))
  still(lay('arch', kit.archPieces(), inside))
  still(lay('back velvet', [...movedPieces(curtain(1, 2.3, 1, 0, 7), -1, 0, -5.45), ...movedPieces(curtain(1, 2.3, -1, 0, 7), 1, 0, -5.45)], inside))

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
    return { mesh, paint: gold, age: -Infinity }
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

  // The velvet right before the eye, for every change of place.
  const veil = new TransformNode('veil', scene)
  veil.parent = camera
  veil.position.z = -3
  const drapes = ([-1, 1] as const).map((s) => {
    const mesh = lay('veil', movedPieces(curtain(4.4, 6, s, 0, 18, '#8f2f3a', 0.16), 0, -3, 0), veil)
    mesh.renderingGroupId = 2
    return { mesh, s }
  })
  veil.setEnabled(false)

  const s: StageState = {
    time: 0, calm, mood: 'watch', view: 'wings', mind, crowds, beams, bulbs, stars, paper, scraps, house: new Float32Array([1, 1, 1]), tint: new Float32Array([1, 1, 1]), level: 0.62, gaspLeft: 0,
    width: actWidth, lower: 0, back: 0, backWanted: 0, spot, spotCone, spotLight, spotPool, spotDisc, wanted: new Vector3(0, 3.6, 0), aimed: new Vector3(0, 3.6, 0),
    veil, drapes, passage: 0, passed: null, behind: null, aside: 0, asideWanted: 0, camera, target: new Vector3(), aspect: 1,
  }
  // Whoever acts stays in full light while the hall goes dark: they are drawn after it.
  scene.setRenderingAutoClearDepthStencil(1, false)
  scene.onBeforeRenderingGroupObservable.add(({ renderingGroupId }) => { if (renderingGroupId === 0) light(s.house[0], s.house[1], s.house[2]); else if (renderingGroupId === 1) light(1, 1, 1); else light(0.8, 0.8, 0.8) })

  const halo = (hex: string, flat: boolean, parent = inside): Halo => {
    const glow = shine('glow ' + hex, hex, 0), disc = glowMesh('glow', [discLine], glow, 24)
    disc.parent = parent; disc.rotation.x = flat ? 0 : Math.PI / 2; disc.renderingGroupId = parent === inside ? 1 : 0
    disc.setEnabled(false)
    return { place(x, y, z, size, strength) { disc.setEnabled(strength > 0.01); disc.position.set(x, y, z); disc.scaling.setAll(size); glow.alpha = strength } }
  }
  const sparks = [halo('#ffd98a', false), halo('#ffd98a', false)], marks = [halo('#ffe9b8', true), halo('#ffe9b8', true)]
  const lightShape = (hex: string, points: readonly (readonly [number, number, number])[], triangles: readonly number[], parent = inside, living = false): Light => {
    const material = shine('light ' + hex, hex, 0), mesh = new Mesh('light', scene), data = new VertexData()
    Object.assign(data, { positions: points.flatMap(([x, y]) => [x, y, 0]), normals: points.flatMap(() => [0, 0, 1]), colors: points.flatMap(([, , a]) => [1, 1, 1, a]), indices: [...triangles] })
    data.applyToMesh(mesh, living)
    mesh.hasVertexAlpha = true
    mesh.isPickable = false
    mesh.material = material
    mesh.parent = parent
    mesh.renderingGroupId = 1
    mesh.setEnabled(false)
    return { mesh, glow(strength) { mesh.setEnabled(strength > 0.01); material.alpha = strength } }
  }
  const seenAt = new Vector3(), onScreen: [number, number] = [0, 0], inHall: [number, number] = [0, 0]
  let opened = false
  function showOnly(view: View) {
    s.view = view
    wings.setEnabled(view === 'wings')
    inside.setEnabled(view === 'ring')
    scene.clearColor = Color4.FromHexString(view === 'wings' ? '#2a1a2cff' : '#1d1024ff')
  }
  showOnly('wings')
  function update(seconds: number) {
    s.aspect = engine.getAspectRatio(camera)
    stepStage(s, seconds)
  }
  return {
    scene, camera, geometry, inside, wings, sparks, marks,
    wingsGlow: (hex) => halo(hex, false, wings),
    lamps(spots, parent) {
      const glass = many(lay('small lamps', kit.bulbGlass(), parent, paint('small lamps', '#ffe2a0', 1)), matricesAt(spots, 0.42)), disc = glowMesh('small lamp glow', [discLine], shine('small lamp glow', '#ffb35c', 0.5), 12)
      glass.freezeWorldMatrix()
      disc.bakeTransformIntoVertices(Matrix.RotationX(Math.PI / 2))
      disc.parent = parent
      many(disc, matricesAt(spots.map(([x, y, z]) => [x, y, z + 0.06]), 0.3))
    },
    light: lightShape,
    metresAt: (x) => x * engine.getAspectRatio(camera) * Math.tan(fov / 2) * camera.position.z,
    placeAt(x, y) {
      const tall = Math.tan(fov / 2), { position } = camera, pitch = Math.atan2(s.target.y - position.y, position.z - s.target.z), up = y * tall
      const deep = position.z / (Math.cos(pitch) - up * Math.sin(pitch))
      inHall[0] = position.x + x * tall * engine.getAspectRatio(camera) * deep
      inHall[1] = position.y + (Math.sin(pitch) + up * Math.cos(pitch)) * deep
      return inHall
    },
    screenAt(x, y, z) {
      const view = camera.getViewMatrix(true), deep = camera.position.z - z, tall = Math.tan(fov / 2)
      Vector3.TransformCoordinatesToRef(seenAt.set(x, y, z), view, seenAt)
      const away = Math.abs(seenAt.z) || deep
      onScreen[0] = 0.5 + seenAt.x / (away * tall * engine.getAspectRatio(camera)) / 2
      onScreen[1] = 0.5 - seenAt.y / (away * tall) / 2
      return onScreen
    },
    get view() { return s.view },
    get clock() { return s.time },
    get passing() { return !!s.passed },
    through(view, behind, done) {
      if (s.passed) return
      s.passed = done
      s.behind = () => { paper.left = 0; showOnly(view); behind() }
      // The first time the velvet is shut already.
      s.passage = opened ? 0.75 : 1.2
      opened = true
    },
    showStars(earned) { stars.forEach((star, i) => { star.age = earned ? -i * 0.32 : -Infinity; star.mesh.setEnabled(false); star.paint.diffuseColor.copyFrom(i < earned ? starGold : starDim); star.paint.diffuseColor.scaleToRef(i < earned ? 0.9 : 0.1, star.paint.emissiveColor) }) },
    setMood(next) {
      if (next === 'burst' && s.mood !== 'burst') { mind.sinceBurst = 0; throwPaper() }
      s.mood = next
    },
    gasp() { s.gaspLeft = 0.3 },
    setBulbs(lit) { bulbs.forEach((bulb, i) => { bulb.want = i < lit ? 1 : 0 }) },
    setTint(tint) { s.tint.set(tint) },
    setWidth(metres, lower = 0) { s.width = metres; s.lower = lower },
    setHues(hues) { beams.forEach((beam, i) => { for (const material of [beam.material, beam.pool]) material.emissiveColor = Color3.FromHexString(hues[i % hues.length]) }) },
    follow(x, y) { s.wanted.set(x, y, 0) },
    keepLit(meshes) { for (const mesh of meshes) mesh.renderingGroupId = 1 },
    goTo(x, atOnce) { s.asideWanted = x; if (atOnce) s.aside = x },
    stepBack(share) { s.backWanted = share },
    update,
    render(seconds) { update(seconds); scene.render() },
  }
}
