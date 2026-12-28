// Gameplay instance of the approved Goku R1 model. The same rig and material
// are used in the lobby and on the court; the player's own body is hidden
// while Goku is active.
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial'
import { Color3 } from '@babylonjs/core/Maths/math.color'
import { Quaternion } from '@babylonjs/core/Maths/math.vector'
import { CreateCylinder } from '@babylonjs/core/Meshes/Builders/cylinderBuilder'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import type { Scene } from '@babylonjs/core/scene'
import type { makeGeometry } from './geometry'
import { createGoku, type GokuJoints, type GokuRig } from './gokuModel'

export type GokuGameForm = 'base' | 'gold'
export type GokuGameAura = {
  root: TransformNode
  material: StandardMaterial
  ground: StandardMaterial
}

export type GokuPlayer = {
  root: TransformNode
  model: ReturnType<typeof createGoku>
  aura: GokuGameAura
  joints: GokuJoints
  rig: GokuRig
  gold: boolean
  shownGold: boolean
  active: boolean
  reduced: boolean
  transformStartedAt: number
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

export function createGokuPlayer(scene: Scene, geometry: ReturnType<typeof makeGeometry>, parent: TransformNode | null, baseZ: number): GokuPlayer {
  const root = new TransformNode('goku gameplay player', scene)
  if (parent) root.parent = parent
  root.position.set(0, 0, baseZ)
  root.rotation.y = Math.PI
  root.setEnabled(false)
  const model = createGoku(scene, undefined, root)
  const aura = makeAura(scene, geometry, root)
  const rig = model.rig()
  prepareRig(rig)
  model.select('base')
  return {
    root, model, aura, joints: rig.joints, rig,
    gold: false, shownGold: false, active: false, reduced: false, transformStartedAt: -1,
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

export function setGokuPlayerActive(goku: GokuPlayer, active: boolean) {
  goku.active = active
  goku.root.setEnabled(active)
  if (!active) goku.aura.root.setEnabled(false)
}

export function setGokuPlayerForm(goku: GokuPlayer, form: GokuGameForm) {
  goku.gold = form === 'gold'
  goku.shownGold = goku.gold
  goku.model.select(form)
  goku.transformStartedAt = -1
  goku.aura.root.setEnabled(false)
}

export function startGokuPlayerTransform(goku: GokuPlayer, now: number) {
  goku.gold = false
  goku.shownGold = false
  goku.model.select('base')
  goku.transformStartedAt = now
}

export function setGokuPlayerReduced(goku: GokuPlayer, reduced: boolean) {
  goku.reduced = reduced
}
