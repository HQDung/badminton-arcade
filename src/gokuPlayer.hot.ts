// Frame path for Goku in gameplay and for the short transform and Kamehameha
// clips. All scratch vectors, quaternions, the pose buffer and rest directions
// live at module scope; every exported function writes in place without allocating.
import { Matrix, Quaternion, Vector3 } from '@babylonjs/core/Maths/math.vector'
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import type { GokuKamehamehaEffect, GokuPlayer } from './gokuPlayer'
import {
  GOKU_KAMEHAMEHA, GOKU_KAME_TOTAL, GOKU_TOTAL, GOKU_TRANSFORM, POSE_COUNT,
  P_AURA, P_PELVIS_Y, P_PELVIS_Z, P_TORSO_X, P_TORSO_Y, P_HEAD_X,
  P_ARM_LX, P_ARM_LY, P_ARM_LZ, P_FOREARM_L, P_ARM_RX, P_ARM_RY, P_ARM_RZ, P_FOREARM_R,
  P_THIGH_L, P_SHIN_L, P_BOOT_L, P_THIGH_R, P_SHIN_R, P_BOOT_R, P_GOLD,
  P_ORB, P_BEAM, P_BEAM_LEN, P_HAND_LX, P_HAND_LY, P_HAND_LZ, P_HAND_RX, P_HAND_RY, P_HAND_RZ,
  gokuPoseInto,
} from './gokuPose'
import { baseZ as pitchBaseZ, readyHipHeight } from './games/badminton/gameplay/stroke'

const pose = new Float64Array(POSE_COUNT)
const UP = new Vector3(0, 1, 0)
const HALF_TURN = Quaternion.RotationAxis(UP, Math.PI)
const IDENTITY = Quaternion.Identity()

const UP_REST_L = new Vector3(0.116, -0.243, 0.014).normalize()
const FORE_REST_L = new Vector3(0.028, -0.197, 0.125).normalize()
const UP_REST_R = new Vector3(-0.116, -0.243, 0.014).normalize()
const FORE_REST_R = new Vector3(-0.028, -0.197, 0.125).normalize()
const UP_LEN = Math.hypot(0.116, 0.243, 0.014)
const FOREARM_LEN = Math.hypot(0.028, 0.197, 0.125)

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
const vHandL = new Vector3()
const vHandR = new Vector3()
const vTorsoPivot = new Vector3()
const vShoulderL = new Vector3()
const vShoulderR = new Vector3()
const invRoot = new Matrix()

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

function applySkeletalPose(goku: GokuPlayer) {
  const joints = goku.joints
  const gold = pose[P_GOLD] === 1
  if (gold !== goku.shownGold) {
    goku.shownGold = gold
    goku.gold = gold
    goku.model.select(gold ? 'gold' : 'base')
  }
  joints.pelvis.position.set(0, 0.88 + pose[P_PELVIS_Y], pose[P_PELVIS_Z])
  setJointPose(joints.torso, pose[P_TORSO_X], pose[P_TORSO_Y], 0)
  setJointPose(joints.head, pose[P_HEAD_X], 0, 0)
  setJointPose(joints.armL, pose[P_ARM_LX], pose[P_ARM_LY], pose[P_ARM_LZ])
  setJointPose(joints.forearmL, pose[P_FOREARM_L], 0, 0)
  setJointPose(joints.armR, pose[P_ARM_RX], pose[P_ARM_RY], pose[P_ARM_RZ])
  setJointPose(joints.forearmR, pose[P_FOREARM_R], 0, 0)
  setJointPose(joints.thighL, pose[P_THIGH_L], 0, 0)
  setJointPose(joints.shinL, pose[P_SHIN_L], 0, 0)
  setJointPose(joints.bootL, pose[P_BOOT_L], 0, 0)
  setJointPose(joints.thighR, pose[P_THIGH_R], 0, 0)
  setJointPose(joints.shinR, pose[P_SHIN_R], 0, 0)
  setJointPose(joints.bootR, pose[P_BOOT_R], 0, 0)
}

function hideKamehamehaEffect(effect: GokuKamehamehaEffect) {
  if (effect.root.isEnabled()) effect.root.setEnabled(false)
  const meshes = effect.meshes
  for (let i = 0; i < meshes.length; i++) {
    if (meshes[i].isEnabled()) meshes[i].setEnabled(false)
  }
}

function updateKamehamehaEffect(goku: GokuPlayer, elapsed: number) {
  const effect = goku.effect
  const orb = pose[P_ORB]
  const beam = pose[P_BEAM]
  const active = orb > 0.001 || beam > 0.001
  if (!active) {
    hideKamehamehaEffect(effect)
    return
  }
  if (!effect.root.isEnabled()) effect.root.setEnabled(true)
  goku.root.computeWorldMatrix(true)
  goku.root.getWorldMatrix().invertToRef(invRoot)
  goku.joints.handL.computeWorldMatrix(true).getTranslationToRef(vHandL)
  goku.joints.handR.computeWorldMatrix(true).getTranslationToRef(vHandR)
  Vector3.TransformCoordinatesToRef(vHandL, invRoot, vHandL)
  Vector3.TransformCoordinatesToRef(vHandR, invRoot, vHandR)
  vHandL.addInPlace(vHandR).scaleInPlace(0.5)
  effect.root.position.copyFrom(vHandL)
  const pulse = goku.reduced ? 0 : Math.sin(elapsed * 26) * 0.06
  const orbVisible = orb > 0.001
  if (effect.orb.isEnabled() !== orbVisible) effect.orb.setEnabled(orbVisible)
  if (effect.orbCore.isEnabled() !== orbVisible) effect.orbCore.setEnabled(orbVisible)
  if (orbVisible) {
    const orbAmount = orb * (1 - beam * 0.8)
    const scale = 0.45 + orbAmount * 1.55 + pulse
    const core = 0.28 + orbAmount * 0.65 + pulse * 0.5
    effect.orb.position.set(0, 0, 0)
    effect.orbCore.position.set(0, 0, 0)
    effect.orb.scaling.set(scale, scale, scale)
    effect.orbCore.scaling.set(core, core, core)
    effect.orbMaterial.alpha = orbAmount * 0.78
    effect.coreMaterial.alpha = orbAmount * 0.95
  }
  const beamVisible = beam > 0.001
  if (effect.beamHalo.isEnabled() !== beamVisible) effect.beamHalo.setEnabled(beamVisible)
  if (effect.beamGlow.isEnabled() !== beamVisible) effect.beamGlow.setEnabled(beamVisible)
  if (effect.beam.isEnabled() !== beamVisible) effect.beam.setEnabled(beamVisible)
  if (effect.beamMid.isEnabled() !== beamVisible) effect.beamMid.setEnabled(beamVisible)
  if (effect.beamCore.isEnabled() !== beamVisible) effect.beamCore.setEnabled(beamVisible)
  if (effect.streakA.isEnabled() !== beamVisible) effect.streakA.setEnabled(beamVisible)
  if (effect.streakB.isEnabled() !== beamVisible) effect.streakB.setEnabled(beamVisible)
  if (effect.streakC.isEnabled() !== beamVisible) effect.streakC.setEnabled(beamVisible)
  if (effect.flareOuter.isEnabled() !== beamVisible) effect.flareOuter.setEnabled(beamVisible)
  if (effect.flareMid.isEnabled() !== beamVisible) effect.flareMid.setEnabled(beamVisible)
  if (effect.flareCore.isEnabled() !== beamVisible) effect.flareCore.setEnabled(beamVisible)
  if (beamVisible) {
    const length = 0.25 + pose[P_BEAM_LEN] * 2.35
    const width = 1 + pulse * 0.6
    const glowWidth = width * (1 + Math.abs(pulse) * 0.35)
    const haloWidth = width * (1.22 + Math.abs(pulse) * 0.45)
    const wobble = goku.reduced ? 0 : Math.sin(elapsed * 14) * 0.05
    effect.beamHalo.position.set(0, 0, 0)
    effect.beamGlow.position.set(0, 0, 0)
    effect.beam.position.set(0, 0, 0)
    effect.beamMid.position.set(0, 0, 0)
    effect.beamCore.position.set(0, 0, 0)
    effect.beamHalo.scaling.set(haloWidth, haloWidth, length)
    effect.beamGlow.scaling.set(glowWidth, glowWidth, length)
    effect.beam.scaling.set(width * 0.80, width * 0.80, length)
    effect.beamMid.scaling.set(width * 0.68, width * 0.68, length)
    effect.beamCore.scaling.set(width * 0.54, width * 0.54, length)
    effect.beamHalo.rotation.z = wobble * 0.4
    effect.beamGlow.rotation.z = -wobble * 0.6
    effect.beam.rotation.z = wobble
    effect.beamMid.rotation.z = -wobble * 1.2
    effect.beamCore.rotation.z = wobble * 0.5
    effect.streakA.position.set(0, 0, 0)
    effect.streakB.position.set(0, 0, 0)
    effect.streakC.position.set(0, 0, 0)
    effect.streakA.scaling.set(width, width, length)
    effect.streakB.scaling.set(width, width, length)
    effect.streakC.scaling.set(width, width, length)
    const swirl = goku.reduced ? 0 : elapsed * 2.2
    effect.streakA.rotation.z = swirl
    effect.streakB.rotation.z = -swirl * 0.7
    effect.streakC.rotation.z = swirl * 0.45
    const burst = (0.62 + beam * 0.55) * (1 + pulse * 0.8)
    effect.flareOuter.position.set(0, 0, 0)
    effect.flareMid.position.set(0, 0, 0)
    effect.flareCore.position.set(0, 0, 0)
    effect.flareOuter.scaling.set(burst, burst, burst)
    effect.flareMid.scaling.set(burst * 0.95, burst * 0.95, burst)
    effect.flareCore.scaling.set(burst * 0.9, burst * 0.9, burst)
    const spin = goku.reduced ? 0 : elapsed * 1.6
    effect.flareOuter.rotation.z = spin
    effect.flareMid.rotation.z = -spin * 1.15
    effect.flareCore.rotation.z = spin * 0.8
    effect.beamHaloMaterial.alpha = beam * 0.16
    effect.beamGlowMaterial.alpha = beam * 0.38
    effect.beamMaterial.alpha = beam * 0.92
    effect.beamMidMaterial.alpha = beam * 0.88
    effect.beamCoreMaterial.alpha = beam * 0.98
    effect.flareMaterial.alpha = beam * 0.85
  }
}

function applyTransformPose(goku: GokuPlayer, elapsed: number) {
  gokuPoseInto(GOKU_TRANSFORM, elapsed, goku.reduced, pose)
  applySkeletalPose(goku)
  hideKamehamehaEffect(goku.effect)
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

function solveArmReach(qTorsoLocal: Quaternion, shoulderX: number, shoulderY: number, shoulderZ: number,
  targetX: number, targetY: number, targetZ: number, bendX: number, bendY: number, bendZ: number,
  armJoint: TransformNode, foreJoint: TransformNode, restUpper: Vector3, restFore: Vector3) {
  vDir.set(targetX - shoulderX, targetY - shoulderY, targetZ - shoulderZ)
  let length = vDir.length()
  const min = Math.abs(UP_LEN - FOREARM_LEN) + 0.002
  const max = UP_LEN + FOREARM_LEN - 0.002
  if (length > max) length = max
  if (length < min) length = min
  if (vDir.lengthSquared() < 1e-8) vDir.set(0, -1, 0)
  else vDir.normalize()
  const along = (UP_LEN * UP_LEN - FOREARM_LEN * FOREARM_LEN + length * length) / (2 * length)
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
  vElbowTarget.copyFrom(vA)
  vElbowTarget.x -= shoulderX
  vElbowTarget.y -= shoulderY
  vElbowTarget.z -= shoulderZ
  vElbowTarget.normalize()
  Quaternion.InverseToRef(qTorsoLocal, qInv)
  vB.copyFrom(vElbowTarget).applyRotationQuaternionInPlace(qInv).normalize()
  Quaternion.FromUnitVectorsToRef(restUpper, vB, qArm)
  armJoint.rotationQuaternion!.copyFrom(qArm)
  vDir.copyFrom(vC).subtractInPlace(vA)
  if (vDir.lengthSquared() < 1e-8) vDir.set(0, -1, 0)
  else vDir.normalize()
  qTorsoLocal.multiplyToRef(qArm, qParent)
  Quaternion.InverseToRef(qParent, qInv2)
  vB.copyFrom(vDir).applyRotationQuaternionInPlace(qInv2).normalize()
  Quaternion.FromUnitVectorsToRef(restFore, vB, qFore)
  foreJoint.rotationQuaternion!.copyFrom(qFore)
}

function applyKamehamehaPose(goku: GokuPlayer, elapsed: number) {
  gokuPoseInto(GOKU_KAMEHAMEHA, elapsed, goku.reduced, pose, goku.gold ? 1 : 0)
  applySkeletalPose(goku)
  Quaternion.RotationYawPitchRollToRef(pose[P_TORSO_Y], pose[P_TORSO_X], 0, qTorso)
  vTorsoPivot.set(0, 0.88 + pose[P_PELVIS_Y] + 0.11, pose[P_PELVIS_Z])
  vShoulderL.set(0.288, 0.36, 0).applyRotationQuaternionInPlace(qTorso).addInPlace(vTorsoPivot)
  vShoulderR.set(-0.288, 0.36, 0).applyRotationQuaternionInPlace(qTorso).addInPlace(vTorsoPivot)
  solveArmReach(qTorso, vShoulderL.x, vShoulderL.y, vShoulderL.z,
    pose[P_HAND_LX], pose[P_HAND_LY], pose[P_HAND_LZ], 0.5, -0.85, -0.2,
    goku.joints.armL, goku.joints.forearmL, UP_REST_L, FORE_REST_L)
  solveArmReach(qTorso, vShoulderR.x, vShoulderR.y, vShoulderR.z,
    pose[P_HAND_RX], pose[P_HAND_RY], pose[P_HAND_RZ], -0.5, -0.85, -0.2,
    goku.joints.armR, goku.joints.forearmR, UP_REST_R, FORE_REST_R)
  if (goku.aura.root.isEnabled()) goku.aura.root.setEnabled(false)
  updateKamehamehaEffect(goku, elapsed)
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
  if (goku.kamehamehaStartedAt >= 0) {
    const elapsed = (now - goku.kamehamehaStartedAt) / 1000
    if (elapsed < GOKU_KAME_TOTAL) {
      applyKamehamehaPose(goku, elapsed)
      return
    }
    goku.kamehamehaStartedAt = -1
    hideKamehamehaEffect(goku.effect)
  }
  if (goku.shownGold !== goku.gold) {
    goku.shownGold = goku.gold
    goku.model.select(goku.gold ? 'gold' : 'base')
  }
  if (goku.aura.root.isEnabled()) goku.aura.root.setEnabled(false)
  hideKamehamehaEffect(goku.effect)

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
