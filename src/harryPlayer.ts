// Gameplay and Studio instance of the Harry Potter preset. The same rig and
// action controller are used in Character Studio, the city and on the court;
// the player's own body is hidden while Harry is active.
import { Quaternion, Vector3 } from '@babylonjs/core/Maths/math.vector'
import { CreateCylinder } from '@babylonjs/core/Meshes/Builders/cylinderBuilder'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import type { Scene } from '@babylonjs/core/scene'
import type { makeGeometry } from './geometry'
import {
  cancelHarryActions as cancelController, createHarryActionState, harryActionBusy, harryActionDuration,
  startHarryAction, type HarryAction, type HarryActionState,
} from './harryActions'
import {
  createHarryModel, harryJointNames, harryLimb, harryPistolRest, harryPistolScale, type HarryFinish, type HarryJoints, type HarryModel, type HarryRig,
} from './harryModel'

export type { HarryFinish } from './harryModel'

export type HarryPlayer = {
  root: TransformNode
  model: HarryModel
  joints: HarryJoints
  rig: HarryRig
  actions: HarryActionState
  finish: HarryFinish
  active: boolean
  court: boolean
  suppressed: boolean
  reduced: boolean
  flashVisible: boolean
  flash: ReturnType<typeof makeFlash>
  supportLocal: Vector3
  muzzleLocal: Vector3
}

function makeFlash(scene: Scene, geometry: ReturnType<typeof makeGeometry>, parent: TransformNode) {
  const material = geometry.paint('harry muzzle flash', '#ffe7a0', 1)
  material.disableLighting = true
  material.backFaceCulling = false
  const mesh = CreateCylinder('harry muzzle flash', { diameterTop: 0.008, diameterBottom: 0.11, height: 0.16, tessellation: 8 }, scene)
  mesh.parent = parent
  mesh.position.set(0, 0, -0.075)
  mesh.rotation.x = -Math.PI / 2
  mesh.material = material
  mesh.isPickable = false
  mesh.setEnabled(false)
  return { mesh, material }
}

function prepareRig(rig: HarryRig) {
  for (const name of harryJointNames) rig.joints[name].rotationQuaternion = Quaternion.Identity()
  rig.joints.pelvis.rotationQuaternion = null
}

export function createHarryPlayer(
  scene: Scene,
  geometry: ReturnType<typeof makeGeometry>,
  parent: TransformNode | null,
): HarryPlayer {
  const root = new TransformNode('harry gameplay player', scene)
  if (parent) root.parent = parent
  root.position.set(0, 0, 0)
  root.setEnabled(false)
  const model = createHarryModel(scene, geometry, undefined, root)
  const rig = model.rig()
  prepareRig(rig)
  const flash = makeFlash(scene, geometry, model.anchors.muzzle)
  return {
    root,
    model,
    joints: rig.joints,
    rig,
    actions: createHarryActionState(),
    finish: 'bright',
    active: false,
    court: false,
    suppressed: false,
    reduced: false,
    flashVisible: false,
    flash,
    supportLocal: new Vector3(
      model.anchors.grip.position.x + model.anchors.support.position.x * harryPistolScale,
      model.anchors.grip.position.y + model.anchors.support.position.y * harryPistolScale,
      model.anchors.grip.position.z + model.anchors.support.position.z * harryPistolScale,
    ),
    muzzleLocal: new Vector3(...harryPistolRest.muzzle),
  }
}

export function syncHarryPlayer(harry: HarryPlayer) {
  const rig = harry.model.rig()
  if (rig === harry.rig) return
  harry.rig = rig
  harry.joints = rig.joints
  prepareRig(rig)
}

export function setHarryPlayerActive(harry: HarryPlayer, active: boolean) {
  harry.active = active
  harry.root.setEnabled(active)
  if (!active) {
    cancelController(harry.actions)
    harry.flashVisible = false
    harry.flash.mesh.setEnabled(false)
    harry.model.pistolRoot.setEnabled(false)
  }
}

export function setHarryPlayerFinish(harry: HarryPlayer, finish: HarryFinish) {
  harry.finish = finish
  harry.model.select(finish)
}

export function setHarryPlayerReduced(harry: HarryPlayer, reduced: boolean) {
  harry.reduced = reduced
}

export function setHarryPlayerSuppressed(harry: HarryPlayer, suppressed: boolean) {
  if (harry.suppressed === suppressed) return
  harry.suppressed = suppressed
  if (suppressed) {
    cancelController(harry.actions)
    harry.flashVisible = false
    harry.flash.mesh.setEnabled(false)
    harry.model.pistolRoot.setEnabled(false)
  }
}

export function cancelHarryPlayerActions(harry: HarryPlayer) {
  cancelController(harry.actions)
  harry.flashVisible = false
  harry.flash.mesh.setEnabled(false)
}

export function startHarryPlayerAction(harry: HarryPlayer, action: HarryAction, now: number) {
  if (!harry.active || harry.court || harry.suppressed) return false
  return startHarryAction(harry.actions, action, now)
}

export function harryPlayerAiming(harry: HarryPlayer) {
  return harry.actions.aiming
}

export function harryPlayerBusy(harry: HarryPlayer) {
  return harryActionBusy(harry.actions)
}

export function harryPlayerFlash(harry: HarryPlayer) {
  return harry.flashVisible
}

export function harryPlayerActionRemaining(harry: HarryPlayer, now: number) {
  const action = harry.actions.action
  if (action === 'none') return 0
  return Math.max(0, harryActionDuration(action, harry.actions.startedAiming) * 1000 - (now - harry.actions.startedAt))
}

export const harryPlayerConstants = { limb: harryLimb, pistol: harryPistolRest }
