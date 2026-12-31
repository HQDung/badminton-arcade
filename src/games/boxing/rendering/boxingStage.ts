// Dedicated 3D Babylon.js stage for "Đấm vào mồm" (Jawbreaker Ring).
// Uses flatWorld() + geometry.paint(), joined-block fighters (peopleShapes.ts)
// with properly proportioned smooth boxing gloves, and zero-alloc hot-path updates.
import { ArcRotateCamera } from '@babylonjs/core/Cameras/arcRotateCamera'
import { Engine } from '@babylonjs/core/Engines/engine'
import { HemisphericLight } from '@babylonjs/core/Lights/hemisphericLight'
import { Color3, Color4 } from '@babylonjs/core/Maths/math.color'
import { Vector3 } from '@babylonjs/core/Maths/math.vector'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import { Scene } from '@babylonjs/core/scene'
import { ring } from '../../../boxingLayout'
import { flatWorld } from '../../../flatTone'
import { makeGeometry } from '../../../geometry'
import { headPieces, legPieces, torsoPieces, shade } from '../../../peopleShapes'
import { drumData, eggData, ringData, rodData } from '../../../roundShapes'
import { RING_HALF, type BoxingMatch } from '../gameplay/boxingRules'
import { buildBoxingRing } from './boxingRingMeshes'
import { stepBoxingVisuals, type BoxingCameraState, type FighterRig } from './boxingStage.hot'

export type BoxingStageController = {
  syncRoster: (match: BoxingMatch, localIndex: number) => void
  stepVisuals: (match: BoxingMatch, localIndex: number, dt: number) => void
  resize: () => void
  dispose: () => void
}

const skinPalette = ['#e8b98f', '#d9a47a', '#f0c8a4', '#c98e64']
const hairPalette = ['#262126', '#4a3122', '#1c2436', '#693d24']

/** Creates a joined-block fighter ("khối liền") wearing oversized smooth boxing gloves. */
function buildFighterRig(scene: Scene, index: number, shirtHex: string, geo: ReturnType<typeof makeGeometry>): FighterRig {
  const root = new TransformNode(`boxer-root-${index}`, scene)
  const body = new TransformNode(`boxer-body-${index}`, scene)
  body.parent = root

  const skin = skinPalette[index % skinPalette.length]
  const hair = hairPalette[index % hairPalette.length]
  const pants = shade(shirtHex, 0.55)
  const figureMat = geo.paint(`boxer-fig-${index}`, '#ffffff')
  const gloveMat = geo.paint(`boxer-glove-${index}`, shirtHex)
  const cuffMat = geo.paint(`boxer-cuff-${index}`, '#fff4dc')
  const armMat = geo.paint(`boxer-arm-${index}`, skin)

  // Torso, legs, and head built with the game's unified peopleShapes ("khối liền")
  const look = { shirt: shirtHex, pants, skin, hair, shoes: '#262b36' }
  const torso = geo.figure(`boxer-torso-${index}`, [...torsoPieces(look), ...legPieces(look)], figureMat)
  torso.parent = body
  const head = geo.figure(`boxer-head-${index}`, headPieces(look), figureMat)
  head.position.set(0, 1.48, 0)
  head.parent = body

  // Articulated shoulders + properly sized arms & chunky boxing gloves
  // (rodData / drumData / eggData take width, height, depth!)
  const makeArm = (side: -1 | 1, tag: string) => {
    const pivot = new TransformNode(`boxer-arm-${tag}-${index}`, scene)
    pivot.position.set(side * 0.3, 1.15, 0.04)
    pivot.parent = body
    const upper = geo.shaped(`boxer-limb-${tag}-${index}`, 0, -0.2, 0, rodData(0.12, 0.38, 0.12), armMat)
    upper.parent = pivot
    const cuff = geo.shaped(`boxer-cuff-m-${tag}-${index}`, 0, -0.4, 0, drumData(0.16, 0.1, 0.16, 12), cuffMat)
    cuff.parent = pivot
    const glove = geo.shaped(`boxer-glove-m-${tag}-${index}`, 0, -0.54, 0.03, eggData(0.28, 0.28, 0.32), gloveMat)
    glove.parent = pivot
    return pivot
  }
  const leftArm = makeArm(-1, 'l')
  const rightArm = makeArm(1, 'r')

  // Local player ground indicator + heavy-charge telegraph ring
  const markMat = geo.paint(`boxer-mark-${index}`, '#ffd45c', 0.85)
  const ringMark = geo.shaped(`boxer-ring-mark-${index}`, 0, 0.04, 0, ringData(0.62, 0.055, 24), markMat)
  ringMark.parent = root
  ringMark.isVisible = false

  const chargeMat = geo.paint(`boxer-charge-${index}`, '#ff5c47', 0.9)
  const chargeRing = geo.shaped(`boxer-charge-ring-${index}`, 0, 0.05, 0, ringData(0.85, 0.07, 24), chargeMat)
  chargeRing.parent = root
  chargeRing.isVisible = false

  return { root, body, leftArm, rightArm, ringMark, chargeRing }
}

export function mountBoxingStage(canvas: HTMLCanvasElement): BoxingStageController {
  const engine = new Engine(canvas, true, { preserveDrawingBuffer: false, stencil: false }, false)
  const coarse = typeof window.matchMedia === 'function' && window.matchMedia('(pointer: coarse)').matches
  const dpr = Math.min(coarse ? 1.5 : 2, window.devicePixelRatio || 1)
  engine.setHardwareScalingLevel(1 / dpr)

  const scene = new Scene(engine)
  scene.useRightHandedSystem = true
  scene.skipPointerMovePicking = true
  scene.clearColor = new Color4(0.14, 0.16, 0.26, 1)
  flatWorld()

  const light = new HemisphericLight('boxing-hemi', new Vector3(-0.4, 1, 0.5), scene)
  light.intensity = 1.05
  light.groundColor = new Color3(0.38, 0.34, 0.5)

  // Warm ¾ arena camera framing the full 17m x 17m ring and outer drop-off mats
  const camera = new ArcRotateCamera('boxing-cam', -Math.PI / 2, 0.98, 23.8, new Vector3(0, ring.deckY + 0.8, 0), scene)
  camera.minZ = 0.2
  camera.maxZ = 180
  camera.fov = 0.68

  const geo = makeGeometry(scene)
  // Wide stadium floor + soft drop-zone ring mats + outer arena wall ring (all frozen static meshes)
  for (const staticMesh of [
    geo.shaped('boxing-floor', 0, -0.06, 0, drumData(58, 0.12, 58, 36), geo.paint('boxing-floor-mat', '#21273b')),
    geo.shaped('boxing-mat-ring', 0, 0.01, 0, ringData(13.2, 0.1, 36), geo.paint('boxing-mat-accent', '#313a54')),
    geo.shaped('boxing-bleacher-low', 0, 0.55, 0, ringData(20.5, 0.95, 32), geo.paint('boxing-bleacher-1', '#2a3149')),
    geo.shaped('boxing-bleacher-high', 0, 1.9, 0, ringData(23.2, 1.1, 32), geo.paint('boxing-bleacher-2', '#22283d')),
  ]) {
    staticMesh.isPickable = false
    staticMesh.freezeWorldMatrix()
  }

  buildBoxingRing(scene, 0, 0, 'arena-boxing', RING_HALF)

  let rigs: FighterRig[] = []
  let rosterSig = ''
  const camState: BoxingCameraState = { targetX: 0, targetY: ring.deckY + 0.8, targetZ: 0, shakeSec: 0, shakeMag: 0, time: 0 }

  const disposeRigs = () => {
    for (const r of rigs) r.root.dispose()
    rigs = []
  }

  const syncRoster = (match: BoxingMatch, localIndex: number) => {
    const sig = match.fighters.map((f) => `${f.id}:${f.color}`).join('|')
    if (sig === rosterSig) return
    rosterSig = sig
    disposeRigs()
    rigs = match.fighters.map((f, i) => buildFighterRig(scene, i, f.color, geo))
    stepBoxingVisuals(match, rigs, localIndex, camera, camState, 0)
  }

  const stepVisuals = (match: BoxingMatch, localIndex: number, dt: number) => {
    if (rigs.length !== match.fighters.length) syncRoster(match, localIndex)
    stepBoxingVisuals(match, rigs, localIndex, camera, camState, dt)
    scene.render()
  }

  const resize = () => engine.resize()

  return {
    syncRoster,
    stepVisuals,
    resize,
    dispose() {
      disposeRigs()
      scene.dispose()
      engine.dispose()
    },
  }
}
