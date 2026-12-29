// Frame path for the Goku review studio: write rigid joint rotations, a
// grounded two-bone leg solve and the aura, then draw. No in-function allocation.
import type { Scene } from '@babylonjs/core/scene'
import type { GokuAura, GokuJoints } from './gokuModel'
import {
  POSE_COUNT, P_AURA, P_PELVIS_Y, P_PELVIS_Z, P_TORSO_X, P_TORSO_Y, P_HEAD_X,
  P_ARM_LX, P_ARM_LY, P_ARM_LZ, P_FOREARM_L, P_ARM_RX, P_ARM_RY, P_ARM_RZ, P_FOREARM_R,
  P_THIGH_L, P_SHIN_L, P_BOOT_L, P_THIGH_R, P_SHIN_R, P_BOOT_R, P_GOLD,
  gokuPoseInto,
} from './gokuPose'

const pose = new Float64Array(POSE_COUNT)

export function poseGokuPreview(
  joints: GokuJoints, aura: GokuAura | null, basePelvisY: number,
  mode: number, time: number, reduced: boolean,
): number {
  gokuPoseInto(mode, time, reduced, pose)
  joints.pelvis.position.y = basePelvisY + pose[P_PELVIS_Y]
  joints.pelvis.position.z = pose[P_PELVIS_Z]
  joints.torso.rotation.x = pose[P_TORSO_X]
  joints.torso.rotation.y = pose[P_TORSO_Y]
  joints.head.rotation.x = pose[P_HEAD_X]
  joints.armL.rotation.x = pose[P_ARM_LX]
  joints.armL.rotation.y = pose[P_ARM_LY]
  joints.armL.rotation.z = pose[P_ARM_LZ]
  joints.forearmL.rotation.x = pose[P_FOREARM_L]
  joints.armR.rotation.x = pose[P_ARM_RX]
  joints.armR.rotation.y = pose[P_ARM_RY]
  joints.armR.rotation.z = pose[P_ARM_RZ]
  joints.forearmR.rotation.x = pose[P_FOREARM_R]
  joints.thighL.rotation.x = pose[P_THIGH_L]
  joints.shinL.rotation.x = pose[P_SHIN_L]
  joints.bootL.rotation.x = pose[P_BOOT_L]
  joints.thighR.rotation.x = pose[P_THIGH_R]
  joints.shinR.rotation.x = pose[P_SHIN_R]
  joints.bootR.rotation.x = pose[P_BOOT_R]
  if (aura !== null) {
    const strength = pose[P_AURA]
    const active = strength > 0.001
    if (aura.root.isEnabled() !== active) aura.root.setEnabled(active)
    if (active) {
      const flicker = reduced ? 0 : Math.sin(time * 31) * 0.05
      aura.material.alpha = strength * (0.30 + flicker * 0.35)
      aura.groundMaterial.alpha = strength * (0.17 + flicker * 0.15)
      aura.root.scaling.x = 0.82 + strength * 0.18 + flicker * 0.15
      aura.root.scaling.y = 0.78 + strength * 0.22 + flicker * 0.35
      aura.root.scaling.z = 0.82 + strength * 0.18 + flicker * 0.15
    }
  }
  return pose[P_GOLD]
}

export function renderGokuPreview(scene: Scene) {
  scene.render()
}
