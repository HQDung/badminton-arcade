import { Curve3 } from '@babylonjs/core/Maths/math.path'
import { Quaternion, Vector3 } from '@babylonjs/core/Maths/math.vector'
import { CreateTube } from '@babylonjs/core/Meshes/Builders/tubeBuilder'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import type { Scene } from '@babylonjs/core/scene'
import type { RigSource } from './athlete'
import { makeGeometry, vector } from './geometry'

type Geometry = ReturnType<typeof makeGeometry>

// The back face is +Z in both avatars. This closed strap lies over the shoulder
// and meets the bag at both ends. Coordinates belong to the moving upper body.
export function makeSling(scene: Scene, geometry: Geometry, anchor: TransformNode, duck: boolean) {
  const { ball, beam, box, paint } = geometry
  const fabric = paint('sling canvas', '#263b46')
  const band = paint('sling webbing', '#45636b')
  const trim = paint('sling zipper', '#f3ba67')
  const grip = paint('wrapped racket grip', '#503d37')
  if (!duck) {
    const badge = paint('jersey club badge', '#ffe2a1')
    box('jersey badge', 0.095, 1.307, -0.146, 0.079, 0.057, 0.016, badge).parent = anchor
    beam('jersey badge mark', vector(0.075, 1.294, -0.156), vector(0.106, 1.324, -0.156), 0.012, fabric).parent = anchor
  }
  const bagX = duck ? 0.27 : 0.13
  const bagY = duck ? 0.79 : 1.02
  const bagZ = duck ? 0.38 : 0.18
  const shoulderY = duck ? 1.18 : 1.43
  const shoulderX = -0.14
  const front = -0.15
  const back = 0.08
  ball('sling bag', bagX, bagY, bagZ, duck ? 0.41 : 0.31, 0.39, 0.19, fabric).parent = anchor
  ball('sling front pocket', bagX + 0.014, bagY - 0.046, bagZ + 0.065, duck ? 0.33 : 0.26, 0.25, 0.095, band).parent = anchor
  beam('zipper pull', vector(bagX + 0.09, bagY + 0.086, bagZ + 0.093),
    vector(bagX + 0.045, bagY + 0.021, bagZ + 0.121), 0.026, trim).parent = anchor
  const path = duck ? [
    vector(bagX, bagY + 0.135, bagZ + 0.067),
    vector(0.175, 0.972, 0.452),
    vector(0.035, 1.040, 0.406),
    vector(-0.105, 1.056, 0.383),
    vector(-0.244, 1.057, 0.327),
    vector(-0.327, 1.068, 0.196),
    vector(-0.329, 1.095, 0.035),
    vector(-0.300, 1.061, -0.151),
    vector(-0.166, 0.968, -0.433),
    vector(0.005, 0.881, -0.477),
    vector(0.298, 0.759, -0.353),
    vector(0.464, 0.722, -0.145),
    vector(0.501, 0.72, 0.076),
    vector(0.444, 0.721, 0.3),
    vector(bagX + 0.078, bagY - 0.07, bagZ),
  ] : [
    vector(bagX, bagY + 0.13, bagZ),
    vector(0.04, shoulderY - 0.14, back + 0.027),
    vector(shoulderX, shoulderY - 0.07, back),
    vector(shoulderX, shoulderY, 0.015),
    vector(shoulderX, shoulderY - 0.07, front * 0.7),
    vector(-0.03, shoulderY - 0.21, front),
    vector(bagX + 0.085, bagY - 0.005, front * 0.52),
    vector(bagX + 0.12, bagY - 0.07, bagZ * 0.32),
    vector(bagX, bagY - 0.044, bagZ),
  ]
  const strap = CreateTube('continuous sling strap', { path: Curve3.CreateCatmullRomSpline(path, 3).getPoints(), radius: duck ? 0.025 : 0.022, tessellation: 8 }, scene)
  strap.material = band
  strap.parent = anchor
  const start = vector(bagX - 0.08, bagY + 0.09, bagZ + 0.006)
  const collar = vector(bagX + 0.1, shoulderY + 0.034, bagZ)
  const tip = vector(bagX + 0.15, shoulderY + 0.153, bagZ + 0.015)
  beam('stored racket shaft', start, collar, 0.023, fabric).parent = anchor
  beam('stored racket handle', collar, tip, 0.052, grip).parent = anchor
  ball('racket butt cap', tip.x, tip.y, tip.z, 0.066, 0.034, 0.059, trim).parent = anchor
}

const stride = 1.06
const unitPhase = (distance: number) => (distance / stride) % 1

// During the support half the foot travels backward at exactly walking speed.
function footStep(phase: number, lift: number) {
  if (phase < 0.5) return { z: stride * (phase - 0.25), y: 0 }
  const t = (phase - 0.5) * 2
  return { z: stride * (0.25 - 0.5 * t * t * (3 - 2 * t)), y: lift * Math.sin(Math.PI * t) }
}

export function makeDuck(scene: Scene, geometry: Geometry, player: TransformNode, visitorColors?: readonly [string, string]) {
  const { ball, paint, beam } = geometry
  const root = new TransformNode('duck avatar', scene)
  root.parent = player
  const body = new TransformNode('duck body pivot', scene)
  body.position.y = 0.73
  body.parent = root
  const shell = new TransformNode('duck body', scene)
  shell.position.y = -body.position.y
  shell.parent = body

  const feathers = paint('duck feathers', visitorColors?.[0] ?? '#fac455')
  const cream = paint('duck breast', visitorColors?.[1] ?? '#ffe2a1')
  const orange = paint('duck bill and feet', '#e97a36')
  const amber = paint('bill seam', '#ae4d2c')
  const eye = paint('duck eyes', '#2d252e')
  const spark = paint('eye glint', '#fff4d6', 0.35)
  ball('duck body', 0, 0.77, 0.047, 0.96, 0.8, 0.96, feathers).parent = shell
  ball('duck chest', 0, 0.77, -0.262, 0.67, 0.62, 0.41, cream).parent = shell
  const tail = ball('duck tail', 0, 0.87, 0.416, 0.435, 0.215, 0.427, feathers)
  tail.rotation.x = -0.35
  tail.parent = shell
  ball('duck head', 0, 1.29, -0.21, 0.7, 0.672, 0.65, feathers).parent = shell
  ball('lower bill', 0, 1.13, -0.531, 0.33, 0.086, 0.29, amber).parent = shell
  ball('upper bill', 0, 1.173, -0.556, 0.356, 0.107, 0.3, orange).parent = shell
  for (const side of [-1, 1]) {
    const wing = ball('duck wing', side * 0.387, 0.819, 0.052, 0.24, 0.41, 0.59, cream)
    wing.rotation.z = side * 0.19
    wing.rotation.x = -0.14
    wing.parent = shell
    ball('duck eye', side * 0.249, 1.348, -0.421, 0.088, 0.118, 0.075, eye).parent = shell
    ball('duck eye glint', side * 0.273, 1.374, -0.448, 0.025, 0.032, 0.025, spark).parent = shell
  }
  if (!visitorColors) makeSling(scene, geometry, shell, true)
  const feet = [-1, 1].map((side) => {
    const foot = new TransformNode('duck foot pivot', scene)
    foot.parent = root
    foot.rotation.y = side * -0.18
    beam('duck ankle', vector(0, 0.09, 0.045), vector(0, 0.565, 0.055), 0.089, orange).parent = foot
    ball('webbed foot', 0, 0.082, -0.057, 0.246, 0.164, 0.37, orange).parent = foot
    return foot
  })

  function walk(distance: number, moving: boolean) {
    const phase = unitPhase(distance)
    const sway = moving ? Math.sin(phase * Math.PI * 2) : 0
    body.rotation.z = sway * 0.085
    body.rotation.y = sway * 0.04
    body.position.y = 0.73 + (moving ? 0.023 * Math.abs(sway) : 0)
    feet.forEach((foot, index) => {
      const step = moving ? footStep((phase + index * 0.5) % 1, 0.11) : { y: 0, z: 0 }
      foot.position.set(index ? 0.19 : -0.19, step.y, step.z)
    })
  }
  walk(0, false)
  return { root, walk }
}

// A local walking pose drives the existing skinned athlete without changing the match rig.
export function makeLobbyHumanPose(update: (pose: RigSource) => void) {
  const arm = () => ({ shoulder: Vector3.Zero(), elbow: Vector3.Zero(), hand: Vector3.Zero() })
  const pose: RigSource = {
    pelvis: Vector3.Zero(), torso: Quaternion.Identity(), racketPosition: Vector3.Zero(),
    racketRotation: Quaternion.Identity(), racketArm: arm(), offArm: arm(),
    legs: [0, 1].map(() => ({ hip: Vector3.Zero(), knee: Vector3.Zero(), ankle: Vector3.Zero(), foot: Vector3.Zero(), yaw: 0 })),
  }
  return (distance: number, moving: boolean) => {
    const phase = unitPhase(distance)
    const swing = moving ? Math.cos(phase * Math.PI * 2) : 0
    pose.pelvis.set(swing * 0.02, 0.972 + 0.013 * Math.abs(swing), 0)
    Quaternion.FromEulerAnglesToRef(0, swing * 0.10, swing * 0.035, pose.torso)
    pose.racketPosition.set(0.31, 1.03, -0.04 + swing * 0.064)
    Quaternion.FromEulerAnglesToRef(-0.16, 0.15, -0.17, pose.racketRotation)
    pose.racketArm.shoulder.set(0.18, 1.40, 0)
    pose.racketArm.elbow.set(0.30, 1.17, 0.12)
    pose.racketArm.hand.set(0.31, 0.97, -0.05)
    pose.offArm.shoulder.set(-0.18, 1.40, 0)
    pose.offArm.elbow.set(-0.29, 1.17, 0.04)
    pose.offArm.hand.set(-0.25, 1.03, -0.025 - swing * 0.12)
    pose.legs.forEach((leg, index) => {
      const step = moving ? footStep((phase + index * 0.5) % 1, 0.12) : { y: 0, z: 0 }
      leg.foot.set(index ? 0.13 : -0.13, step.y, step.z)
      leg.yaw = index ? -0.12 : 0.12
    })
    update(pose)
  }
}
