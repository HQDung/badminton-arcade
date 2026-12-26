// Sews the trimmings of a costume onto the player's own body, in the ring and in the city alike.
import { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import type { Scene } from '@babylonjs/core/scene'
import type { makeGeometry } from '../../../geometry'
import type { Piece } from '../../../peopleShapes'
import type { TunRig } from '../../../tunModel'

/** What is sewn onto the clothes of an act. Head pieces lie round the head's own middle; the body faces -z. */
export type Trimmings = { torso?: readonly Piece[]; head?: readonly Piece[]; cuffs?: readonly Piece[] }
/** The measures the game's own fitted head is drawn with. */
export const headLift = 0.2, headSize = 1.16

export function sew(scene: Scene, geometry: ReturnType<typeof makeGeometry>, rig: TunRig, tall: boolean, { torso = [], head = [], cuffs = [] }: Trimmings) {
  // The word people in its name lights the cloth from the viewer's side, as the body under it (src/flatTone.ts).
  const cloth = geometry.paint('people in stage clothes', '#ffffff'), peg = new TransformNode('hat peg', scene), nodes: TransformNode[] = [peg]
  const wear = (pieces: readonly Piece[], parent: TransformNode, y = 0, [w, h, d]: readonly number[] = [1, 1, 1]) => {
    if (!pieces.length) return
    const mesh = geometry.item('stage clothes', pieces, 0, y, 0, cloth)
    mesh.scaling.set(w, h, d)
    mesh.parent = parent
    mesh.isPickable = false
    nodes.push(mesh)
  }
  // The tall body has a broader chest; the big head is drawn round a middle above its joint.
  wear(torso, rig.skin!.joints[1], 0, tall ? [1.15, 1.2, 1.12] : undefined)
  peg.parent = rig.head
  peg.position.y = headLift
  peg.scaling.setAll(headSize)
  wear(head, peg)
  for (const node of [rig.offLower!, rig.arm.lower]) wear(cuffs, node, -0.1 * (tall ? 1.3 : 1), tall ? [1.14, 1, 1.14] : undefined)
  return {
    peg,
    dispose() { for (const node of nodes) node.dispose(); cloth.dispose() },
  }
}
