// Frame path for Goku in gameplay and for the short transform clip. All
// scratch vectors, quaternions, the pose buffer and rest directions live at
// module scope; every exported function writes in place without allocating.
import { Quaternion, Vector3 } from '@babylonjs/core/Maths/math.vector'
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import type { GokuPlayer } from './gokuPlayer'
import {
  GOKU_TOTAL, GOKU_TRANSFORM, POSE_COUNT, P_AURA, P_PELVIS_Y, P_PELVIS_Z,
  P_TORSO_X, P_HEAD_X, P_ARM_LX, P_ARM_LZ, P_FOREARM_L, P_ARM_RX, P_ARM_RZ, P_FOREARM_R,
  P_THIGH_L, P_SHIN_L, P_BOOT_L, P_THIGH_R, P_SHIN_R, P_BOOT_R, P_GOLD,
  gokuPoseInto,
} from './gokuPose'
import { baseZ as pitchBaseZ, readyHipHeight } from './games/badminton/gameplay/stroke'

const pose = new Float64Array(POSE_COUNT)
const UP = new Vector3(0, 1, 0)
const HALF_TURN = Quaternion.RotationAxis(UP, Math.PI)
const IDENTITY = Quaternion.Identity()

const UP_REST_R = new Vector3(-0.116, -0.243, 0.014).normalize()
const FORE_REST_R = new Vector3(-0.028, -0.197, 0.125).normalize()
const UP_LEN = Math.hypot(0.116, 0.243, 0.014)

const THIGH_REST_L = new Vector3(0.083, -0.327, 0.045).normalize()
const SHIN_REST_L = new Vector3(0.035, -0.355, -0.045).normalize()
const THIGH_REST_R = new Vector3(-0.083, -0.327, 0.045).normalize()
const SHIN_REST_R = new Vector3(-0.035, -0.355, -0.045).normalize()
const THIGH_LEN = Math.hypot(0.083, 0.327, 0.045)
const SHIN_LEN = Math.hypot(0.035, 0.355, 0.045)

const vPelvis = new Vector3()
const vShoulder = new Vector3()
const vElbowTarget = new Vector3()
const vWristTarget = new Vector3()
const vKnee = new Vector3()
const vTarget = new Vector3()
const vDir = new Vector3()
const vBend = new Vector3()
const vA = new Vector3()
const vB = new Vector3()
const vC = new Vector3()

const qAthlete = Quaternion.Identity()
const qTorso = Quaternion.Identity()
const qInv = Quaternion.Identity()
const qInv2 = Quaternion.Identity()
const qArm = Quaternion.Identity()
const qFore = Quaternion.Identity()
const qParent = Quaternion.Identity()
const qLeg = Quaternion.Identity()
const qBoot = Quaternion.Identity()

function setJointPose(node: TransformNode, x: number, y: number, z: number) {
  Quaternion.RotationYawPitchRollToRef(y, x, z, node.rotationQuaternion!)
}

function applyTransformPose(goku: GokuPlayer, elapsed: number) {
  gokuPoseInto(GOKU_TRANSFORM, elapsed, goku.reduced, pose)
  const joints = goku.joints
  const gold = pose[P_GOLD] === 1
  if (gold !== goku.shownGold) {
    goku.shownGold = gold
    goku.gold = gold
    goku.model.select(gold ? 'gold' : 'base')
  }
  joints.pelvis.position.set(0, 0.88 + pose[P_PELVIS_Y], pose[P_PELVIS_Z])
  setJointPose(joints.torso, pose[P_TORSO_X], 0, 0)
  setJointPose(joints.head, pose[P_HEAD_X], 0, 0)
  setJointPose(joints.armL, pose[P_ARM_LX], 0, pose[P_ARM_LZ])
  setJointPose(joints.forearmL, pose[P_FOREARM_L], 0, 0)
  setJointPose(joints.armR, pose[P_ARM_RX], 0, pose[P_ARM_RZ])
  setJointPose(joints.forearmR, pose[P_FOREARM_R], 0, 0)
  setJointPose(joints.thighL, pose[P_THIGH_L], 0, 0)
  setJointPose(joints.shinL, pose[P_SHIN_L], 0, 0)
  setJointPose(joints.bootL, pose[P_BOOT_L], 0, 0)
  setJointPose(joints.thighR, pose[P_THIGH_R], 0, 0)
  setJointPose(joints.shinR, pose[P_SHIN_R], 0, 0)
  setJointPose(joints.bootR, pose[P_BOOT_R], 0, 0)
  const strength = pose[P_AURA]
  const aura = goku.aura
  const active = strength > 0.001
  if (aura.root.isEnabled() !== active) aura.root.setEnabled(active)
  if (active) {
    const flicker = goku.reduced ? 0 : Math.sin(elapsed * 31) * 0.05
    aura.material.alpha = strength * (0.30 + flicker * 0.35)
    aura.ground.alpha = strength * (0.17 + flicker * 0.15)
    aura.root.scaling.x = 0.82 + strength * 0.18 + flicker * 0.15
    aura.root.scaling.y = 0.78 + strength * 0.22 + flicker * 0.35
    aura.root.scaling.z = 0.82 + strength * 0.18 + flicker * 0.15
  }
}

function solveArm(qTorsoLocal: Quaternion, shoulderX: number, shoulderY: number, shoulderZ: number,
  elbowX: number, elbowY: number, elbowZ: number, wristX: number, wristY: number, wristZ: number,
  armJoint: TransformNode, foreJoint: TransformNode, restUpper: Vector3, restFore: Vector3) {
  vShoulder.set(shoulderX, shoulderY, shoulderZ)
  vElbowTarget.set(elbowX, elbowY, elbowZ)
  vWristTarget.set(wristX, wristY, wristZ)
  vDir.copyFrom(vElbowTarget).subtractInPlace(vShoulder)
  if (vDir.lengthSquared() < 1e-8) vDir.set(0, -1, 0)
  vDir.normalize()
  Quaternion.InverseToRef(qTorsoLocal, qInv)
  vB.copyFrom(vDir).applyRotationQuaternionInPlace(qInv).normalize()
  Quaternion.FromUnitVectorsToRef(restUpper, vB, qArm)
  armJoint.rotationQuaternion!.copyFrom(qArm)
  vA.set(vShoulder.x + vDir.x * UP_LEN, vShoulder.y + vDir.y * UP_LEN, vShoulder.z + vDir.z * UP_LEN)
  vDir.copyFrom(vWristTarget).subtractInPlace(vA)
  if (vDir.lengthSquared() < 1e-8) vDir.set(0, -1, 0)
  vDir.normalize()
  qTorsoLocal.multiplyToRef(qArm, qParent)
  Quaternion.InverseToRef(qParent, qInv2)
  vB.copyFrom(vDir).applyRotationQuaternionInPlace(qInv2).normalize()
  Quaternion.FromUnitVectorsToRef(restFore, vB, qFore)
  foreJoint.rotationQuaternion!.copyFrom(qFore)
}

function solveLeg(thigh: TransformNode, shin: TransformNode, boot: TransformNode,
  hipX: number, hipY: number, hipZ: number, targetX: number, targetY: number, targetZ: number,
  yaw: number, restThigh: Vector3, restShin: Vector3) {
  vA.set(targetX - hipX, targetY - hipY, targetZ - hipZ)
  let length = vA.length()
  const max = THIGH_LEN + SHIN_LEN - 0.002
  const min = Math.abs(THIGH_LEN - SHIN_LEN) + 0.002
  if (length > max) length = max
  if (length < min) length = min
  if (vA.lengthSquared() < 1e-8) vA.set(0, -1, 0)
  else vA.normalize()
  const along = (THIGH_LEN * THIGH_LEN - SHIN_LEN * SHIN_LEN + length * length) / (2 * length)
  const heightSq = THIGH_LEN * THIGH_LEN - along * along
  const height = heightSq > 0 ? Math.sqrt(heightSq) : 0
  // Goku's local +Z is the knee's forward side (the wrapper turns the model to face -Z).
  vBend.set(0, 0, 1)
  const dot = Vector3.Dot(vBend, vA)
  vBend.x -= vA.x * dot
  vBend.y -= vA.y * dot
  vBend.z -= vA.z * dot
  if (vBend.lengthSquared() < 1e-5) vBend.set(0, -1, 0)
  vBend.normalize()
  vKnee.set(hipX + vA.x * along + vBend.x * height,
    hipY + vA.y * along + vBend.y * height,
    hipZ + vA.z * along + vBend.z * height)
  vDir.set(vKnee.x - hipX, vKnee.y - hipY, vKnee.z - hipZ)
  if (vDir.lengthSquared() < 1e-8) vDir.copyFrom(restThigh)
  vDir.normalize()
  Quaternion.FromUnitVectorsToRef(restThigh, vDir, qLeg)
  thigh.rotationQuaternion!.copyFrom(qLeg)
  vC.set(hipX + vA.x * length, hipY + vA.y * length, hipZ + vA.z * length)
  vDir.copyFrom(vC).subtractInPlace(vKnee)
  if (vDir.lengthSquared() < 1e-8) vDir.copyFrom(restShin)
  vDir.normalize()
  Quaternion.InverseToRef(qLeg, qInv)
  vDir.applyRotationQuaternionInPlace(qInv).normalize()
  Quaternion.FromUnitVectorsToRef(restShin, vDir, qFore)
  shin.rotationQuaternion!.copyFrom(qFore)
  qLeg.multiplyToRef(qFore, qParent)
  Quaternion.InverseToRef(qParent, qInv2)
  Quaternion.RotationYawPitchRollToRef(yaw, 0, 0, qBoot)
  qInv2.multiplyToRef(qBoot, qParent)
  boot.rotationQuaternion!.copyFrom(qParent)
}

export function stepGokuPlayer(goku: GokuPlayer,
  pelvis: Vector3, shoulders: Vector3, shoulder: Vector3, elbow: Vector3, wrist: Vector3, offArm: Vector3,
  footL: Vector3, footR: Vector3, yawL: number, yawR: number, now: number) {
  if (goku.transformStartedAt >= 0) {
    const elapsed = (now - goku.transformStartedAt) / 1000
    if (elapsed < GOKU_TOTAL) {
      applyTransformPose(goku, elapsed)
      return
    }
    goku.transformStartedAt = -1
    goku.gold = true
    goku.shownGold = true
    goku.model.select('gold')
  }
  if (goku.shownGold !== goku.gold) {
    goku.shownGold = goku.gold
    goku.model.select(goku.gold ? 'gold' : 'base')
  }
  if (goku.aura.root.isEnabled()) goku.aura.root.setEnabled(false)

  const joints = goku.joints
  vPelvis.set(-pelvis.x, 0.84 + (pelvis.y - readyHipHeight), pitchBaseZ - pelvis.z)
  joints.pelvis.position.copyFrom(vPelvis)

  Quaternion.FromEulerAnglesToRef(shoulders.x, shoulders.y, shoulders.z, qAthlete)
  HALF_TURN.multiplyToRef(qAthlete, qParent)
  qParent.multiplyToRef(HALF_TURN, qTorso)
  joints.torso.rotationQuaternion!.copyFrom(qTorso)
  joints.head.rotationQuaternion!.copyFrom(IDENTITY)

  vShoulder.set(-0.288, 0.36, 0)
  vShoulder.applyRotationQuaternionInPlace(qTorso)
  vShoulder.x += vPelvis.x
  vShoulder.y += vPelvis.y + 0.11
  vShoulder.z += vPelvis.z
  solveArm(qTorso, vShoulder.x, vShoulder.y, vShoulder.z,
    -elbow.x, elbow.y, pitchBaseZ - elbow.z,
    -wrist.x, wrist.y, pitchBaseZ - wrist.z,
    joints.armR, joints.forearmR, UP_REST_R, FORE_REST_R)

  Quaternion.FromEulerAnglesToRef(-offArm.x, offArm.y, -offArm.z, qArm)
  joints.armL.rotationQuaternion!.copyFrom(qArm)
  joints.forearmL.rotationQuaternion!.copyFrom(IDENTITY)
  joints.handL.rotationQuaternion!.copyFrom(IDENTITY)
  joints.handR.rotationQuaternion!.copyFrom(IDENTITY)

  solveLeg(joints.thighL, joints.shinL, joints.bootL,
    vPelvis.x + 0.142, vPelvis.y - 0.018, vPelvis.z,
    -footL.x, 0.18 + footL.y, pitchBaseZ - footL.z,
    yawL, THIGH_REST_L, SHIN_REST_L)
  solveLeg(joints.thighR, joints.shinR, joints.bootR,
    vPelvis.x - 0.142, vPelvis.y - 0.018, vPelvis.z,
    -footR.x, 0.18 + footR.y, pitchBaseZ - footR.z,
    yawR, THIGH_REST_R, SHIN_REST_R)
}
