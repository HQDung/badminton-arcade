// The twin city at dusk, where the door is held: the layout of the approved sample
// (docs/superpowers/specs/2026-12-26-zombie-door-sample/render.ts.txt, `battle`).
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera'
import type { AbstractEngine } from '@babylonjs/core/Engines/abstractEngine'
import { Engine } from '@babylonjs/core/Engines/engine'
import { DirectionalLight } from '@babylonjs/core/Lights/directionalLight'
import { HemisphericLight } from '@babylonjs/core/Lights/hemisphericLight'
import { ShadowGenerator } from '@babylonjs/core/Lights/Shadows/shadowGenerator'
import '@babylonjs/core/Lights/Shadows/shadowGeneratorSceneComponent'
import { Color3, Color4 } from '@babylonjs/core/Maths/math.color'
import { Matrix, Vector3 } from '@babylonjs/core/Maths/math.vector'
import type { Mesh } from '@babylonjs/core/Meshes/mesh'
import '@babylonjs/core/Meshes/thinInstanceMesh'
import { Scene } from '@babylonjs/core/scene'
import { cuts, solid } from '../../../blockShapes'
import { cottage, lampGlobe, streetLamp } from '../../../cityShapes'
import { joined, loadDoorModels, type ColoredShape } from '../../../doorModels'
import { pouch } from '../../../doorShapes'
import { flatWorld } from '../../../flatTone'
import type { ParkPlantId } from '../../../friends'
import { makeGeometry } from '../../../geometry'
import { bar, move, pebble } from '../../../itemShapes'
import { armPieces, headHeight, headPieces, legPieces, movedPieces, shoulder, torsoPieces, type PersonLook, type Piece } from '../../../peopleShapes'
import { makeGovernor, sharpSteps } from '../../../perf'
import { flagstone, forTheWorld, placed, ringData, roundedRect, slabData } from '../../../roundShapes'
import { floraPieces } from '../../../safariShapes'
import { tuft } from '../../../sceneryShapes'
import { lanes, lawn, type Aim, type Battle } from '../gameplay/battle'
import { slingAt, writeBattle, type BattleArt, type Bits, type Layer, type PlantLayers, type ZombieLayers } from './battleScene.hot'

export type Spot = { x: number; y: number }
export type BattleView = {
  ready: Promise<void>
  /** The fight to draw; null rests the picture. */
  show(b: Battle | null): void
  aim(a: Aim | null): void
  /** Draws the edge of the lawn while this one waits for its place. */
  offer(id: ParkPlantId | null): void
  /** Shows the one on offer in the finger's hold, there on the lawn. */
  place(at: { x: number; z: number } | null): void
  /** Points on the canvas run from 0 to 1; a spot is in metres on the lawn. */
  spotAt(x: number, y: number): { x: number; z: number } | null
  spotPoint(x: number, z: number): Spot
  dropAt(x: number, y: number): number
  dropPoint(index: number): Spot
  slingPoint(): Spot
  setReduced(on: boolean): void
  resize(): void
  dispose(): void
}

const dusk = '#4f7f86'
const rand = (seed: number) => {
  const v = Math.sin(seed * 127.1 + 11.7) * 43758.5453
  return v - Math.floor(v)
}

const hero = (): Piece[] => {
  const look: PersonLook = { shirt: '#f4efe3', pants: '#2f4a7a', skin: '#eab896', shoes: '#e0584d', hair: '#2e2430' }
  return [...legPieces(look), ...torsoPieces(look), ...movedPieces(armPieces(look, -1), -shoulder.x, shoulder.y, 0), ...movedPieces(armPieces(look, 1), shoulder.x, shoulder.y, 0),
    ...movedPieces([...headPieces(look), solid('#e0483e', cuts.block, [[0.075, 0.512, 0.488, 0, 0], [0.14, 0.512, 0.488, 0, 0]], 0.09, [0.012, 0.012]), bar('#e0483e', [[0.1, 0.1, -0.24, 0.035, 0.03], [0.17, 0, -0.34, 0.05, 0.015], [0.14, -0.12, -0.37, 0.05, 0.012]])], 0, headHeight, 0)]
}

/** A dashed line round the lawn. */
function lawnEdge(): Piece[] {
  const { x0, x1, z0, z1 } = { x0: lawn.x0 - 0.35, x1: lawn.x1 + 0.35, z0: lawn.z0 - 0.35, z1: lawn.z1 + 0.35 }
  const side = (ax: number, az: number, bx: number, bz: number) => {
    const count = Math.round(Math.hypot(bx - ax, bz - az) / 0.8)
    return Array.from({ length: count }, (_, i) => {
      const at = (k: number): [number, number, number, number] => [ax + (bx - ax) * (i + k) / count, 0, az + (bz - az) * (i + k) / count, 0.035]
      return bar('#ffffff', [at(0.22), at(0.78)], { sides: 6 })
    })
  }
  return [...side(x0, z0, x1, z0), ...side(x1, z0, x1, z1), ...side(x1, z1, x0, z1), ...side(x0, z1, x0, z0)]
}

/** What lies on the ground: the grass and the stones. */
function ground(): Piece[] {
  const all: Piece[] = [{ hex: '#4f7f5a', shape: placed(slabData(roundedRect(90, 90, 2), 0.06), 0, -0.06, -20) }]
  for (const x of lanes) {
    const hexes = ['#8d9a90', '#7f8d86', '#98a498'], from = -26, long = 30.4, count = Math.round(long / 0.62)
    for (let i = 0; i < count; i++) for (let j = 0; j < 2; j++) {
      const seed = x * 9 + i * 13 + j * 7
      all.push({ hex: hexes[Math.floor(rand(seed) * 3)], shape: placed(slabData(flagstone(0.62, 0.55, seed), 0.05), x - ((j + 0.5) * 0.7 - 0.7), 0.03 + rand(seed) * 0.01, from + long * (i + 0.5) / count) })
    }
  }
  return all
}

/** Everything that stands still and throws a shadow. */
function things(): Piece[] {
  const all: Piece[] = []
  for (const [x, z, wide, wall, roof] of [[-7.5, -12, 4.4, '#8fa39a', '#5d6f7a'], [7.6, -14, 4.6, '#9aa08f', '#6a5a66'], [-8.5, -21, 5, '#7f958f', '#54646e'], [8.2, -23, 5, '#8b9a94', '#5d6f7a'], [-4, -31, 5, '#7f958f', '#54646e'], [3.5, -32, 5.4, '#8b9a94', '#6a5a66']] as const) {
    all.push(...move(cottage(wide, 3.4, wall, roof, '#4a4450', '#4a4450', '#5f7a7a'), x, 0, z, x < 0 ? 0.7 : -0.7, 1.25))
  }
  for (const [x, z] of [[-5, -5], [5, -7.5], [-5.2, -16], [5.4, -19]]) all.push(...move(floraPieces.chay(), x, 0, z, x, 1.15))
  for (const { x, z } of lamps) all.push(...move(streetLamp('#3b4a55'), x, 0, z))
  for (let i = 0; i < 46; i++) {
    const x = (rand(i) - 0.5) * 13, z = 5 - rand(i + 50) * 22
    if (Math.abs(x) > 3.2) all.push(...move(tuft(['#5f9156', '#46784e', '#7a9f5c']), x, 0, z, i, 1.2))
  }
  return [...all, ...move(hero(), -1.25, 0, 5.75, Math.PI - 0.5, 0.95)]
}
const lamps = [{ x: -3.9, z: -0.8, lit: true }, { x: 3.95, z: -3.4, lit: true }, { x: -4.1, z: -10, lit: false }, { x: 4.1, z: -12, lit: false }]

const views = new WeakMap<Scene, (dt: number) => void>()
/** One frame, drawn at once: for the tests, which have no render loop. */
export const drawBattle = (scene: Scene, dt: number) => views.get(scene)?.(dt)

export function mountBattle(canvas: HTMLCanvasElement, given?: AbstractEngine): BattleView {
  if (!given && !Engine.isSupported) throw new Error('WebGL unavailable')
  const engine = given ?? new Engine(canvas, true, { powerPreference: 'high-performance', adaptToDeviceRatio: false, canvasTabIndex: -1 })
  try {
    return build(canvas, engine)
  } catch (error) {
    engine.dispose()
    throw error
  }
}

function build(canvas: HTMLCanvasElement, engine: AbstractEngine): BattleView {
  flatWorld()
  const scene = new Scene(engine)
  scene.useRightHandedSystem = true
  scene.skipPointerMovePicking = true
  scene.clearColor = Color4.FromHexString(`${dusk}ff`)
  scene.fogMode = Scene.FOGMODE_EXP2
  scene.fogColor = Color3.FromHexString(dusk)
  scene.fogDensity = 0.021
  const light = new Color3(0.62 * 1.79, 0.8 * 1.38, 0.86 * 1.1)
  const sun = new DirectionalLight('low sun', new Vector3(0.55, -1, -0.5), scene)
  sun.diffuse = light.scale(0.6)
  sun.position = new Vector3(-14, 26, 14)
  const sky = new HemisphericLight('dusk', new Vector3(0, 1, 0), scene)
  sky.diffuse = light.scale(0.4)
  const camera = new FreeCamera('the door', new Vector3(0, 8.6, 14.6), scene)
  camera.setTarget(new Vector3(0, 0.6, -0.9))
  camera.fov = 0.86
  camera.minZ = 0.2
  camera.maxZ = 90

  const geometry = makeGeometry(scene), white = geometry.paint('twin city', '#ffffff')
  const shadow = engine.name !== 'NullEngine' ? new ShadowGenerator(2048, sun) : null
  if (shadow) {
    shadow.usePercentageCloserFiltering = true
    shadow.bias = 0.003
    shadow.normalBias = 0.02
    shadow.darkness = 0.1
  }
  const lay = (name: string, shape: ColoredShape) => {
    const mesh = geometry.shaped(name, 0, 0, 0, { ...shape, uvs: [] }, white)
    mesh.setVerticesData('color', shape.colors)
    mesh.isPickable = false
    return mesh
  }
  for (const [name, pieces, casts] of [['twin ground', ground, false], ['twin city', things, true]] as const) {
    const mesh = lay(name, joined(forTheWorld(pieces)))
    mesh.receiveShadows = true
    if (casts) shadow?.addShadowCaster(mesh)
    mesh.freezeWorldMatrix()
    mesh.doNotSyncBoundingInfo = true
  }
  for (const lit of [true, false]) {
    const globes = joined(lamps.filter((lamp) => lamp.lit === lit).flatMap(({ x, z }) => move(lampGlobe('#ffffff'), x, 0, z)))
    const mesh = geometry.shaped('lamp globes', 0, 0, 0, { ...globes, uvs: [] }, geometry.paint('lamp globes', lit ? '#ffd98a' : '#6f8a8c', 1))
    mesh.isPickable = false
    mesh.freezeWorldMatrix()
  }

  const all: Layer[] = []
  function layer(name: string, shape: ColoredShape, most: number, { glow, casts = false }: { glow?: string; casts?: boolean } = {}): Layer {
    const mesh = glow ? geometry.shaped(name, 0, 0, 0, { ...shape, uvs: [] }, geometry.paint(name, glow, 1)) : lay(name, shape)
    const at = new Float32Array(most * 16)
    mesh.isPickable = false
    mesh.alwaysSelectAsActiveMesh = true
    mesh.thinInstanceSetBuffer('matrix', at, 16, false)
    mesh.thinInstanceCount = 0
    mesh.setEnabled(false)
    if (casts) shadow?.addShadowCaster(mesh)
    const made = { mesh, at, n: 0, most }
    all.push(made)
    return made
  }
  const bits = (name: string, shape: Piece[], most: number, glow?: string): Bits => ({
    x: new Float32Array(most), y: new Float32Array(most), z: new Float32Array(most), vx: new Float32Array(most), vy: new Float32Array(most), vz: new Float32Array(most),
    left: new Float32Array(most), next: 0, layer: layer(name, joined(shape), most, { glow }),
  })

  let art: BattleArt | null = null, battle: Battle | null = null, resting = true, disposed = false, reduced = false, aim: Aim | null = null, offer: ParkPlantId | null = null, held: { x: number; z: number } | null = null
  const ready = loadDoorModels(scene).then((models) => {
    if (disposed) return
    const plants = Object.fromEntries((['duaHau', 'ot', 'sauRieng', 'chuoi', 'chomChom', 'sen'] as const).map((id): [ParkPlantId, PlantLayers] => {
      const { plant, fruit, eyes } = models[id], flying = 9
      return [id, { plant: layer(`${id} plant`, plant, 12, { casts: true }), fruit: fruit ? layer(`${id} fruit`, fruit, 12 + flying, { casts: true }) : null, eyes: layer(`${id} eyes`, eyes, 12 + flying) }]
    })) as Record<ParkPlantId, PlantLayers>
    const zombie = (name: 'zombie' | 'zombie-toc') => Object.fromEntries(Object.entries(models[name]).map(([group, shape]) =>
      [group, layer(`${name} ${group}`, shape, 64, { casts: group !== 'weed' })])) as ZombieLayers
    const sling = lay('sling', models.sling.frame)
    sling.position.set(slingAt.x, 0, slingAt.z)
    sling.freezeWorldMatrix()
    shadow?.addShadowCaster(sling)
    art = {
      all, plants, zombies: { thuong: zombie('zombie'), toc: zombie('zombie-toc') },
      drop: layer('drop of light', joined([pebble('#ffffff', 0, 0, 0, 0.42, 0.42, 0.42), ...Array.from({ length: 8 }, (_, i) => {
        const a = i / 8 * Math.PI * 2
        return bar('#ffffff', [[Math.sin(a) * 0.26, Math.cos(a) * 0.26, 0, 0.035], [Math.sin(a) * 0.37, Math.cos(a) * 0.37, 0, 0.02]], { sides: 6 })
      })]), 12, { glow: '#ffe27a' }),
      dot: layer('aim dot', joined([pebble('#ffffff', 0, 0, 0, 0.17, 0.17, 0.17, undefined, 8)]), 14, { glow: '#fff6d8' }),
      ring: layer('aim ring', joined([{ hex: '#ffffff', shape: ringData(0.62, 0.05, 28) }]), 1, { glow: '#fff6d8' }),
      spot: layer('free spot', joined([{ hex: '#ffffff', shape: ringData(0.66, 0.045, 28) }, bar('#ffffff', [[-0.2, 0, 0, 0.05], [0.2, 0, 0, 0.05]]), bar('#ffffff', [[0, 0, -0.2, 0.05], [0, 0, 0.2, 0.05]])]), 1, { glow: '#ffe27a' }),
      taken: layer('taken spot', joined([{ hex: '#ffffff', shape: ringData(0.66, 0.05, 28) }, bar('#ffffff', [[-0.22, 0, -0.22, 0.05], [0.22, 0, 0.22, 0.05]])]), 1, { glow: '#ff6b4a' }),
      edge: layer('lawn edge', joined(lawnEdge()), 1, { glow: '#ffe27a' }),
      // Loose earth comes with a plant; whoever does not grow will not bring any.
      soil: layer('soil', joined([pebble('#5b3d2c', 0, 0.03, 0, 1.25, 0.2, 1.15), pebble('#6e4b34', 0, 0.07, 0, 0.95, 0.16, 0.85)]), 12),
      flame: layer('flame', joined([bar('#ffffff', [[0, 0, 0, 0.12], [0.03, 0.22, 0, 0.17], [-0.03, 0.5, 0, 0.09], [0.05, 0.78, 0, 0.01]], { sides: 8, smooth: 3 })]), 48, { glow: '#ff8a3d' }),
      puff: layer('stink', joined([pebble('#ffffff', 0, 0, 0, 0.24, 0.2, 0.24, undefined, 9)]), 192, { glow: '#c9cf5a' }),
      knot: layer('sticky knot', joined([{ hex: '#ffffff', shape: ringData(0.42, 0.06, 22) }]), 64, { glow: '#ef5a4a' }),
      pouch: layer('pouch', joined(pouch()), 1, { casts: true }), band: layer('band', joined([bar('#3a2430', [[0, 0, 0, 0.042, 0.03], [0, 0, 1, 0.042, 0.03]], { sides: 7, smooth: 0 })]), 2),
      leaves: bits('leaves', [bar('#8fae4a', [[0, 0, -0.13, 0.01, 0.01], [0, 0.03, 0, 0.075, 0.015], [0, 0, 0.13, 0.01, 0.01]], { sides: 6 })], 90),
      juice: bits('juice', [pebble('#ffffff', 0, 0, 0, 0.14, 0.12, 0.14, undefined, 7)], 60, '#ff8f7a'),
      was: new Uint8Array(64), seenZ: new Float32Array(64), seenX: new Float32Array(64), flying: new Uint8Array(8),
      time: 0, reduced, aim, offer, holding: !!held, holdX: held?.x ?? 0, holdZ: held?.z ?? 0, pull: 0.12, side: 0,
    }
    draw(0)
  })

  function draw(dt: number) {
    if (art) writeBattle(art, battle, dt)
    scene.render()
  }
  views.set(scene, draw)

  const sharp = sharpSteps(typeof window === 'undefined' ? 1 : window.devicePixelRatio)
  const setSharp = (step: number) => engine.setHardwareScalingLevel(1 / sharp[step])
  setSharp(sharp.length - 1)
  const governor = makeGovernor((level) => {
    if (level === 1 && shadow) {
      const map = shadow.getShadowMap()
      if (map) map.renderList = []
      sun.shadowEnabled = false
    } else if (level === 2) engine.setHardwareScalingLevel(1.45)
  }, sharp.length - 1, setSharp)
  if (engine.name !== 'NullEngine') engine.runRenderLoop(() => {
    if (resting || !art || document.hidden) return
    const ms = engine.getDeltaTime()
    governor.frame(ms)
    draw(Math.min(0.1, ms / 1000))
  })

  // --- From the finger to the ground and back -------------------------------
  const point = new Vector3(), far = new Vector3(), across = Matrix.Identity()
  function viewed() {
    camera.getViewMatrix(true)
    camera.getProjectionMatrix(true)
    scene.updateTransformMatrix(true)
    return scene.getTransformMatrix()
  }
  function seen(x: number, y: number, z: number): Spot {
    Vector3.TransformCoordinatesFromFloatsToRef(x, y, z, viewed(), point)
    return { x: (point.x + 1) / 2, y: (1 - point.y) / 2 }
  }
  const dropPoint = (index: number) => {
    const drop = battle?.drops[index]
    return drop ? seen(drop.x, 0.62, drop.z) : { x: -1, y: -1 }
  }
  return {
    ready,
    show(b) {
      battle = b
      resting = !b
    },
    aim(a) { aim = a; if (art) art.aim = a },
    offer(id) { offer = id; if (art) art.offer = id },
    place(at) {
      held = at
      if (!art) return
      art.holding = !!at
      if (at) [art.holdX, art.holdZ] = [at.x, at.z]
    },
    spotAt(x, y) {
      viewed().invertToRef(across)
      Vector3.TransformCoordinatesFromFloatsToRef(x * 2 - 1, 1 - y * 2, 0.5, across, far)
      const way = far.subtract(camera.position)
      if (way.y >= -1e-4) return null
      const t = (0.1 - camera.position.y) / way.y, gx = camera.position.x + way.x * t, gz = camera.position.z + way.z * t
      // A finger is wider than the line round the lawn.
      const at = { x: Math.min(lawn.x1, Math.max(lawn.x0, gx)), z: Math.min(lawn.z1, Math.max(lawn.z0, gz)) }
      return Math.hypot(at.x - gx, at.z - gz) > 0.8 ? null : at
    },
    spotPoint: (x, z) => seen(x, 0.1, z),
    dropAt(x, y) {
      if (!battle) return -1
      const wide = canvas.clientWidth || 1, tall = canvas.clientHeight || 1
      let found = -1, best = 34
      battle.drops.forEach((drop, i) => {
        if (!drop.on) return
        const at = dropPoint(i), away = Math.hypot((at.x - x) * wide, (at.y - y) * tall)
        if (away > best) return
        best = away
        found = i
      })
      return found
    },
    dropPoint,
    slingPoint: () => seen(slingAt.x, slingAt.y, slingAt.z + 0.6),
    setReduced(on) { reduced = on; if (art) art.reduced = on },
    resize() {
      engine.resize()
      if (art && resting) draw(0)
    },
    dispose() {
      disposed = true
      views.delete(scene)
      scene.dispose()
      engine.dispose()
    },
  }
}
