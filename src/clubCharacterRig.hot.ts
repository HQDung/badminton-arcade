import { Quaternion } from '@babylonjs/core/Maths/math.vector'
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import type { ClubCharacterHandle } from './clubCharacterLibrary'
import type { NinjaLeadMotion } from './ninjaLeadMotion'
import type { VillageDogMotion } from './villageDogMotion'
import { walkSurfaceY } from './walkmap'

const scratchRotation = new Quaternion()

function rotateJoint(node: TransformNode | undefined, x: number, y: number, z: number) {
  if (!node) return
  if (node.rotationQuaternion) {
    Quaternion.RotationYawPitchRollToRef(y, x, z, scratchRotation)
    node.rotationQuaternion.copyFrom(scratchRotation)
  } else {
    node.rotation.set(x, y, z)
  }
}

function setJointScale(node: TransformNode | undefined, scale: number) {
  if (node) node.scaling.setAll(scale)
}

export function applyNinjaLeadPose(handle: ClubCharacterHandle, motion: NinjaLeadMotion) {
  const joints = handle.joints
  const root = handle.root
  root.position.set(motion.x, walkSurfaceY(motion.x, motion.z), motion.z)
  root.rotation.y = motion.yaw
  rotateJoint(joints.Chassis, 0, 0, motion.lean)
  rotateJoint(joints.Steering, 0, motion.steer, 0)
  rotateJoint(joints.WheelFront, motion.wheelSpin, 0, 0)
  rotateJoint(joints.WheelRear, motion.wheelSpin, 0, 0)
  rotateJoint(joints.Skirt, 0.02 * Math.sin(motion.elapsed * 4), 0, -motion.lean * 0.2)
  rotateJoint(joints.Torso, 0.02 * Math.sin(motion.elapsed * 3), -motion.steer * 0.25, motion.lean * 0.45)
  rotateJoint(joints.Head, -0.02 + motion.speed * 0.012, motion.steer * 0.4, -motion.lean * 0.35)
  rotateJoint(joints.HoodTail, -0.06 - motion.speed * 0.025, 0.08 * Math.sin(motion.elapsed * 6), 0)
  rotateJoint(joints.SleeveL, 0.04 * Math.sin(motion.elapsed * 8), 0, 0)
  rotateJoint(joints.SleeveR, -0.04 * Math.sin(motion.elapsed * 8), 0, 0)
  setJointScale(joints.SignalLeft, motion.signalLeft ? 1 + motion.signalPulse * 0.32 : 1)
  setJointScale(joints.SignalRight, 1)
}

export function applyVillageDogPose(handle: ClubCharacterHandle, motion: VillageDogMotion) {
  const joints = handle.joints
  const root = handle.root
  root.position.set(motion.x, walkSurfaceY(motion.x, motion.z) + motion.friendly * 0.008, motion.z)
  root.rotation.y = motion.yaw
  if (joints.Body) joints.Body.position.y = 0.45 + motion.bodyLift
  rotateJoint(joints.Body, motion.bodyPitch, 0, motion.bodyRoll)
  rotateJoint(joints.Neck, motion.headPitch * 0.45, 0, 0)
  rotateJoint(joints.Head, motion.headPitch, motion.headYaw, motion.headRoll)
  rotateJoint(joints.Jaw, motion.jaw, 0, 0)
  rotateJoint(joints.EarL, motion.earL, 0, 0)
  rotateJoint(joints.EarR, motion.earR, 0, 0)
  rotateJoint(joints.Tail, motion.tailPitch, motion.tailYaw, motion.tailRoll)
  rotateJoint(joints.LegFL, motion.legFL, 0, 0)
  rotateJoint(joints.LegFR, motion.legFR, 0, 0)
  rotateJoint(joints.LegBL, motion.legBL, 0, 0)
  rotateJoint(joints.LegBR, motion.legBR, 0, 0)
  rotateJoint(joints.ShinFL, motion.shinFL, 0, 0)
  rotateJoint(joints.ShinFR, motion.shinFR, 0, 0)
  rotateJoint(joints.ShinBL, motion.shinBL, 0, 0)
  rotateJoint(joints.ShinBR, motion.shinBR, 0, 0)
  rotateJoint(joints.PawFL, motion.pawFL, 0, 0)
  rotateJoint(joints.PawFR, motion.pawFR, 0, 0)
  rotateJoint(joints.PawBL, motion.pawBL, 0, 0)
  rotateJoint(joints.PawBR, motion.pawBR, 0, 0)
}
