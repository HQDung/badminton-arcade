// What every act on the stage has in common.
import type { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import { Mesh } from '@babylonjs/core/Meshes/mesh'
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData'
import type { Appearance } from '../../../../characterAppearance'
import type { Show } from '../../gameplay/show'
import type { ActId } from '../../save/circusSave'
import type { ColoredShape, Props } from '../models'
import { makePerformer, type Performer } from '../performer'
import type { Stage } from '../stage'
import { belt, costumes, cuff, inCostume } from './costumes'

export type ActView = {
  who: Performer
  root: TransformNode
  hues: readonly string[]
  /** The colour of the house, as red, green and blue; without it the house is warm. */ tint?: readonly [number, number, number]
  /** Metres it needs from side to side: a narrow act is seen from nearer by. */ width: number
  /** Metres it is seen lower than usual, for an act that stands on the very sand. */ lower?: number
  /** Metres from the middle to where the rules count 1, for an act whose things are touched where they are seen. */ half?: number
  /** The height that counts as 0 up and down, in metres, for an act that is led in all ways. */ middle?: number
  /** The thing to touch now, in metres, for the hand that shows it. */ points?(show: Show): readonly [number, number, number] | null
  /** Places everything from the rules' own numbers. */ draw(show: Show, seconds: number): void
  /** The act that is on right now, for a view that shows several. */ inside?(show: Show): { id: ActId; view: ActView; show: Show }
  /** Makes ready to begin from the start. */ rewind?(): Promise<void>
  dispose(): void
}
export type Backstage = { stage: Stage; props: Props; look: Appearance; /** Whatever carries its colours in its corners. */ white: StandardMaterial }

export function layShape(stage: Stage, name: string, { positions, normals, colors, indices }: ColoredShape, parent: TransformNode, white: StandardMaterial): Mesh {
  const mesh = new Mesh(name, stage.scene), data = new VertexData()
  Object.assign(data, { positions, normals, colors, indices })
  data.applyToMesh(mesh)
  mesh.hasVertexAlpha = false
  mesh.isPickable = false
  mesh.material = white
  mesh.parent = parent
  return mesh
}

/** The node everything of an act hangs on, so that it goes away in one piece. */
export function actRoot(stage: Stage): TransformNode {
  const root = new TransformNode('act', stage.scene)
  root.parent = stage.inside
  return root
}

/** The player's own face, hair, skin and build in the clothes of an act. Stage clothes have their own colours, outside the wardrobe's palette. */
export function dressed({ stage, look }: Pick<Backstage, 'stage' | 'look'>, id: ActId): Promise<Performer> {
  return makePerformer(stage.scene, stage.geometry, inCostume(look, id), costumes[id].trimmings)
}

/** Whoever works with the player: the same person in every act, in colours of the act's own. */
export function partner({ stage }: Pick<Backstage, 'stage'>, top: string, bottom: string): Promise<Performer> {
  return makePerformer(stage.scene, stage.geometry, {
    version: 1, original: false, gender: 'female', build: 'classic', eyes: 'happy', mouth: 'smile', eyebrows: 'soft', hair: 'bun', top: 'camisole', bottom: 'leggings', shoes: 'strap-flats', eyewear: 'none', headwear: 'none', dress: 'none', hairAccessory: 'none',
    skin: '#e4a67c', hairColor: '#403033', eyeColor: '#36252d', topColor: top, trimColor: '#ffe3b0', dressColor: top, dressTrimColor: '#ffe3b0', bottomColor: bottom, shoeColor: '#ffe3b0', freckles: false, moustache: false, beard: false, backpack: false,
  } as unknown as Appearance, { torso: [belt('#ffe3b0')], cuffs: [cuff('#ffe3b0', 0.94)] })
}
