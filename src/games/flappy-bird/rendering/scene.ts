// The sea, the haze, the rings and the bird on one canvas.
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera'
import type { AbstractEngine } from '@babylonjs/core/Engines/abstractEngine'
import { Constants } from '@babylonjs/core/Engines/constants'
import { Engine } from '@babylonjs/core/Engines/engine'
import { DirectionalLight } from '@babylonjs/core/Lights/directionalLight'
import { HemisphericLight } from '@babylonjs/core/Lights/hemisphericLight'
import { ShadowGenerator } from '@babylonjs/core/Lights/Shadows/shadowGenerator'
import '@babylonjs/core/Lights/Shadows/shadowGeneratorSceneComponent'
import { Color3, Color4 } from '@babylonjs/core/Maths/math.color'
import { Vector3 } from '@babylonjs/core/Maths/math.vector'
import { Mesh } from '@babylonjs/core/Meshes/mesh'
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import { Scene } from '@babylonjs/core/scene'
import { attachFlatTone, flatWorld } from '../../../flatTone'
import { makeGeometry } from '../../../geometry'
import { createEye } from '../gameplay/camera'
import { coinIn } from '../gameplay/coins'
import { ahead, birdRadius, createFlight, flap as flapNow, ringRadius, type Flight } from '../gameplay/flight'
import { loadModels, type ColoredShape } from './models'
import { drawFlight, gridStep, type FlightState } from './scene.hot'
import { coinPieces, modelRadius, red, redPost, wingAt } from './shapes'

export type Seen = { state: Flight['state']; score: number; coins: number; cause: Flight['cause'] }
export type FlightOptions = {
  calm: boolean
  onSeen: (seen: Seen) => void
  seed?: () => number
  makeEngine?: (canvas: HTMLCanvasElement) => AbstractEngine
  load?: typeof loadModels
}
export type FlightView = {
  ready: Promise<void>
  flap(): void
  again(): void
  pause(): void
  resume(): void
  resize(): void
  /** Moves everything on without drawing it. */ step(seconds: number): void
  dispose(): void
  readonly scene: Scene
  readonly flight: Flight
}

const sky = '#96d3ec', sea = '#0f5b80', line = '#0b4866'
/** The way the sun shines: low and from behind, so that the bird sees its own shadow ahead; its gleam comes into view when the way turns. */
const sunWay = new Vector3(0.65, -0.5, 0.6)
const behind = 2, pool = ahead + behind
/** Only what is this near throws a shadow one can see. */
const shaded = 5

const openEngine = (canvas: HTMLCanvasElement): AbstractEngine => new Engine(canvas, true, { adaptToDeviceRatio: false, powerPreference: 'high-performance', doNotHandleContextLost: true })

function flatMesh(name: string, scene: Scene, quads: readonly (readonly [x0: number, z0: number, x1: number, z1: number])[], y: number) {
  const mesh = new Mesh(name, scene), data = new VertexData(), positions: number[] = [], normals: number[] = [], indices: number[] = []
  for (const [x0, z0, x1, z1] of quads) {
    const n = positions.length / 3
    positions.push(x0, y, z0, x1, y, z0, x1, y, z1, x0, y, z1)
    for (let i = 0; i < 4; i++) normals.push(0, 1, 0)
    indices.push(n, n + 1, n + 2, n, n + 2, n + 3)
  }
  Object.assign(data, { positions, normals, indices })
  data.applyToMesh(mesh)
  return mesh
}

export function mountFlight(canvas: HTMLCanvasElement, options: FlightOptions): FlightView {
  flatWorld()
  const engine = (options.makeEngine ?? openEngine)(canvas), scene = new Scene(engine)
  scene.useRightHandedSystem = true
  scene.skipPointerMovePicking = true
  scene.clearColor = Color4.FromColor3(Color3.FromHexString(sky), 1)
  scene.fogMode = Scene.FOGMODE_LINEAR
  scene.fogColor = Color3.FromHexString(sky)
  scene.fogStart = 14
  scene.fogEnd = 100
  const camera = new FreeCamera('eye', new Vector3(0, 5, -7), scene)
  camera.fov = 1.1
  camera.minZ = 0.3
  camera.maxZ = 260
  const sun = new DirectionalLight('sun', sunWay.normalize(), scene), air = new HemisphericLight('air', new Vector3(0, 1, 0), scene)
  // The flat tone reads both lights as one colour: together they are full light.
  sun.diffuse.set(1.074, 0.828, 0.66)
  air.diffuse.set(0.716, 0.552, 0.44)

  const geometry = makeGeometry(scene), { paint } = geometry
  const water = new TransformNode('water', scene), wide = 220
  const sheet = flatMesh('sea', scene, [[-wide, -wide, wide, wide]], 0)
  const lines = Array.from({ length: Math.floor(wide / gridStep) * 2 + 1 }, (_, i) => (i - Math.floor(wide / gridStep)) * gridStep)
  const grid = flatMesh('lines on the sea', scene, lines.flatMap((at) => [[at - 0.035, -wide, at + 0.035, wide], [-wide, at - 0.035, wide, at + 0.035]] as const), 0.012)
  sheet.material = paint('sea', sea)
  grid.material = paint('lines', line)
  for (const mesh of [sheet, grid]) { mesh.material!.backFaceCulling = false; mesh.parent = water; mesh.receiveShadows = true; mesh.alwaysSelectAsActiveMesh = true }

  const shadow = new ShadowGenerator(1024, sun)
  shadow.filter = ShadowGenerator.FILTER_PCF
  shadow.filteringQuality = ShadowGenerator.QUALITY_MEDIUM
  shadow.setDarkness(0.2)
  shadow.bias = 0.002
  sun.shadowMinZ = 1
  sun.shadowMaxZ = 170

  /** Light that only adds: bright in the middle and gone at the rim. */
  function shine(name: string, hex: string, line: readonly (readonly [out: number, strength: number])[], flat: boolean) {
    const mesh = new Mesh(name, scene), data = new VertexData(), sides = 48, positions: number[] = [], colors: number[] = [], normals: number[] = [], indices: number[] = []
    line.forEach(([out, strength], j) => {
      for (let i = 0; i <= sides; i++) {
        const a = i / sides * Math.PI * 2, x = Math.cos(a) * out, y = Math.sin(a) * out
        positions.push(x, flat ? 0 : y, flat ? y : 0); normals.push(0, flat ? 1 : 0, flat ? 0 : 1); colors.push(1, 1, 1, strength)
        if (j && i) { const n = j * (sides + 1) + i; indices.push(n, n - 1, n - sides - 2, n, n - sides - 2, n - sides - 1) }
      }
    })
    Object.assign(data, { positions, normals, colors, indices })
    data.applyToMesh(mesh)
    const material = paint(name, '#000000')
    material.emissiveColor = Color3.FromHexString(hex)
    material.disableLighting = true
    material.disableDepthWrite = true
    material.backFaceCulling = false
    material.alphaMode = Constants.ALPHA_ADD
    mesh.material = material
    mesh.hasVertexAlpha = true
    mesh.applyFog = false
    mesh.alwaysSelectAsActiveMesh = true
    return mesh
  }
  const disc = shine('sun', '#fff3cf', [[0, 1], [9, 1], [10.5, 0.55], [18, 0.26], [32, 0.09], [52, 0]], false)
  disc.billboardMode = Mesh.BILLBOARDMODE_ALL
  const glint = shine('sun on the sea', '#eaf6ff', [[0, 1], [0.22, 0.95], [0.42, 0.62], [0.65, 0.26], [0.85, 0.07], [1, 0]], true)
  // Longer on the way to the sun.
  glint.rotation.y = Math.atan2(sunWay.x, sunWay.z)

  const bird = new TransformNode('bird', scene), left = new TransformNode('left wing', scene), right = new TransformNode('right wing', scene)
  left.parent = right.parent = bird
  bird.scaling.setAll(birdRadius / modelRadius)
  left.position.x = -wingAt
  right.position.x = wingAt
  const seed = options.seed ?? (() => Math.floor(Math.random() * 2 ** 31))
  let flight = createFlight(seed())

  const birdMeshes: Mesh[] = [], rings: { root: TransformNode; ring: Mesh; post: Mesh }[] = []
  /** The coin of each ring in the pool, at the same place in the list. */
  const coins: Mesh[] = []
  const s: FlightState = { flight, eye: createEye(flight), camera, sun, bird, left, right, sea: water, disc, glint, coins, spin: 0, calm: options.calm, sinceFlap: 1, bank: 0, was: 0 }
  let hit: (typeof rings)[number] | null = null, laid = -1, told: Seen | null = null, gone = false, paused = false

  function put({ root, ring, post }: (typeof rings)[number], n: number) {
    const at = flight.rings[n]
    root.setEnabled(!!at)
    if (!at) return
    root.position.set(at.x, at.y, at.z)
    root.rotation.y = at.yaw
    post.scaling.y = at.y - ringRadius
  }
  /** Every ring keeps its place in the pool, so that only the one left behind moves on. */
  function lay() {
    laid = flight.next
    const from = Math.max(0, flight.next - behind), casters: Mesh[] = [...birdMeshes]
    for (let n = from; n < from + rings.length; n++) {
      const one = rings[n % rings.length]
      put(one, n)
      const worth = n < flight.next ? 0 : coinIn(n), coin = coins[n % rings.length]
      coin.setEnabled(worth > 0)
      // Worth more, and so a little bigger.
      if (worth) coin.scaling.setAll(0.85 + worth * 0.15)
      if (worth && n < flight.next + shaded) casters.push(coin)
      if (n < flight.next + shaded) casters.push(one.ring, one.post)
    }
    shadow.getShadowMap()!.renderList = casters
  }
  function tell() {
    const { state, score, coins: got, cause } = flight
    if (told && told.state === state && told.score === score && told.coins === got && told.cause === cause) return
    told = { state, score, coins: got, cause }
    options.onSeen(told)
  }

  const ready = (async () => {
    const models = await (options.load ?? loadModels)(scene)
    if (gone) return
    const skin = attachFlatTone(paint('soft flight', '#ffffff'), { figure: true })
    const build = (name: string, shape: ColoredShape, parent: TransformNode, hex?: string) => {
      const mesh = new Mesh(name, scene), data = new VertexData()
      const { positions, normals, indices } = shape, tint = hex && Color3.FromHexString(hex)
      Object.assign(data, { positions, normals, indices, colors: tint ? shape.colors.map((v, i) => [tint.r, tint.g, tint.b, 1][i % 4]) : shape.colors })
      data.applyToMesh(mesh)
      mesh.material = skin
      mesh.parent = parent
      mesh.isPickable = false
      return mesh
    }
    birdMeshes.push(build('bird body', models.bird.body, bird), build('left wing', models.bird.left, left), build('right wing', models.bird.right, right))
    for (let i = 0; i < pool; i++) {
      const root = new TransformNode(`ring ${i}`, scene), first = rings[0]
      const ring = first ? first.ring.clone('ring', root) : build('ring', models.ring.ring, root)
      const post = first ? first.post.clone('post', root) : build('post', models.ring.post, root)
      post.position.y = -ringRadius
      rings.push({ root, ring, post })
    }
    // As bright as on its icon from every side: a coin is there to be seen.
    const gold = paint('flappy bird coin', '#ffffff')
    gold.disableLighting = true
    gold.emissiveColor.set(1, 1, 1)
    for (const { root } of rings) {
      const coin = coins[0] ? coins[0].clone('coin', root) : geometry.item('coin', coinPieces(), 0, 0, 0, gold)
      coin.parent = root
      coin.isPickable = false
      coins.push(coin)
    }
    const root = new TransformNode('hit ring', scene)
    hit = { root, ring: build('hit ring', models.ring.ring, root, red), post: build('hit post', models.ring.post, root, redPost) }
    hit.post.position.y = -ringRadius
    root.setEnabled(false)
    lay()
    // The sea may have been drawn while nothing threw a shadow yet: it has to look again.
    for (const mesh of [sheet, grid]) mesh.material!.markAsDirty(Constants.MATERIAL_LightDirtyFlag)
    step(0)
    tell()
  })()

  function step(seconds: number) {
    drawFlight(s, seconds)
    if (rings.length && laid !== flight.next) lay()
    if (hit && flight.hit !== null && !hit.root.isEnabled()) {
      put(hit, flight.hit)
      rings[flight.hit % rings.length].root.setEnabled(false)
    }
    if (rings.length) tell()
  }
  let last = performance.now()
  function frame() {
    const now = performance.now()
    step(paused ? 0 : Math.min(0.1, (now - last) / 1000))
    last = now
    scene.render()
  }
  function resize() {
    engine.setHardwareScalingLevel(1 / Math.min(2, globalThis.devicePixelRatio || 1))
    engine.resize()
    // Upright phones see enough to either side.
    camera.fov = engine.getRenderWidth() < engine.getRenderHeight() ? 1.25 : 1.1
  }
  resize()
  engine.runRenderLoop(frame)

  return {
    ready, resize, step, scene,
    get flight() { return flight },
    flap() {
      if (!rings.length || flight.state === 'over') return
      flapNow(flight)
      s.sinceFlap = 0
      tell()
    },
    again() {
      flight = s.flight = createFlight(seed())
      s.eye = createEye(flight)
      s.bank = s.was = 0
      hit?.root.setEnabled(false)
      lay()
      step(0)
    },
    pause() { paused = true },
    resume() { paused = false },
    dispose() {
      if (gone) return
      gone = true
      engine.stopRenderLoop(frame)
      scene.dispose()
      engine.dispose()
    },
  }
}
