import { Curve3 } from '@babylonjs/core/Maths/math.path'
import { Quaternion, Vector3 } from '@babylonjs/core/Maths/math.vector'
import { CreateTube } from '@babylonjs/core/Meshes/Builders/tubeBuilder'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import type { Scene } from '@babylonjs/core/scene'
import type { RigSource } from './athlete'
import { Mesh } from '@babylonjs/core/Meshes/mesh'
import { VertexBuffer } from '@babylonjs/core/Buffers/buffer'
import { poseDuck } from './character.hot'
import { color, makeGeometry, vector } from './geometry'

type Geometry = ReturnType<typeof makeGeometry>

// The back face is +Z in both avatars. This closed strap lies over the shoulder
// and meets the bag at both ends. Coordinates belong to the moving upper body.
export function makeSling(scene: Scene, geometry: Geometry, anchor: TransformNode, duck: boolean) {
  const { blockBeam, box, paint } = geometry
  const fabric = paint('sling canvas', '#263b46')
  const band = paint('sling webbing', '#45636b')
  const trim = paint('sling zipper', '#f3ba67')
  const grip = paint('wrapped racket grip', '#503d37')
  if (!duck) {
    const badge = paint('jersey club badge', '#ffe2a1')
    box('jersey badge', 0.095, 1.307, -0.146, 0.079, 0.057, 0.016, badge).parent = anchor
    blockBeam('jersey badge mark', vector(0.075, 1.294, -0.156), vector(0.106, 1.324, -0.156), 0.012, fabric).parent = anchor
  }
  const bagX = duck ? 0.27 : 0.13
  const bagY = duck ? 0.79 : 1.02
  const bagZ = duck ? 0.38 : 0.18
  const shoulderY = duck ? 1.18 : 1.43
  const shoulderX = -0.14
  const front = -0.15
  const back = 0.08
  box('sling bag', bagX, bagY, bagZ, duck ? 0.40 : 0.31, 0.38, 0.19, fabric).parent = anchor
  box('sling front pocket', bagX + 0.014, bagY - 0.046, bagZ + 0.075, duck ? 0.32 : 0.25, 0.24, 0.09, band).parent = anchor
  blockBeam('zipper pull', vector(bagX + 0.09, bagY + 0.086, bagZ + 0.098),
    vector(bagX + 0.045, bagY + 0.021, bagZ + 0.125), 0.026, trim).parent = anchor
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
  const strap = CreateTube('continuous sling strap', { path: Curve3.CreateCatmullRomSpline(path, 3).getPoints(), radius: duck ? 0.025 : 0.022, tessellation: 4 }, scene)
  strap.material = band
  strap.parent = anchor
  const start = vector(bagX - 0.08, bagY + 0.09, bagZ + 0.006)
  const collar = vector(bagX + 0.1, shoulderY + 0.034, bagZ)
  const tip = vector(bagX + 0.15, shoulderY + 0.153, bagZ + 0.015)
  blockBeam('stored racket shaft', start, collar, 0.024, fabric).parent = anchor
  blockBeam('stored racket handle', collar, tip, 0.052, grip).parent = anchor
  box('racket butt cap', tip.x, tip.y, tip.z, 0.066, 0.036, 0.062, trim).parent = anchor
}

const stride = 1.06
const unitPhase = (distance: number) => (distance / stride) % 1

// During the support half the foot travels backward at exactly walking speed.
function footStep(phase: number, lift: number) {
  if (phase < 0.5) return { z: stride * (phase - 0.25), y: 0 }
  const t = (phase - 0.5) * 2
  return { z: stride * (0.25 - 0.5 * t * t * (3 - 2 * t)), y: lift * Math.sin(Math.PI * t) }
}

export function makeDuck(scene: Scene, geometry: Geometry, player: TransformNode,
  visitorColors?: readonly [string, string], seed = 0) {
  const { box, paint } = geometry
  const root = new TransformNode('duck avatar', scene)
  root.parent = player
  const pivot = (name: string, parent: TransformNode, y: number, z: number) => {
    const node = new TransformNode(name, scene)
    node.parent = parent
    node.position.set(0, y, z)
    return node
  }
  const body = pivot('duck body pivot', root, 0.73, 0)
  const shell = pivot('duck body', body, -0.73, 0)
  const neck = pivot('duck neck', shell, 1.08, -0.2)
  const eyes = pivot('duck eyes', neck, 0.28, -0.295)
  const material = paint('duck plumage', '#ffffff', 0.055)
  const parts: Mesh[] = []
  // Bake colour per vertex and merge in joint space before parenting.
  function part(hex: string, x: number, y: number, z: number, w: number, h: number, d: number) {
    const mesh = box('duck block', x, y, z, w, h, d, material)
    const colors = new Float32Array(mesh.getTotalVertices() * 4)
    const tint = color(hex)
    for (let i = 0; i < colors.length; i += 4) {
      tint.toArray(colors, i)
      colors[i + 3] = 1
    }
    mesh.setVerticesData(VertexBuffer.ColorKind, colors)
    parts.push(mesh)
    return mesh
  }
  function bind(joint: TransformNode) {
    const mesh = Mesh.MergeMeshes(parts, true)!
    mesh.name = joint.name + ' blocks'
    mesh.parent = joint
    mesh.isPickable = false
    parts.length = 0
  }
  const feathers = visitorColors?.[0] ?? '#fac455'
  const cream = visitorColors?.[1] ?? '#ffe2a1'
  const orange = '#e97a36'
  const ivory = '#fff4d6'
  const accent = ['#243854', '#b64539', '#244f68', '#23776f'][seed % 4]
  part(feathers, 0, 0.77, 0.047, 0.84, 0.72, 0.86)
  part(cream, 0, 0.75, -0.29, 0.62, 0.56, 0.34)
  part(feathers, 0, 0.88, 0.48, 0.38, 0.22, 0.34).rotation.x = -0.32
  for (const side of [-1, 1]) {
    const wing = part(cream, side * 0.44, 0.81, 0.05, 0.16, 0.38, 0.54)
    wing.rotation.set(-0.1, 0, side * 0.14)
  }
  if (visitorColors) {
    part(accent, 0, 1.04, -0.17, 0.74, 0.095, 0.64)
    part(accent, 0, 1.025, -0.49, 0.14, 0.15, 0.12)
    for (const side of [-1, 1]) part(accent, side * 0.09, 0.924, -0.47, 0.1, 0.21, 0.06).rotation.z = side * 0.44
  }
  bind(shell)
  if (!visitorColors) makeSling(scene, geometry, shell, true)

  part(feathers, 0, 0.23, 0, 0.62, 0.60, 0.58)
  part('#ae4d2c', 0, 0.05, -0.34, 0.30, 0.08, 0.26)
  part(orange, 0, 0.10, -0.37, 0.34, 0.10, 0.28)
  for (const side of [-1, 1]) part(orange, side * 0.24, 0.175, -0.296, 0.11, 0.052, 0.025)
  if (visitorColors) {
    part(accent, 0, 0.53, 0, 0.66, 0.11, 0.61)
    if (seed === 1) {
      part(accent, 0, 0.5, -0.34, 0.58, 0.06, 0.26)
      part(ivory, 0, 0.61, 0, 0.6, 0.12, 0.55)
    } else if (seed === 3) {
      part('#efb655', 0, 0.54, 0, 0.89, 0.06, 0.82)
      part('#ffd078', 0, 0.64, 0, 0.53, 0.15, 0.51)
      part(accent, 0, 0.6, 0, 0.56, 0.05, 0.54)
    } else {
      part(ivory, 0, 0.63, 0.02, 0.69, 0.12, 0.63)
      part(orange, 0, 0.73, 0.02, 0.15, 0.09, 0.15)
    }
  }
  bind(neck)
  for (const side of [-1, 1]) {
    part('#2d252e', side * 0.23, 0, 0, 0.082, 0.105, 0.036)
    part(ivory, side * 0.25, 0.025, -0.02, 0.026, 0.032, 0.022)
  }
  bind(eyes)
  const feet = [-1, 1].map(side => {
    const foot = pivot('duck foot pivot', root, 0, 0)
    foot.rotation.y = side * -0.15
    part(orange, 0, 0.305, 0.05, 0.092, 0.43, 0.092)
    part(orange, 0, 0.065, -0.055, 0.24, 0.13, 0.35)
    bind(foot)
    return foot
  })
  const rig = { body, neck, eyes, feet, seed }
  function walk(distance: number, moving: boolean, bounce = 0, seconds = 0, detail = false) {
    poseDuck(rig, distance, moving, bounce, seconds, detail)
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
