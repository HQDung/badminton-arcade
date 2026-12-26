// One acrobat on the player's own body, in a costume, with limbs that follow what the act asks for.
import { Quaternion, Vector3 } from '@babylonjs/core/Maths/math.vector'
import type { AbstractMesh } from '@babylonjs/core/Meshes/abstractMesh'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import type { Scene } from '@babylonjs/core/scene'
import { cuts, solid } from '../../../../src/blockShapes'
import { customLook, type Appearance } from '../../../../src/characterAppearance'
import { buildFittedAppearance } from '../../../../src/fittedAppearance'
import type { makeGeometry } from '../../../../src/geometry'
import { movedPieces, type Piece } from '../../../../src/peopleShapes'
import { cutData } from '../../../../src/squareShapes'
import { buildOf } from '../../../../src/tunBuild'
import { loadTun, type TunRig } from '../../../../src/tunModel'
import { poseTunSkin } from '../../../../src/tunSkin.hot'
import { gold } from './kit'

/** Where the limbs should be, in the body's own space: it faces -z, its feet stand on y = 0. */
export type Pose = {
  /** The way each arm points: out to its side, up, and ahead. */ arm: readonly [number, number, number]
  /** The other arm, when it does something else. */ other?: readonly [number, number, number]
  /** Each foot: how far apart, how high, how far ahead. */ foot: readonly [number, number, number]
  /** The second foot, when the legs are split. */ foot2?: readonly [number, number, number]
  /** The head: turned aside, and tilted back. */ head: readonly [number, number]
}
/** The acrobats are a little larger than everyone else, so that they carry on a small screen. */
export const size = 1.32
export type Performer = {
  root: TransformNode
  meshes: AbstractMesh[]
  /** The middle between both hands, seen from the feet, before the body is turned. */ hands: Vector3
  /** Limbs move towards the pose; `rate` is how quickly, 0 at once. */ pose(pose: Pose, seconds: number, rate?: number): void
  /** Puts the body in the hall: rolled in the plane of the swing, turned, and bent forward. */ turn(roll: number, yaw: number, bend?: number): void
  mood(mood: 'normal' | 'fire' | 'miss'): void
  /** Bends the skin after everything stands where it should. */ settle(): void
}

type Spot = readonly [number, number]
const star = (r: number): Spot[] => Array.from({ length: 10 }, (_, i): Spot => { const a = Math.PI / 2 + i / 10 * Math.PI * 2, k = i % 2 ? r * 0.48 : r; return [Math.cos(a) * k, Math.sin(a) * k] })
function costume(rig: TunRig, tall: boolean, trim: string) {
  const wide = tall ? 1.15 : 1
  const belt: Piece[] = [solid(trim, cuts.block, [[-0.03, 0.392 * wide, 0.268 * wide], [0.03, 0.388 * wide, 0.264 * wide]], cuts.block.body, [0.01, 0.01])]
  const chest: Piece[] = [
    ...movedPieces([{ hex: trim, shape: cutData(star(0.066), 0.02, 0.006) }], 0, 0.17, -0.128 * wide, [0, Math.PI, 0]),
    ...([-1, 1] as const).flatMap((s) => movedPieces([{ hex: '#fff6e0', shape: cutData(star(0.026), 0.016, 0.005) }], s * 0.092, 0.115, -0.13 * wide, [0, Math.PI, 0])),
  ]
  const cuff: Piece[] = [solid(trim, cuts.block, [[-0.028, 0.118 * wide, 0.122 * wide], [0.028, 0.118 * wide, 0.122 * wide]], cuts.block.limb, [0.008, 0.008])]
  return { belt, chest, cuff, torso: rig.skin!.joints[1], lower: [rig.offLower!, rig.arm.lower] }
}

export async function makePerformer(scene: Scene, geometry: ReturnType<typeof makeGeometry>, look: Appearance, trim = gold): Promise<Performer> {
  const root = new TransformNode('acrobat', scene)
  root.rotationQuaternion = Quaternion.Identity()
  root.scaling.setAll(size)
  const rig = await new Promise<TunRig>((done, fail) => {
    loadTun(scene, { awaitModel() {}, mountTun: done }, () => {}).catch(fail)
  })
  const skin = rig.skin!, a = customLook(look), tall = a.build === 'tall'
  const parts = [rig.body, skin.root].map((node) => { let top: TransformNode = node; while (top.parent) top = top.parent as TransformNode; return top })
  for (const part of new Set(parts)) part.parent = root
  buildOf(rig)(a.build)
  const feet = [-1, 1].map((s) => {
    const foot = new TransformNode('acrobat foot', scene)
    foot.parent = root; foot.position.set(s * 0.08, 0, 0); foot.rotationQuaternion = Quaternion.Identity()
    return foot
  })
  skin.shoes = feet
  const chain = new Set<TransformNode>(), climb = (node: TransformNode | null) => { if (!node || chain.has(node)) return; climb(node.parent as TransformNode | null); chain.add(node) }
  for (const node of [...skin.joints, ...feet]) climb(node)
  skin.chain = [...chain]
  buildFittedAppearance(scene, geometry, a, rig)
  const { belt, chest, cuff, torso, lower } = costume(rig, tall, trim), cloth = geometry.paint('acrobat jersey', '#ffffff')
  const wear = (pieces: readonly Piece[], parent: TransformNode, y: number) => { const mesh = geometry.item('acrobat jersey', pieces, 0, y, 0, cloth); mesh.parent = parent; return mesh }
  wear(belt, torso, -0.012); wear(chest, torso, 0)
  for (const node of lower) wear(cuff, node, -0.1 * (tall ? 1.3 : 1))

  const uppers = [rig.offArm, rig.arm.upper], shoulder = uppers.map((node) => node.position.clone())
  const reach = -rig.arm.lower.position.y - rig.arm.hand.position.y
  const legLength = skin.leg * 2, hipY = rig.legs[0].leg.position.y
  const arms = [new Vector3(0.2, -1, 0), new Vector3(0.2, -1, 0)], ways = [new Vector3(), new Vector3()], hands = new Vector3()
  const down = new Vector3(0, -1, 0), want = new Vector3(), knee = new Quaternion()
  const [low, high] = [new Quaternion(), new Quaternion()]
  let headTurn = 0, headTilt = 0

  function pose({ arm, other = arm, foot, foot2 = foot, head }: Pose, seconds: number, rate = 14) {
    const k = rate === 0 ? 1 : 1 - Math.exp(-seconds * rate)
    for (let i = 0; i < 2; i++) {
      const side = i ? 1 : -1, [out, up, ahead] = i ? arm : other
      want.set(out * side, up, -ahead).normalize()
      Vector3.LerpToRef(arms[i], want.set(want.x * side, want.y, want.z), k, arms[i])
      ways[i].set(arms[i].x * side, arms[i].y, arms[i].z).normalize()
      Quaternion.FromUnitVectorsToRef(down, ways[i], uppers[i].rotationQuaternion!)
      const [wide, high1, far] = i ? foot : foot2
      want.set(side * wide, hipY - legLength - 0.08 + high1, -far)
      Vector3.LerpToRef(feet[i].position, want, k, feet[i].position)
      // The shoe follows the shin.
      const bent = Math.atan2(feet[i].position.z, Math.max(0.12, hipY - feet[i].position.y - 0.08))
      Quaternion.RotationAxisToRef(Vector3.RightReadOnly, -bent * 0.9, knee)
      feet[i].rotationQuaternion!.copyFrom(knee)
    }
    headTurn += (head[0] - headTurn) * k
    headTilt += (head[1] - headTilt) * k
    rig.head.rotation.set(headTilt, headTurn, 0)
    hands.setAll(0)
    for (let i = 0; i < 2; i++) hands.addInPlace(shoulder[i]).addInPlaceFromFloats(ways[i].x * reach, ways[i].y * reach, ways[i].z * reach)
    hands.scaleInPlace(0.5 * size)
  }
  pose({ arm: [0.2, -1, 0], foot: [0.08, 0, 0], head: [0, 0] }, 1, 0)

  return {
    root, hands, pose,
    meshes: root.getChildMeshes(),
    turn(roll, yaw, bend = 0) {
      Quaternion.RotationAxisToRef(Vector3.LeftHandedForwardReadOnly, roll, low)
      Quaternion.RotationYawPitchRollToRef(yaw, bend, 0, high)
      low.multiplyToRef(high, root.rotationQuaternion!)
    },
    mood: rig.setMood,
    settle() { poseTunSkin(skin) },
  }
}
