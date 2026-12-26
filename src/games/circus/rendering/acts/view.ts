// What every act on the stage has in common, and the clothes of the first night.
import type { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import { Mesh } from '@babylonjs/core/Meshes/mesh'
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData'
import { cuts, solid } from '../../../../blockShapes'
import { customLook, type Appearance } from '../../../../characterAppearance'
import { coral, cream, gold, sheet } from '../../../../circusShapes'
import { eggData, placed } from '../../../../roundShapes'
import { movedPieces, type Piece } from '../../../../peopleShapes'
import { cutData } from '../../../../squareShapes'
import type { Show } from '../../gameplay/show'
import type { ActId } from '../../save/circusSave'
import type { ColoredShape, Props } from '../models'
import { makePerformer, type Performer, type Trimmings } from '../performer'
import { teal } from '../props'
import { capTop } from './sizes'
import type { Stage } from '../stage'

export type ActView = {
  who: Performer
  root: TransformNode
  hues: readonly string[]
  /** Metres it needs from side to side: a narrow act is seen from nearer by. */ width: number
  /** Places everything from the rules' own numbers. */ draw(show: Show, seconds: number): void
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

/** A round button or a nose, smooth from every side. */
const pebble = (hex: string, x: number, y: number, z: number, w: number, h: number, d: number): Piece => ({ hex, shape: placed(eggData(w, h, d, 20), x, y, z) })

// --- Clothes. The body faces -z; pieces of the chest lie round its joint, those of the head round its middle. ---
const block = cuts.block
const star = (r: number): [number, number][] => Array.from({ length: 10 }, (_, i) => { const a = Math.PI / 2 + i / 10 * Math.PI * 2, k = i % 2 ? r * 0.48 : r; return [Math.cos(a) * k, Math.sin(a) * k] })
const front = (piece: Piece, x: number, y: number, z: number) => movedPieces([piece], x, y, z, [0, Math.PI, 0])
const belt = (hex: string) => solid(hex, block, [[-0.026, 0.412, 0.304], [0.034, 0.408, 0.3]], block.body, [0.01, 0.01])
/** Two braces over the shoulders, down to the belt in front and behind: height and depth from the belt to the shoulder. */
const over: readonly (readonly [y: number, z: number])[] = [[0.01, -0.147], [0.22, -0.145], [0.36, -0.139], [0.42, -0.122], [0.456, -0.07], [0.466, 0]]
const braces = (hex: string): Piece[] => ([-1, 1] as const).map((s) => sheet(hex, (u, v) => {
  const at = (1 - Math.abs(v - 0.5) * 2) * (over.length - 1), i = Math.min(over.length - 2, Math.floor(at)), t = at - i, [y0, z0] = over[i], [y1, z1] = over[i + 1]
  return [s * (0.112 - 0.0024 * at) + (0.5 - u) * 0.04, y0 + (y1 - y0) * t, (z0 + (z1 - z0) * t) * (v > 0.5 ? -1 : 1)]
}, 2, 30, 0.012))
const cuff = (hex: string, wide: number, high = 0.028) => solid(hex, block, [[-high, 0.118 * wide, 0.122 * wide], [high, 0.118 * wide, 0.122 * wide]], block.limb, [0.008, 0.008])
const bow = (hex: string, y: number, z: number, k = 1): Piece[] => [
  ...([-1, 1] as const).map((s) => solid(hex, block, [[y - 0.036 * k, 0.05 * k, 0.03, s * 0.05 * k, z], [y + 0.036 * k, 0.05 * k, 0.03, s * 0.05 * k, z]], 0.012, [0.008, 0.008])),
  solid(hex, block, [[y - 0.02 * k, 0.034 * k, 0.042, 0, z - 0.004], [y + 0.02 * k, 0.034 * k, 0.042, 0, z - 0.004]], 0.01, [0.006, 0.006]),
]

export const bowlerHat = (): Piece[] => [
  solid(teal, block, [[0.15, 0.62, 0.6], [0.178, 0.62, 0.6]], 0.2, [0.012, 0.012]),
  solid(teal, block, [[0.165, 0.5, 0.48], [0.3, 0.492, 0.472], [0.4, 0.42, 0.4]], 0.075, [0.01, 0.07]),
  solid(coral, block, [[0.178, 0.51, 0.49], [0.226, 0.508, 0.488]], 0.08, [0.006, 0.006]),
  ...front({ hex: gold, shape: cutData(star(0.05), 0.02, 0.006) }, 0.14, 0.25, -0.25),
]
/** The flat cap the plates stand on. */
const flatCap = (): Piece[] => [
  solid(coral, block, [[0.13, 0.5, 0.48], [0.29, 0.5, 0.48], [capTop - 0.004, 0.44, 0.42]], 0.07, [0.012, 0.04]),
  solid(cream, block, [[0.122, 0.51, 0.49], [0.165, 0.51, 0.49]], 0.075, [0.006, 0.006]),
  solid(coral, block, [[0.13, 0.36, 0.2, 0, -0.27], [0.152, 0.36, 0.2, 0, -0.262]], 0.08, [0.008, 0.008]),
]

type Costume = { look: Partial<Record<keyof Appearance, unknown>>; trimmings: Trimmings; /** Covers the crown of the head. */ hat?: boolean }
export const costumes: Record<ActId, Costume> = {
  juggling: {
    look: { top: 'long-sleeve', topColor: '#f2c14e', trimColor: coral, bottom: 'trousers', bottomColor: teal, shoes: 'sneakers', shoeColor: coral },
    hat: true,
    trimmings: {
      torso: [
        belt(coral),
        ...[0.09, 0.2, 0.31].map((y) => pebble(coral, 0, y, -0.146, 0.062, 0.062, 0.04)),
        // A big soft ruffle in two rounds.
        solid(cream, block, [[0.43, 0.38, 0.35], [0.462, 0.38, 0.35]], 0.1, [0.013, 0.013]),
        solid(coral, block, [[0.458, 0.31, 0.29], [0.488, 0.31, 0.29]], 0.09, [0.012, 0.012]),
      ],
      head: [pebble('#e2442f', 0, -0.034, -0.222, 0.086, 0.086, 0.08)],
      cuffs: [cuff(cream, 1.12)],
    },
  },
  plates: {
    look: { top: 'striped-tee', topColor: cream, trimColor: coral, bottom: 'sports-shorts', bottomColor: '#3d4a7c', shoes: 'sneakers', shoeColor: cream },
    hat: true,
    trimmings: {
      torso: [
        belt(gold), ...bow(gold, 0.4, -0.15, 1.05), ...braces('#3d4a7c'),
      ],
      head: flatCap(),
      cuffs: [cuff(coral, 1)],
    },
  },
  chairs: {
    look: { top: 'long-sleeve', topColor: '#7a3b6d', trimColor: gold, bottom: 'trousers', bottomColor: '#33284f', shoes: 'sneakers', shoeColor: '#33284f' },
    trimmings: {
      torso: [
        solid(cream, block, [[0.04, 0.12, 0.02, 0, -0.142], [0.36, 0.17, 0.02, 0, -0.138], [0.42, 0.14, 0.02, 0, -0.122]], 0.008, [0.006, 0.006]),
        ...bow(coral, 0.4, -0.15, 1.05),
        ...[0.11, 0.22].map((y) => pebble(gold, 0, y, -0.154, 0.03, 0.03, 0.02)),
        ...([-1, 1] as const).flatMap((s) => [
          solid(gold, block, [[0.04, 0.018, 0.02, s * 0.07, -0.145], [0.36, 0.018, 0.02, s * 0.095, -0.141], [0.42, 0.018, 0.02, s * 0.08, -0.125]], 0.006, [0.004, 0.004]),
          // The two tails of the coat.
          solid('#7a3b6d', block, [[-0.3, 0.09, 0.03, s * 0.09, 0.18], [-0.12, 0.14, 0.034, s * 0.09, 0.168], [0.05, 0.17, 0.034, s * 0.09, 0.145]], 0.012, [0.014, 0.004]),
        ]),
      ],
      cuffs: [cuff(gold, 1)],
    },
  },
}

/** Hair that would stand out through a hat is worn flat under it. */
const underHat: Record<string, string> = { spiky: 'short', 'short-curly': 'short', 'long-curly': 'long', bun: 'ponytail' }

/** The player's own face, hair, skin and build in the clothes of an act. Stage clothes have their own colours, outside the wardrobe's palette. */
export function dressed({ stage, look }: Pick<Backstage, 'stage' | 'look'>, id: ActId): Promise<Performer> {
  const own = customLook(look), { look: clothes, trimmings } = costumes[id], hair = costumes[id].hat ? underHat[own.hair] ?? own.hair : own.hair
  return makePerformer(stage.scene, stage.geometry, { ...own, ...clothes, hair, original: false, dress: 'none', headwear: 'none', hairAccessory: 'none', backpack: false } as Appearance, trimmings)
}
