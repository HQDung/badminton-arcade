// Moves the limbs of an artist towards a pose, in every frame. Nothing is made here.
import { Quaternion, Vector3 } from '@babylonjs/core/Maths/math.vector'
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode'

/** Where the limbs should be, in the body's own space: it faces -z, its feet stand on y = 0. */
export type Pose = {
  /** The way each arm points: out to its side, up, and ahead. */ arm: readonly [number, number, number]
  /** The other arm, when it does something else. */ other?: readonly [number, number, number]
  /** Each foot: how far apart, how high, how far ahead. */ foot: readonly [number, number, number]
  /** The second foot, when the legs are split. */ foot2?: readonly [number, number, number]
  /** The head: turned aside, and tilted back. */ head: readonly [number, number]
}
/** The artists are a little larger than everyone else, so that they carry on a small screen. */
export const size = 1.32
export type Body = {
  root: TransformNode
  uppers: TransformNode[]
  shoulder: Vector3[]
  feet: TransformNode[]
  head: TransformNode
  size: number
  reach: number
  hipY: number
  legLength: number
  arms: Vector3[]
  ways: Vector3[]
  hands: Vector3
  headTurn: number
  headTilt: number
}
const down = new Vector3(0, -1, 0), want = new Vector3(), low = new Quaternion(), high = new Quaternion()

export function poseBody(b: Body, pose: Pose, seconds: number, rate: number) {
  const k = rate === 0 ? 1 : 1 - Math.exp(-seconds * rate), { arms, ways, feet, hands } = b
  for (let i = 0; i < 2; i++) {
    const side = i ? 1 : -1, arm = i ? pose.arm : pose.other ?? pose.arm, foot = i ? pose.foot : pose.foot2 ?? pose.foot
    want.set(arm[0] * side, arm[1], -arm[2]).normalize()
    want.x *= side
    Vector3.LerpToRef(arms[i], want, k, arms[i])
    ways[i].set(arms[i].x * side, arms[i].y, arms[i].z).normalize()
    Quaternion.FromUnitVectorsToRef(down, ways[i], b.uppers[i].rotationQuaternion!)
    want.set(side * foot[0], b.hipY - b.legLength - 0.08 + foot[1], -foot[2])
    Vector3.LerpToRef(feet[i].position, want, k, feet[i].position)
    // The shoe follows the shin.
    const bent = Math.atan2(feet[i].position.z, Math.max(0.12, b.hipY - feet[i].position.y - 0.08))
    Quaternion.RotationAxisToRef(Vector3.RightReadOnly, -bent * 0.9, feet[i].rotationQuaternion!)
  }
  b.headTurn += (pose.head[0] - b.headTurn) * k
  b.headTilt += (pose.head[1] - b.headTilt) * k
  b.head.rotation.set(b.headTilt, b.headTurn, 0)
  hands.setAll(0)
  for (let i = 0; i < 2; i++) hands.addInPlace(b.shoulder[i]).addInPlaceFromFloats(ways[i].x * b.reach, ways[i].y * b.reach, ways[i].z * b.reach)
  hands.scaleInPlace(0.5 * b.size)
}

/** Where a hand is in the hall: 0 is the one on the right of someone who faces us. */
export function handOf(b: Body, i: number, out: Vector3) {
  out.copyFrom(b.ways[i]).scaleInPlace(b.reach).addInPlace(b.shoulder[i]).scaleInPlace(b.size)
  out.rotateByQuaternionToRef(b.root.rotationQuaternion!, out)
  out.addInPlace(b.root.position)
}

export function turnBody(out: Quaternion, roll: number, yaw: number, bend: number) {
  Quaternion.RotationAxisToRef(Vector3.LeftHandedForwardReadOnly, roll, low)
  Quaternion.RotationYawPitchRollToRef(yaw, bend, 0, high)
  low.multiplyToRef(high, out)
}
