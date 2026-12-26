// One artist on the player's own body, in the clothes of an act, with limbs that follow what the act asks for.
import { Quaternion, Vector3 } from '@babylonjs/core/Maths/math.vector'
import type { Material } from '@babylonjs/core/Materials/material'
import type { AbstractMesh } from '@babylonjs/core/Meshes/abstractMesh'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import type { Scene } from '@babylonjs/core/scene'
import { customLook, type Appearance } from '../../../characterAppearance'
import { buildFittedAppearance } from '../../../fittedAppearance'
import type { makeGeometry } from '../../../geometry'
import type { Piece } from '../../../peopleShapes'
import { buildOf } from '../../../tunBuild'
import { loadTun, type TunRig } from '../../../tunModel'
import { poseTunSkin } from '../../../tunSkin.hot'
import { handOf, poseBody, size, turnBody, type Body, type Pose } from './performer.hot'

export type Performer = {
  root: TransformNode
  meshes: AbstractMesh[]
  /** The middle between both hands, seen from the feet, before the body is turned. */ hands: Vector3
  /** Limbs move towards the pose; `rate` is how quickly, 0 at once. */ pose(pose: Pose, seconds: number, rate?: number): void
  /** Puts the body in the hall: rolled in the plane of the picture, turned, and bent forward. */ turn(roll: number, yaw: number, bend?: number): void
  /** Where a hand is in the hall: 0 is the one on the right of someone who faces us. */ hand(i: 0 | 1, out: Vector3): void
  /** From the soles to the hip, in the hall. */ hip: number
  /** From the soles to a point this far over the middle of the head, in the hall. */ overHead(y: number): number
  mood(mood: 'normal' | 'fire' | 'miss'): void
  /** Bends the skin after everything stands where it should. */ settle(): void
  /** What rides on the body: the head, the chest and each hand. */ head: TransformNode
  /** The middle of the head, in the measures hats are cut in. */ peg: TransformNode
  torso: TransformNode
  dispose(): void
}
/** What is sewn onto the clothes of an act. Head pieces lie round the head's own middle; the body faces -z. */
export type Trimmings = { torso?: readonly Piece[]; head?: readonly Piece[]; cuffs?: readonly Piece[] }

export async function makePerformer(scene: Scene, geometry: ReturnType<typeof makeGeometry>, look: Appearance, trimmings: Trimmings = {}): Promise<Performer> {
  const known = new Set<Material>(scene.materials)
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
  const { torso: sewn = [], head = [], cuffs = [] } = trimmings, torso = skin.joints[1], cloth = geometry.paint('stage clothes', '#ffffff')
  const wear = (pieces: readonly Piece[], parent: TransformNode, y = 0, [w, h, d]: readonly number[] = [1, 1, 1]) => {
    if (!pieces.length) return
    const mesh = geometry.item('stage clothes', pieces, 0, y, 0, cloth)
    mesh.scaling.set(w, h, d)
    mesh.parent = parent
  }
  // The tall body has a broader chest; the big head is drawn round a middle above its joint.
  wear(sewn, torso, 0, tall ? [1.15, 1.2, 1.12] : undefined)
  const peg = new TransformNode('hat peg', scene)
  peg.parent = rig.head
  peg.position.y = headLift
  peg.scaling.setAll(headSize)
  wear(head, peg)
  for (const node of [rig.offLower!, rig.arm.lower]) wear(cuffs, node, -0.1 * (tall ? 1.3 : 1), tall ? [1.14, 1, 1.14] : undefined)

  const uppers = [rig.offArm, rig.arm.upper], shoulder = uppers.map((node) => node.position.clone())
  const body: Body = {
    root, uppers, shoulder, feet, head: rig.head, size, reach: -rig.arm.lower.position.y - rig.arm.hand.position.y,
    hipY: rig.legs[0].leg.position.y, legLength: skin.leg * 2,
    arms: [new Vector3(0.2, -1, 0), new Vector3(0.2, -1, 0)], ways: [new Vector3(), new Vector3()], hands: new Vector3(), headTurn: 0, headTilt: 0,
  }
  poseBody(body, stand, 1, 0)

  return {
    root, hands: body.hands, head: rig.head, peg, torso,
    meshes: root.getChildMeshes(),
    pose(pose, seconds, rate = 14) { poseBody(body, pose, seconds, rate) },
    turn(roll, yaw, bend = 0) { turnBody(root.rotationQuaternion!, roll, yaw, bend) },
    hand(i, out) { handOf(body, i, out) },
    hip: body.hipY * size,
    overHead: (y) => (rig.head.position.y + (headLift + y * headSize) * rig.head.scaling.y) * size,
    mood: rig.setMood,
    settle() { poseTunSkin(skin) },
    dispose() {
      const own = new Set<Material>()
      for (const mesh of root.getChildMeshes()) if (mesh.material && !known.has(mesh.material)) own.add(mesh.material)
      root.dispose()
      for (const material of own) material.dispose()
    },
  }
}
/** The measures the game's own fitted head is drawn with. */
const headLift = 0.2, headSize = 1.16
const stand: Pose = { arm: [0.2, -1, 0], foot: [0.08, 0, 0], head: [0, 0] }
