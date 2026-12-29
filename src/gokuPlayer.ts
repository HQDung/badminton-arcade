// Gameplay instance of the approved Goku R1 model. The same rig and material
// are used in the lobby and on the court; the player's own body is hidden
// while Goku is active.
import { Constants } from '@babylonjs/core/Engines/constants'
import { FresnelParameters } from '@babylonjs/core/Materials/fresnelParameters'
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial'
import { Color3 } from '@babylonjs/core/Maths/math.color'
import { Quaternion } from '@babylonjs/core/Maths/math.vector'
import { CreateCylinder } from '@babylonjs/core/Meshes/Builders/cylinderBuilder'
import type { Mesh } from '@babylonjs/core/Meshes/mesh'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import type { Scene } from '@babylonjs/core/scene'
import type { makeGeometry } from './geometry'
import { createGoku, type GokuJoints, type GokuRig } from './gokuModel'
import { GOKU_KAME_BEAM_OFFSET_Z, GOKU_KAME_BEAM_SCALE_Z, GOKU_KAME_MAX_METERS, GOKU_KAME_START_OFFSET } from './gokuPose'
import { createKamehamehaBeam, type KamehamehaBeamEffect } from './kamehamehaBeam'
import { hideKamehamehaBeam } from './kamehamehaBeam.hot'


export type GokuGameForm = 'base' | 'gold'
export type GokuGameAura = {
  root: TransformNode
  material: StandardMaterial
  ground: StandardMaterial
}
export type GokuKamehamehaEffect = {
  root: TransformNode
  orb: Mesh
  orbCore: Mesh
  beam: KamehamehaBeamEffect
  orbMaterial: StandardMaterial
  coreMaterial: StandardMaterial
}

export type GokuPlayer = {
  root: TransformNode
  model: ReturnType<typeof createGoku>
  aura: GokuGameAura
  effect: GokuKamehamehaEffect
  joints: GokuJoints
  rig: GokuRig
  gold: boolean
  shownGold: boolean
  active: boolean
  reduced: boolean
  transformStartedAt: number
  kamehamehaStartedAt: number
  kamehamehaStopMeters: number
  kamehamehaHitObstacle: boolean
}

const animated = ['pelvis', 'torso', 'head', 'armL', 'forearmL', 'handL', 'armR', 'forearmR', 'handR',
  'thighL', 'shinL', 'bootL', 'thighR', 'shinR', 'bootR'] as const

function prepareRig(rig: GokuRig) {
  for (const name of animated) {
    rig.joints[name].rotationQuaternion = Quaternion.Identity()
  }
  rig.joints.pelvis.rotationQuaternion = null
}

function makeAura(scene: Scene, geometry: ReturnType<typeof makeGeometry>, parent: TransformNode): GokuGameAura {
  const root = new TransformNode('goku gameplay aura', scene)
  root.parent = parent
  const glow = (name: string) => {
    const material = geometry.paint(name, '#ffb62a', 0.9)
    material.emissiveColor = Color3.FromHexString('#ffb62a')
    material.disableLighting = true
    material.backFaceCulling = false
    material.alpha = 0
    return material
  }
  const material = glow('goku aura flame')
  const ground = glow('goku aura ground')
  const ring = geometry.ball('goku aura ring', 0, .018, 0, 1.16, .026, .82, ground, 22)
  ring.parent = root
  ring.isPickable = false
  const flames = [
    [0, -.24, 1.95, .36, 0, -.05],
    [-.35, .02, 1.68, .33, .16, .02],
    [.35, .02, 1.68, .33, -.16, .02],
    [-.43, .03, 1.38, .27, .20, .02],
    [.43, .03, 1.38, .27, -.20, .02],
    [0, -.10, 2.22, .30, 0, 0],
    [-.20, -.14, 1.72, .25, .10, 0],
    [.20, -.14, 1.72, .25, -.10, 0],
  ] as const
  for (const [x, z, height, diameter, rz, rx] of flames) {
    const flame = CreateCylinder('goku aura flame', { diameterTop: .015, diameterBottom: diameter, height, tessellation: 7 }, scene)
    flame.parent = root
    flame.position.set(x, height / 2 + .045, z)
    flame.rotation.set(rx, 0, rz)
    flame.material = material
    flame.isPickable = false
  }
  root.setEnabled(false)
  return { root, material, ground }
}

function makeOrbGlow(
  geometry: ReturnType<typeof makeGeometry>,
  name: string,
  hex: string,
  alphaMode: number,
  bias: number,
  power: number,
) {
  const material = geometry.paint(name, hex, 1)
  material.diffuseColor = Color3.Black()
  material.emissiveColor = Color3.FromHexString(hex)
  material.specularColor = Color3.Black()
  material.disableLighting = true
  material.disableDepthWrite = true
  material.backFaceCulling = false
  material.alphaMode = alphaMode
  material.alpha = 0
  material.opacityFresnelParameters = new FresnelParameters({
    isEnabled: true,
    leftColor: Color3.Black(),
    rightColor: Color3.Black(),
    bias,
    power,
  })
  return material
}

function disposeEffect(effect: GokuKamehamehaEffect) {
  if (!effect.orb.isDisposed()) effect.orb.dispose()
  if (!effect.orbCore.isDisposed()) effect.orbCore.dispose()
  if (!effect.beam.root.isDisposed()) effect.beam.root.dispose()
  effect.orbMaterial.dispose()
  effect.coreMaterial.dispose()
}

function makeKamehameha(scene: Scene, geometry: ReturnType<typeof makeGeometry>, parent: TransformNode): GokuKamehamehaEffect {
  const root = new TransformNode('goku kamehameha', scene)
  root.parent = parent
  const orbMaterial = makeOrbGlow(geometry, 'kamehameha orb', '#1b8cff', Constants.ALPHA_COMBINE, 0.04, 2.2)
  const coreMaterial = makeOrbGlow(geometry, 'kamehameha orb core', '#f2fdff', Constants.ALPHA_ADD, 0.14, 1.5)
  const orb = geometry.ball('kamehameha orb', 0, 0, 0, .24, .24, .24, orbMaterial, 22)
  const orbCore = geometry.ball('kamehameha orb core', 0, 0, 0, .14, .14, .14, coreMaterial, 18)
  orb.parent = root
  orbCore.parent = root
  orb.isPickable = false
  orbCore.isPickable = false
  orb.alphaIndex = 12
  orbCore.alphaIndex = 36
  orb.setEnabled(false)
  orbCore.setEnabled(false)

  const beam = createKamehamehaBeam(scene, geometry, root)
  beam.root.scaling.set(0.88, 0.88, GOKU_KAME_BEAM_SCALE_Z)
  beam.root.position.set(0, 0, GOKU_KAME_BEAM_OFFSET_Z)
  hideKamehamehaBeam(beam)

  root.setEnabled(false)
  const effect: GokuKamehamehaEffect = { root, orb, orbCore, beam, orbMaterial, coreMaterial }
  root.onDisposeObservable.addOnce(() => disposeEffect(effect))
  return effect
}

export function createGokuPlayer(scene: Scene, geometry: ReturnType<typeof makeGeometry>, parent: TransformNode | null, baseZ: number): GokuPlayer {
  const root = new TransformNode('goku gameplay player', scene)
  if (parent) root.parent = parent
  root.position.set(0, 0, baseZ)
  root.rotation.y = Math.PI
  root.setEnabled(false)
  const model = createGoku(scene, undefined, root)
  const aura = makeAura(scene, geometry, root)
  const effect = makeKamehameha(scene, geometry, root)
  const rig = model.rig()
  prepareRig(rig)
  model.select('base')
  return {
    root, model, aura, effect, joints: rig.joints, rig,
    gold: false, shownGold: false, active: false, reduced: false, transformStartedAt: -1, kamehamehaStartedAt: -1,
    kamehamehaStopMeters: GOKU_KAME_MAX_METERS, kamehamehaHitObstacle: false,
  }
}

export function syncGokuPlayer(goku: GokuPlayer) {
  const rig = goku.model.rig()
  if (rig === goku.rig) return
  goku.rig = rig
  goku.joints = rig.joints
  prepareRig(rig)
  goku.shownGold = goku.gold
  goku.model.select(goku.gold ? 'gold' : 'base')
}

export function cancelGokuPlayerKamehameha(goku: GokuPlayer) {
  goku.kamehamehaStartedAt = -1
  goku.kamehamehaStopMeters = GOKU_KAME_MAX_METERS
  goku.kamehamehaHitObstacle = false
  goku.effect.beam.root.position.z = GOKU_KAME_BEAM_OFFSET_Z
  if (goku.effect.root.isEnabled()) goku.effect.root.setEnabled(false)
  if (goku.effect.orb.isEnabled()) goku.effect.orb.setEnabled(false)
  if (goku.effect.orbCore.isEnabled()) goku.effect.orbCore.setEnabled(false)
  goku.effect.orbMaterial.opacityFresnelParameters?.rightColor.set(0, 0, 0)
  goku.effect.coreMaterial.opacityFresnelParameters?.rightColor.set(0, 0, 0)
  hideKamehamehaBeam(goku.effect.beam)
}

export function setGokuPlayerActive(goku: GokuPlayer, active: boolean) {
  goku.active = active
  goku.root.setEnabled(active)
  if (!active) {
    goku.aura.root.setEnabled(false)
    cancelGokuPlayerKamehameha(goku)
  }
}

export function setGokuPlayerForm(goku: GokuPlayer, form: GokuGameForm) {
  cancelGokuPlayerKamehameha(goku)
  goku.gold = form === 'gold'
  goku.shownGold = goku.gold
  goku.model.select(form)
  goku.transformStartedAt = -1
  goku.aura.root.setEnabled(false)
}

export function startGokuPlayerTransform(goku: GokuPlayer, now: number) {
  if (!goku.active || goku.transformStartedAt >= 0 || goku.kamehamehaStartedAt >= 0) return false
  goku.gold = false
  goku.shownGold = false
  goku.model.select('base')
  goku.transformStartedAt = now
  return true
}

export function startGokuPlayerKamehameha(
  goku: GokuPlayer,
  now: number,
  stopMeters = GOKU_KAME_MAX_METERS,
  hitObstacle = false,
) {
  if (!goku.active || goku.transformStartedAt >= 0 || goku.kamehamehaStartedAt >= 0) return false
  const clamped = Math.max(-GOKU_KAME_START_OFFSET, Math.min(GOKU_KAME_MAX_METERS, stopMeters))
  goku.kamehamehaStartedAt = now
  goku.kamehamehaStopMeters = clamped
  goku.kamehamehaHitObstacle = hitObstacle && clamped < GOKU_KAME_MAX_METERS - 0.001
  goku.effect.beam.root.position.z = GOKU_KAME_BEAM_OFFSET_Z
  return true
}

export function gokuPlayerCasting(goku: GokuPlayer) {
  return goku.kamehamehaStartedAt >= 0
}

export function gokuPlayerAnimating(goku: GokuPlayer) {
  return goku.active && (goku.transformStartedAt >= 0 || goku.kamehamehaStartedAt >= 0)
}

export function setGokuPlayerReduced(goku: GokuPlayer, reduced: boolean) {
  goku.reduced = reduced
}
