import { Quaternion, Vector3 } from '@babylonjs/core/Maths/math.vector'
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode'

export type TunArm = { upper: TransformNode; lower: TransformNode; hand: TransformNode }
export type TunLeg = { leg: TransformNode; foot: TransformNode }

const down = new Vector3(0, -1, 0)
const direction = Vector3.Zero()
const inverse = Quaternion.Identity()
const ownerRotation = Quaternion.Identity()
const lowerRotation = Quaternion.Identity()

export function poseTunArm(arm: TunArm, shoulder: Vector3, elbow: Vector3, wrist: Vector3,
  torso: Quaternion, racket: Quaternion) {
  Quaternion.InverseToRef(torso, inverse)
  elbow.subtractToRef(shoulder, direction).normalize().applyRotationQuaternionInPlace(inverse)
  const upper = arm.upper.rotationQuaternion!
  Quaternion.FromUnitVectorsToRef(down, direction, upper)

  torso.multiplyToRef(upper, ownerRotation)
  Quaternion.InverseToRef(ownerRotation, inverse)
  wrist.subtractToRef(elbow, direction).normalize().applyRotationQuaternionInPlace(inverse)
  const lower = arm.lower.rotationQuaternion!
  Quaternion.FromUnitVectorsToRef(down, direction, lower)
  ownerRotation.multiplyToRef(lower, lowerRotation)
  Quaternion.InverseToRef(lowerRotation, inverse).multiplyToRef(racket, arm.hand.rotationQuaternion!)
}

export function poseTunLeg({ leg, foot }: TunLeg, pelvis: Vector3, shoe: Vector3, yaw: number) {
  shoe.subtractToRef(pelvis, direction).subtractInPlace(leg.position)
  direction.y += 0.06
  Quaternion.FromUnitVectorsToRef(down, direction.normalize(), leg.rotationQuaternion!)
  Quaternion.RotationYawPitchRollToRef(yaw, 0, 0, ownerRotation)
  Quaternion.InverseToRef(leg.rotationQuaternion!, inverse).multiplyToRef(ownerRotation, foot.rotationQuaternion!)
}
