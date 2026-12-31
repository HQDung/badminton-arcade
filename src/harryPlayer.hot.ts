// Frame path for Harry in Character Studio, the city and on the court. All
// scratch vectors, quaternions and the pose buffer live at module scope; every
// exported function writes in place without allocating.
import { Quaternion, Vector3 } from '@babylonjs/core/Maths/math.vector'
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import {
  H_AIM, H_FLASH, H_POSE_COUNT, H_RECOIL, H_RELOAD, H_TORSO_YAW, stepHarryAction,
} from './harryActions'
import { harryLimb, harryRest } from './harryModel'
import type { HarryPlayer } from './harryPlayer'

const pose = new Float64Array(H_POSE_COUNT)
const IDENTITY = Quaternion.Identity()
const RIGHT = new Vector3(1, 0, 0)
const UP_LEN = harryLimb.upperArm
const FORE_LEN = harryLimb.forearm
const THIGH_LEN = harryLimb.thigh
const SHIN_LEN = harryLimb.shin
const ANKLE_Y = harryLimb.ankle
const TORSO_DY = harryRest.torso[1] - harryRest.pelvis[1]
const SHOULDER_LOCAL_Y = harryRest.armR[1] - harryRest.torso[1]
const SHOULDER_LOCAL_X = harryRest.armR[0]
const HIP_LOCAL_X = harryRest.thighR[0]
const HIP_LOCAL_Y = harryRest.thighR[1] - harryRest.pelvis[1]
const REST_DOWN = new Vector3(0, -1, 0)
const KNEE_FORWARD = new Vector3(0, 0, -1)

const vTorsoOrigin = new Vector3()
const vShoulderL = new Vector3()
const vShoulderR = new Vector3()
const vTargetR = new Vector3()
const vTargetL = new Vector3()
const vCarryR = new Vector3()
const vCarryL = new Vector3()
const vAimR = new Vector3()
const vReloadR = new Vector3()
const vWristR = new Vector3()
const vWristL = new Vector3()
const vSupport = new Vector3()
const vDir = new Vector3()
const vBend = new Vector3()
const vA = new Vector3()
const vB = new Vector3()
const vC = new Vector3()
const vElbow = new Vector3()
const vKnee = new Vector3()
const vHip = new Vector3()
const vAnkle = new Vector3()
const vScratch = new Vector3()

const qTorso = Quaternion.Identity()
const qYaw = Quaternion.Identity()
const qArm = Quaternion.Identity()
const qFore = Quaternion.Identity()
const qParent = Quaternion.Identity()
const qInv = Quaternion.Identity()
const qInv2 = Quaternion.Identity()
const qLeg = Quaternion.Identity()
const qShin = Quaternion.Identity()
const qFoot = Quaternion.Identity()
const qHandWorld = Quaternion.Identity()
const qHandLocal = Quaternion.Identity()
const qHandStance = Quaternion.Identity()
const qHandReload = Quaternion.Identity()
const qHandCarry = Quaternion.RotationAxis(RIGHT, -1.0)
const qRecoil = Quaternion.Identity()
const qBreath = Quaternion.Identity()

function transformTorsoPoint(out: Vector3, q: Quaternion, lx: number, ly: number, lz: number) {
  out.set(lx, ly, lz)
  out.applyRotationQuaternionInPlace(q)
  out.addInPlace(vTorsoOrigin)
}

function solveArm(
  torsoQuat: Quaternion,
  shoulderX: number, shoulderY: number, shoulderZ: number,
  target: Vector3,
  bendX: number, bendY: number, bendZ: number,
  armJoint: TransformNode, foreJoint: TransformNode,
  outWrist: Vector3,
) {
  vDir.set(target.x - shoulderX, target.y - shoulderY, target.z - shoulderZ)
  let length = vDir.length()
  const max = UP_LEN + FORE_LEN - 0.0008
  const min = Math.abs(UP_LEN - FORE_LEN) + 0.002
  if (length > max) length = max
  if (length < min) length = min
  if (vDir.lengthSquared() < 1e-8) vDir.set(0, -1, 0)
  else vDir.normalize()
  const along = (UP_LEN * UP_LEN - FORE_LEN * FORE_LEN + length * length) / (2 * length)
  const heightSq = UP_LEN * UP_LEN - along * along
  const height = heightSq > 0 ? Math.sqrt(heightSq) : 0
  vBend.set(bendX, bendY, bendZ)
  const dot = Vector3.Dot(vBend, vDir)
  vBend.x -= vDir.x * dot
  vBend.y -= vDir.y * dot
  vBend.z -= vDir.z * dot
  if (vBend.lengthSquared() < 1e-5) vBend.set(0, -1, 0)
  vBend.normalize()
  vA.set(shoulderX + vDir.x * along + vBend.x * height,
    shoulderY + vDir.y * along + vBend.y * height,
    shoulderZ + vDir.z * along + vBend.z * height)
  vC.set(shoulderX + vDir.x * length, shoulderY + vDir.y * length, shoulderZ + vDir.z * length)
  outWrist.copyFrom(vC)
  vElbow.copyFrom(vA)
  vElbow.x -= shoulderX
  vElbow.y -= shoulderY
  vElbow.z -= shoulderZ
  if (vElbow.lengthSquared() < 1e-8) vElbow.set(0, -1, 0)
  else vElbow.normalize()
  Quaternion.InverseToRef(torsoQuat, qInv)
  vB.copyFrom(vElbow).applyRotationQuaternionInPlace(qInv).normalize()
  Quaternion.FromUnitVectorsToRef(REST_DOWN, vB, qArm)
  armJoint.rotationQuaternion!.copyFrom(qArm)
  vDir.copyFrom(vC).subtractInPlace(vA)
  if (vDir.lengthSquared() < 1e-8) vDir.set(0, -1, 0)
  else vDir.normalize()
  torsoQuat.multiplyToRef(qArm, qParent)
  Quaternion.InverseToRef(qParent, qInv2)
  vB.copyFrom(vDir).applyRotationQuaternionInPlace(qInv2).normalize()
  Quaternion.FromUnitVectorsToRef(REST_DOWN, vB, qFore)
  foreJoint.rotationQuaternion!.copyFrom(qFore)
}

function orientHand(
  torsoQuat: Quaternion, armJoint: TransformNode, foreJoint: TransformNode,
  handJoint: TransformNode, handWorld: Quaternion,
) {
  torsoQuat.multiplyToRef(armJoint.rotationQuaternion!, qParent)
  qParent.multiplyToRef(foreJoint.rotationQuaternion!, qParent)
  Quaternion.InverseToRef(qParent, qInv)
  qInv.multiplyToRef(handWorld, qHandLocal)
  handJoint.rotationQuaternion!.copyFrom(qHandLocal)
}

function solveLeg(
  hipX: number, hipY: number, hipZ: number,
  targetX: number, targetY: number, targetZ: number,
  yaw: number,
  thighJoint: TransformNode, shinJoint: TransformNode, footJoint: TransformNode,
) {
  vDir.set(targetX - hipX, targetY - hipY, targetZ - hipZ)
  let length = vDir.length()
  // A leg at its full reach stays perfectly straight instead of bending forward.
  const max = THIGH_LEN + SHIN_LEN
  const min = Math.abs(THIGH_LEN - SHIN_LEN) + 0.002
  if (length > max) length = max
  if (length < min) length = min
  if (vDir.lengthSquared() < 1e-8) vDir.set(0, -1, 0)
  else vDir.normalize()
  const along = (THIGH_LEN * THIGH_LEN - SHIN_LEN * SHIN_LEN + length * length) / (2 * length)
  const heightSq = THIGH_LEN * THIGH_LEN - along * along
  const height = heightSq > 0 ? Math.sqrt(heightSq) : 0
  vBend.copyFrom(KNEE_FORWARD)
  const dot = Vector3.Dot(vBend, vDir)
  vBend.x -= vDir.x * dot
  vBend.y -= vDir.y * dot
  vBend.z -= vDir.z * dot
  if (vBend.lengthSquared() < 1e-5) vBend.set(0, -1, 0)
  vBend.normalize()
  vKnee.set(hipX + vDir.x * along + vBend.x * height,
    hipY + vDir.y * along + vBend.y * height,
    hipZ + vDir.z * along + vBend.z * height)
  vC.set(hipX + vDir.x * length, hipY + vDir.y * length, hipZ + vDir.z * length)
  vA.copyFrom(vKnee)
  vA.x -= hipX
  vA.y -= hipY
  vA.z -= hipZ
  if (vA.lengthSquared() < 1e-8) vA.copyFrom(REST_DOWN)
  else vA.normalize()
  Quaternion.FromUnitVectorsToRef(REST_DOWN, vA, qLeg)
  thighJoint.rotationQuaternion!.copyFrom(qLeg)
  vDir.copyFrom(vC).subtractInPlace(vKnee)
  if (vDir.lengthSquared() < 1e-8) vDir.copyFrom(REST_DOWN)
  else vDir.normalize()
  Quaternion.InverseToRef(qLeg, qInv)
  vDir.applyRotationQuaternionInPlace(qInv).normalize()
  Quaternion.FromUnitVectorsToRef(REST_DOWN, vDir, qShin)
  shinJoint.rotationQuaternion!.copyFrom(qShin)
  qLeg.multiplyToRef(qShin, qParent)
  Quaternion.InverseToRef(qParent, qInv2)
  Quaternion.RotationYawPitchRollToRef(yaw, 0, 0, qFoot)
  qInv2.multiplyToRef(qFoot, qParent)
  footJoint.rotationQuaternion!.copyFrom(qParent)
}

function hideFlash(harry: HarryPlayer) {
  if (harry.flash.mesh.isEnabled()) harry.flash.mesh.setEnabled(false)
  harry.flashVisible = false
}

export function stepHarryPlayer(
  harry: HarryPlayer,
  pelvis: Vector3,
  shoulders: Vector3,
  wrist: Vector3,
  wristRotation: Quaternion | null,
  footL: Vector3,
  footR: Vector3,
  yawL: number,
  yawR: number,
  moving: boolean,
  stride: number,
  action: string,
  carries: boolean,
  court: boolean,
  now: number,
  pelvisLift = 0,
) {
  if (court !== harry.court) {
    harry.court = court
    if (court) {
      harry.actions.aiming = false
      harry.actions.action = 'none'
      harry.actions.startedAt = -1
      harry.actions.startedAiming = false
    }
  }
  stepHarryAction(harry.actions, now, pose)
  const aim = pose[H_AIM]
  const recoil = pose[H_RECOIL]
  const reload = pose[H_RELOAD]
  const torsoYaw = pose[H_TORSO_YAW]
  const goingAction = action !== ''
  const armSwing = moving ? Math.cos(stride) : 0
  const breath = harry.reduced ? 0 : Math.sin(now * 0.0017) * 0.006

  // Pose the pelvis, torso and head from the athlete's procedural rig.
  const joints = harry.joints
  joints.pelvis.position.set(pelvis.x, pelvis.y + pelvisLift, pelvis.z)
  Quaternion.FromEulerAnglesToRef(shoulders.x + breath - 0.04 * recoil, shoulders.y, shoulders.z, qYaw)
  if (torsoYaw !== 0) {
    Quaternion.RotationYawPitchRollToRef(torsoYaw, 0, 0, qBreath)
    qBreath.multiplyToRef(qYaw, qTorso)
  } else qTorso.copyFrom(qYaw)
  joints.torso.rotationQuaternion!.copyFrom(qTorso)
  joints.head.rotationQuaternion!.copyFrom(IDENTITY)

  vTorsoOrigin.set(pelvis.x, pelvis.y + pelvisLift + TORSO_DY, pelvis.z)
  vScratch.set(SHOULDER_LOCAL_X, SHOULDER_LOCAL_Y, 0).applyRotationQuaternionInPlace(qTorso).addInPlace(vTorsoOrigin)
  vShoulderR.copyFrom(vScratch)
  vScratch.set(-SHOULDER_LOCAL_X, SHOULDER_LOCAL_Y, 0).applyRotationQuaternionInPlace(qTorso).addInPlace(vTorsoOrigin)
  vShoulderL.copyFrom(vScratch)

  // Decide the two hand targets.
  const showPistol = harry.active && !court && !harry.suppressed && !carries && action !== 'Push-up'
  if (harry.model.pistolRoot.isEnabled() !== showPistol) harry.model.pistolRoot.setEnabled(showPistol)
  const supportWeight = aim > reload ? aim : reload
  if (court) {
    vTargetR.copyFrom(wrist)
  } else if (carries) {
    transformTorsoPoint(vTargetR, qTorso, 0.15, -0.12, -0.34)
  } else if (goingAction) {
    vTargetR.copyFrom(wrist)
  } else {
    // Lowered carry beside the right thigh, then blend into the aim pose.
    transformTorsoPoint(vCarryR, qTorso, 0.295, -0.17, -0.06 + armSwing * 0.045)
    transformTorsoPoint(vAimR, qTorso, 0.065, 0.24 - breath, -0.41)
    Vector3.LerpToRef(vCarryR, vAimR, aim, vTargetR)
    if (reload > 0) {
      transformTorsoPoint(vReloadR, qTorso, 0.17, 0.10, -0.26)
      Vector3.LerpToRef(vTargetR, vReloadR, reload, vTargetR)
    }
    vTargetR.y += 0.008 * recoil
    vTargetR.z += 0.055 * recoil
  }

  // Right arm (pistol hand / racket hand on court).
  solveArm(qTorso, vShoulderR.x, vShoulderR.y, vShoulderR.z, vTargetR, 0.48, -0.72, 0.48,
    joints.armR, joints.forearmR, vWristR)

  // Hand orientation: gun lowered -> aimed -> reloaded, then recoil pitch.
  if (court) {
    if (wristRotation) qHandWorld.copyFrom(wristRotation)
    else qHandWorld.copyFrom(IDENTITY)
  } else if (carries) {
    qHandWorld.copyFrom(IDENTITY)
  } else if (goingAction) {
    if (wristRotation) qHandWorld.copyFrom(wristRotation)
    else qHandWorld.copyFrom(IDENTITY)
  } else {
    Quaternion.SlerpToRef(qHandCarry, IDENTITY, aim, qHandStance)
    if (reload > 0) {
      Quaternion.RotationYawPitchRollToRef(0.35, -0.5, 0.25, qHandReload)
      Quaternion.SlerpToRef(qHandStance, qHandReload, reload, qHandStance)
    }
    if (recoil > 0.001) {
      Quaternion.RotationAxisToRef(RIGHT, 0.24 * recoil, qRecoil)
      qRecoil.multiplyToRef(qHandStance, qHandWorld)
    } else qHandWorld.copyFrom(qHandStance)
  }
  orientHand(qTorso, joints.armR, joints.forearmR, joints.handR, qHandWorld)

  // Support hand target, computed from the marker on the pistol grip.
  vSupport.copyFrom(harry.supportLocal)
  vSupport.applyRotationQuaternionInPlace(qHandWorld).addInPlace(vWristR)

  if (court) {
    transformTorsoPoint(vTargetL, qTorso, -0.27, -0.18, -0.12)
  } else if (carries) {
    transformTorsoPoint(vTargetL, qTorso, -0.15, -0.12, -0.34)
  } else if (goingAction) {
    transformTorsoPoint(vCarryL, qTorso, -0.285, -0.17, -0.1)
    vTargetL.copyFrom(vCarryL)
  } else {
    transformTorsoPoint(vCarryL, qTorso, -0.295, -0.17, -0.06 - armSwing * 0.085)
    if (supportWeight > 0) Vector3.LerpToRef(vCarryL, vSupport, supportWeight, vTargetL)
    else vTargetL.copyFrom(vCarryL)
  }
  solveArm(qTorso, vShoulderL.x, vShoulderL.y, vShoulderL.z, vTargetL, -0.48, -0.72, 0.48,
    joints.armL, joints.forearmL, vWristL)
  if (supportWeight > 0 && !court && !goingAction && !carries) {
    Quaternion.RotationYawPitchRollToRef(-0.9, 0.25, 0.3, qHandStance)
    orientHand(qTorso, joints.armL, joints.forearmL, joints.handL, qHandStance)
  } else orientHand(qTorso, joints.armL, joints.forearmL, joints.handL, IDENTITY)

  // Legs keep the athlete's walking or stroke cycle underneath the upper body.
  vHip.set(pelvis.x + HIP_LOCAL_X, pelvis.y + pelvisLift + HIP_LOCAL_Y, pelvis.z)
  solveLeg(vHip.x, vHip.y, vHip.z, footR.x, footR.y + ANKLE_Y, footR.z, yawR,
    joints.thighR, joints.shinR, joints.footR)
  vHip.set(pelvis.x - HIP_LOCAL_X, pelvis.y + pelvisLift + HIP_LOCAL_Y, pelvis.z)
  solveLeg(vHip.x, vHip.y, vHip.z, footL.x, footL.y + ANKLE_Y, footL.z, yawL,
    joints.thighL, joints.shinL, joints.footL)

  // Brief muzzle flash at the marker, no projectile and no magical trail.
  const flashOn = showPistol && pose[H_FLASH] > 0.01
  if (flashOn) {
    if (!harry.flash.mesh.isEnabled()) harry.flash.mesh.setEnabled(true)
    const scale = 0.75 + 0.9 * pose[H_FLASH]
    harry.flash.mesh.scaling.set(scale, scale, scale)
    harry.flash.material.alpha = Math.min(1, 0.35 + pose[H_FLASH])
    harry.flashVisible = true
  } else if (harry.flash.mesh.isEnabled()) {
    hideFlash(harry)
  } else harry.flashVisible = false
}
