import { Quaternion } from '@babylonjs/core/Maths/math.vector'
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import type { Mesh } from '@babylonjs/core/Meshes/mesh'

export type DockMotion = {
  swimmers?: Mesh[]
  pupils?: TransformNode
  crest?: TransformNode
  otterHead?: TransformNode
  rodArm?: TransformNode
  catHead?: TransformNode
  paperHands?: TransformNode
  flipArm?: TransformNode
  fish?: TransformNode
  plateArm?: TransformNode
  bearHead?: TransformNode
  cookHead?: TransformNode
  cable?: TransformNode
  frontAxle?: TransformNode
  rearAxle?: TransformNode
  fishY: number
  pupilZ: number
  paperY: number
  paperZ: number
  flag: Mesh
  float: Mesh
  lineFish: Mesh
  gateNear: boolean
  lastGateX: number
  lastGateZ: number
  blinkUntil: number
  line: Mesh
  ripple: Mesh
  sparks: Mesh[]
  smoke: Mesh[]
  jump: Mesh
  flame: Mesh
  duck: TransformNode
  slipper: Mesh
  droppedSlipper: Mesh
}

const restRotations = new WeakMap<TransformNode, Quaternion>()
const jointOffset = new Quaternion()

export function bindFestivalJoint(node: TransformNode) {
  if (node.rotationQuaternion && !restRotations.has(node)) {
    restRotations.set(node, node.rotationQuaternion.clone())
  }
}

function rotateJoint(node: TransformNode, x: number, y: number, z: number) {
  const rest = restRotations.get(node)
  if (rest && node.rotationQuaternion) {
    Quaternion.RotationYawPitchRollToRef(y, x, z, jointOffset)
    rest.multiplyToRef(jointOffset, node.rotationQuaternion)
  } else {
    node.rotation.set(x, y, z)
  }
}

const gateX = -18
const gateZ = 30.2
const gateHalfDepth = 0.38
const gateHalfWidth = 1.3

function crossesGate(fromX: number, fromZ: number, toX: number, toZ: number) {
  const dx = toX - fromX
  if (!Number.isFinite(fromX)) return false
  if (dx === 0) {
    return Math.abs(fromX - gateX) < gateHalfDepth
      && Math.min(fromZ, toZ) < gateZ + gateHalfWidth && Math.max(fromZ, toZ) > gateZ - gateHalfWidth
  }
  const a = (gateX - gateHalfDepth - fromX) / dx
  const b = (gateX + gateHalfDepth - fromX) / dx
  const start = Math.max(0, Math.min(a, b))
  const end = Math.min(1, Math.max(a, b))
  if (start >= end) return false
  const startZ = fromZ + (toZ - fromZ) * start
  const endZ = fromZ + (toZ - fromZ) * end
  return Math.min(startZ, endZ) < gateZ + gateHalfWidth && Math.max(startZ, endZ) > gateZ - gateHalfWidth
}

export function animateFestivalDock(dock: DockMotion, now: number, reduced: boolean, visible: boolean,
  playerX: number, playerZ: number, reaction: number, reactionAge: number, crane: boolean) {
  const t = reduced ? 0 : now / 1000
  if (dock.swimmers) {
    const rows = Math.ceil(dock.swimmers.length / 2)
    for (let i = 0; i < dock.swimmers.length; i++) {
      const fish = dock.swimmers[i]
      const phase = t * (0.75 + (i % 3) * 0.09) + i * 2.4
      const side = i % 2 ? -1 : 1
      const x = dock.swimmers.length === 1 ? 0.56 * Math.sin(phase) : side * 0.39 + 0.24 * Math.sin(phase)
      const y = 0.32 + (Math.floor(i / 2) + 0.5) * 0.52 / rows
      fish.position.set(x, y + 0.018 * Math.sin(phase * 2), 0.12 * Math.cos(phase))
      fish.rotation.y = Math.atan2(0.12 * Math.sin(phase), 0.29 * Math.cos(phase))
    }
  }
  const bob = t % 4.7
  const cook = (t + 2.3) % 6.1
  const bite = visible && !reduced ? Math.max(0, Math.min(1, (bob - 3.05) / 0.24, (4.3 - bob) / 0.5)) : 0
  const flip = visible && !reduced ? Math.max(0, 1 - Math.abs(cook - 4.9) * 2.3) : 0
  const cheer = reaction === 1 ? 0.8 : 0
  const splash = reaction === 2
  const leap = visible && !reduced ? Math.max(0, 1 - Math.abs(t % 7.2 - 5.3) * 3) : 0
  const gateNear = visible && Math.abs(playerX - gateX) < gateHalfDepth && Math.abs(playerZ - gateZ) < gateHalfWidth
  if (visible && !reduced && !dock.gateNear
    && (gateNear || crossesGate(dock.lastGateX, dock.lastGateZ, playerX, playerZ))) dock.blinkUntil = now + 140
  if (reduced || !visible) dock.blinkUntil = 0
  dock.gateNear = gateNear
  dock.lastGateX = visible ? playerX : NaN
  dock.lastGateZ = playerZ
  if (dock.pupils) {
    dock.pupils.position.z = dock.pupilZ + Math.max(-0.055, Math.min(0.055, (playerZ - 30.2) * 0.027))
    dock.pupils.scaling.y = !reduced && now < dock.blinkUntil ? 0.18 : 1
  }
  if (dock.crest) rotateJoint(dock.crest, Math.sin(t * 2) * 0.20, 0, 0)
  if (dock.otterHead) rotateJoint(dock.otterHead, 0, splash && !bite ? -0.3 : 0, 0)
  const rodAngle = -Math.max(bite, cheer) * 0.61
  if (dock.rodArm) rotateJoint(dock.rodArm, 0, 0, rodAngle)
  if (dock.catHead) rotateJoint(dock.catHead, 0, Math.max(bite, cheer) * 0.38, 0)
  if (dock.paperHands) {
    const lower = Math.max(bite, cheer)
    dock.paperHands.position.y = dock.paperY - lower * 0.065
    dock.paperHands.position.z = dock.paperZ + lower * 0.02
  }
  if (dock.flipArm) rotateJoint(dock.flipArm, flip * 0.26, 0, 0)
  if (dock.fish) {
    const flight = visible && !reduced ? Math.max(0, Math.min(1, (cook - 4.66) / 0.48)) : 0
    dock.fish.position.y = dock.fishY + Math.sin(flight * Math.PI) * 0.35
    rotateJoint(dock.fish, Math.max(0, Math.min(1, (flight - 0.19) / 0.62)) * Math.PI * 2, 0, 0)
  }
  if (dock.plateArm) rotateJoint(dock.plateArm, Math.max(flip, cheer) * 0.26, 0, 0)
  if (dock.bearHead) rotateJoint(dock.bearHead, 0, Math.max(flip, cheer) * 0.23, 0)
  if (dock.cookHead) rotateJoint(dock.cookHead, splash && !flip ? 0.18 : 0, 0, 0)
  if (crane && dock.cable) rotateJoint(dock.cable, Math.sin(t * 2.6) * 0.13, 0, 0)
  if (crane && dock.frontAxle) rotateJoint(dock.frontAxle, 0, 0, flip * 0.43)
  if (crane && dock.rearAxle) rotateJoint(dock.rearAxle, 0, 0, flip * 0.43)
  dock.flag.rotation.y = Math.sin(t * 2.2) * 0.22
  dock.float.position.y = 0.035 + bite * 1.20 + Math.sin(t * 3) * 0.025
  dock.lineFish.setEnabled(bite > 0.15)
  dock.lineFish.position.set(dock.float.position.x, dock.float.position.y - 0.16, dock.float.position.z)
  dock.lineFish.rotation.z = Math.sin(t * 16) * 0.17
  const tipX = -30.42 - 0.48 * Math.cos(rodAngle) - 0.16 * Math.sin(rodAngle)
  const tipY = 0.9 - 0.48 * Math.sin(rodAngle) + 0.16 * Math.cos(rodAngle)
  const lineX = tipX - dock.float.position.x
  const lineY = tipY - dock.float.position.y
  const tipZ = 26.68
  const lineZ = tipZ - dock.float.position.z
  dock.line.position.set((tipX + dock.float.position.x) * 0.5, (tipY + dock.float.position.y) * 0.5, (tipZ + dock.float.position.z) * 0.5)
  dock.line.scaling.y = Math.hypot(lineX, lineY, lineZ)
  dock.line.rotation.set(Math.atan2(Math.hypot(lineX, lineZ), lineY), Math.atan2(lineX, lineZ), 0)
  dock.ripple.scaling.setAll(0.8 + (reduced ? 0 : t % 1.3) * 0.32)
  dock.jump.setEnabled(leap > 0)
  dock.jump.position.y = leap * 0.44
  dock.jump.position.x = -33 + (t % 7.2 - 5) * 1.5
  dock.flame.scaling.y = 1 + Math.sin(t * 9) * 0.2
  for (let i = 0; i < dock.smoke.length; i++) {
    const age = (t * 0.64 + i / dock.smoke.length) % 1
    dock.smoke[i].position.set(-27 - age * 0.49, 1.4 + age * 0.84, 33 + age * 0.28)
    dock.smoke[i].scaling.setAll(1 - age * 0.45)
  }
  for (let i = 0; i < dock.sparks.length; i++) {
    const spark = dock.sparks[i]
    spark.setEnabled(visible && (reaction !== 0 || leap > 0))
    spark.position.y = reaction ? 1.6 + Math.sin(t * 6 + i) * 0.16 : leap * 0.27
  }
  const lap = reduced ? 0 : 0.5 + 0.5 * Math.sin(t * 1.7)
  dock.duck.position.set(splash ? -28.2 - lap * 0.64 : -18.9 - lap * 2.7, splash ? 0.06 : 0, splash ? 29.25 : 29.18)
  dock.duck.rotation.y = Math.cos(t * 1.7) > 0 ? Math.PI / 2 : -Math.PI / 2
  const dropped = splash && (reactionAge > 1250 || reduced)
  dock.slipper.setEnabled(!dropped && (splash || (visible && lap > 0.52)))
  dock.droppedSlipper.setEnabled(dropped)
}
