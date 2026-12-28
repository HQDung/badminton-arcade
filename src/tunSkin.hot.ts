import type { AbstractMesh } from '@babylonjs/core/Meshes/abstractMesh'
import { Matrix, Quaternion, Vector3 } from '@babylonjs/core/Maths/math.vector'
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import type { TunArm } from './tunPose.hot'

/** One supple surface. `bones` runs pelvis, torso, left and right arm pairs, then thigh, shin and foot of each leg. */
export type TunSkin = {
  root: TransformNode
  mesh: AbstractMesh
  bones: TransformNode[]
  joints: TransformNode[]
  /** Every node the joints hang from, parents first. */
  chain: TransformNode[]
  shoes: TransformNode[]
  /** How long each half of a leg is: longer on the tall body. */
  leg: number
}

/** The length the leg bones were drawn with. */
export const drawnLeg = 0.163

const longestLeg = 1.22
const down = new Vector3(0, -1, 0)
const inverse = Matrix.Identity()
const local = Matrix.Identity()
const scale = Vector3.One()
const spin = Quaternion.Identity()
const still = Quaternion.Identity()
const hip = Vector3.Zero()
const ankle = Vector3.Zero()
const knee = Vector3.Zero()
const way = Vector3.Zero()
const ahead = Vector3.Zero()
const bow = Quaternion.Identity()
const tilt = Quaternion.Identity()

function place(joint: TransformNode, position: Vector3, rotation: Quaternion) {
  joint.getWorldMatrix().multiplyToRef(inverse, local)
  local.decompose(scale, rotation, position)
}

function point(bone: TransformNode, from: Vector3, to: Vector3) {
  bone.position.copyFrom(from)
  to.subtractToRef(from, way).normalize()
  Quaternion.FromUnitVectorsToRef(down, way, bone.rotationQuaternion!)
}

export function poseTunSkin(skin: TunSkin) {
  if (!skin.root.isEnabled()) return
  for (let i = 0; i < skin.chain.length; i++) skin.chain[i].computeWorldMatrix(true)
  skin.root.computeWorldMatrix(true).invertToRef(inverse)
  const bones = skin.bones
  const thighLength = skin.leg
  for (let i = 0; i < 6; i++) place(skin.joints[i], bones[i].position, bones[i].rotationQuaternion!)
  // The hips turn a little with the chest, so the waist never creases.
  Quaternion.SlerpToRef(still, bones[1].rotationQuaternion!, 0.35, bones[0].rotationQuaternion!)
  for (let i = 0; i < 2; i++) {
    const first = 6 + i * 3
    place(skin.joints[6 + i], hip, spin)
    place(skin.shoes[i], ankle, bones[first + 2].rotationQuaternion!)
    ankle.y += 0.08
    ankle.subtractToRef(hip, way)
    const length = Math.min(way.length(), thighLength * 2 * longestLeg)
    way.normalize()
    hip.addToRef(way.scaleInPlace(length), ankle)
    way.normalize()
    ahead.set(0, 0, -1).applyRotationQuaternionInPlace(bones[first + 2].rotationQuaternion!)
    const lean = Vector3.Dot(ahead, way)
    ahead.x -= way.x * lean
    ahead.y -= way.y * lean
    ahead.z -= way.z * lean
    ahead.normalize()
    // A long lunge stretches the leg a little before it lifts the shoe.
    const stretch = Math.max(1, length / (thighLength * 2))
    bones[first].scaling.y = bones[first + 1].scaling.y = stretch * thighLength / drawnLeg
    const bend = Math.sqrt(Math.max(0, thighLength * thighLength - length * length / 4))
    hip.addToRef(ankle, knee).scaleInPlace(0.5)
    knee.x += ahead.x * bend
    knee.y += ahead.y * bend
    knee.z += ahead.z * bend
    point(bones[first], hip, knee)
    point(bones[first + 1], knee, ankle)
    bones[first + 2].position.copyFrom(ankle)
  }
}

function hang(upper: TransformNode, lower: TransformNode, side: number, swing: number) {
  const reach = swing * -side * 1.15
  Quaternion.RotationAxisToRef(Vector3.LeftHandedForwardReadOnly, side * 0.2, bow)
  Quaternion.RotationAxisToRef(Vector3.RightReadOnly, reach + 0.04, tilt)
  bow.multiplyToRef(tilt, upper.rotationQuaternion!)
  Quaternion.RotationAxisToRef(Vector3.RightReadOnly, 0.3 + Math.max(0, reach) * 0.7, tilt)
  Quaternion.RotationAxisToRef(Vector3.LeftHandedForwardReadOnly, -side * 0.12, bow)
  tilt.multiplyToRef(bow, lower.rotationQuaternion!)
}

/** Free hands hang loosely and swing in turn. */
export function strollTunArms(arm: TunArm, offArm: TransformNode, offLower: TransformNode, swing: number) {
  hang(offArm, offLower, -1, swing)
  hang(arm.upper, arm.lower, 1, swing)
}
