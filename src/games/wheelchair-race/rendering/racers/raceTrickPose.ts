import type { TransformNode } from '@babylonjs/core/Meshes/transformNode'

// Local-space center of the seated racer and chair, in unscaled rig metres.
export const TRICK_PIVOT_Y = 0.85
export const TRICK_PIVOT_Z = 0.35
export const TRICK_CLEARANCE = 1.0

/** Rotate the visual rig about its center; root position remains the gameplay/camera anchor. */
export function poseRacerTrick(visual: TransformNode, angle: number, enabled: boolean): void {
  const a = enabled ? angle : 0
  const sin = Math.sin(a), cos = Math.cos(a)
  visual.rotation.x = a
  visual.position.y = TRICK_PIVOT_Y * (1 - cos) + TRICK_PIVOT_Z * sin + TRICK_CLEARANCE * sin * sin
  visual.position.z = TRICK_PIVOT_Z * (1 - cos) - TRICK_PIVOT_Y * sin
}
