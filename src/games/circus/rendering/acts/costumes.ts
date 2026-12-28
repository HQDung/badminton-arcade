// The clothes of every act, worn in the ring and, once they are earned, in the city as well.
import { cuts, solid } from '../../../../blockShapes'
import { customLook, type Appearance } from '../../../../characterAppearance'
import { coral, cream, gold, sheet } from '../../../../circusShapes'
import { eggData, placed, ringData } from '../../../../roundShapes'
import { bar } from '../../../../itemShapes'
import { movedPieces, type Piece } from '../../../../peopleShapes'
import { cutData } from '../../../../squareShapes'
import type { ActId } from '../../save/circusSave'
import type { Trimmings } from '../sewn'
import { rainbow, teal } from '../props'
import { capTop } from './sizes'

/** A round button or a nose, smooth from every side. */
const pebble = (hex: string, x: number, y: number, z: number, w: number, h: number, d: number): Piece => ({ hex, shape: placed(eggData(w, h, d, 20), x, y, z) })

// --- Clothes. The body faces -z; pieces of the chest lie round its joint, those of the head round its middle. ---
const block = cuts.block
const star = (r: number): [number, number][] => Array.from({ length: 10 }, (_, i) => { const a = Math.PI / 2 + i / 10 * Math.PI * 2, k = i % 2 ? r * 0.48 : r; return [Math.cos(a) * k, Math.sin(a) * k] })
const front = (piece: Piece, x: number, y: number, z: number) => movedPieces([piece], x, y, z, [0, Math.PI, 0])
export const belt = (hex: string) => solid(hex, block, [[-0.026, 0.412, 0.304], [0.034, 0.408, 0.3]], block.body, [0.01, 0.01])
/** Two braces over the shoulders, down to the belt in front and behind: height and depth from the belt to the shoulder. */
const over: readonly (readonly [y: number, z: number])[] = [[0.01, -0.147], [0.22, -0.145], [0.36, -0.139], [0.42, -0.122], [0.456, -0.07], [0.466, 0]]
const braces = (hex: string): Piece[] => ([-1, 1] as const).map((s) => sheet(hex, (u, v) => {
  const at = (1 - Math.abs(v - 0.5) * 2) * (over.length - 1), i = Math.min(over.length - 2, Math.floor(at)), t = at - i, [y0, z0] = over[i], [y1, z1] = over[i + 1]
  return [s * (0.112 - 0.0024 * at) + (0.5 - u) * 0.04, y0 + (y1 - y0) * t, (z0 + (z1 - z0) * t) * (v > 0.5 ? -1 : 1)]
}, 2, 30, 0.012))
export const cuff = (hex: string, wide: number, high = 0.028) => solid(hex, block, [[-high, 0.118 * wide, 0.122 * wide], [high, 0.118 * wide, 0.122 * wide]], block.limb, [0.008, 0.008])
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

/** A round box of a cap, worn a little to the back. */
export const boxCap = (): Piece[] => [
  solid('#4f7fd0', block, [[0.17, 0.4, 0.38, 0, 0.03], [0.3, 0.41, 0.39, 0, 0.035]], 0.07, [0.012, 0.03]),
  solid(gold, block, [[0.166, 0.412, 0.392, 0, 0.03], [0.2, 0.412, 0.392, 0, 0.031]], 0.072, [0.006, 0.006]),
  pebble(coral, 0, 0.318, 0.035, 0.07, 0.05, 0.07),
]
/** A round helmet with a stripe over it and a visor pushed up. */
export const helmet = (): Piece[] => [
  solid('#e0584d', block, [[0.02, 0.6, 0.42, 0, 0.09], [0.13, 0.62, 0.6, 0, 0.005], [0.29, 0.6, 0.58, 0, 0.005], [0.41, 0.44, 0.42, 0, 0.005]], 0.12, [0.012, 0.06]),
  solid(cream, block, [[0.13, 0.13, 0.62, 0, 0.005], [0.29, 0.13, 0.6, 0, 0.005], [0.422, 0.12, 0.43, 0, 0.005]], 0.03, [0.01, 0.03]),
  solid('#33303d', block, [[0.15, 0.5, 0.05, 0, -0.31], [0.24, 0.48, 0.05, 0, -0.3]], 0.024, [0.012, 0.012]),
]
/** A fire helmet: a wide brim that is longer behind, a comb over the crown and a badge. */
export const fireHelmet = (): Piece[] => [
  solid('#e0584d', block, [[0.13, 0.66, 0.74, 0, 0.05], [0.16, 0.66, 0.74, 0, 0.05]], 0.24, [0.012, 0.012]),
  solid('#e0584d', block, [[0.15, 0.56, 0.54], [0.29, 0.54, 0.52], [0.4, 0.4, 0.38]], 0.12, [0.01, 0.06]),
  solid(gold, block, [[0.16, 0.09, 0.57], [0.3, 0.08, 0.55], [0.425, 0.07, 0.4]], 0.02, [0.01, 0.02]),
  solid(gold, block, [[0.17, 0.2, 0.03, 0, -0.285], [0.33, 0.16, 0.03, 0, -0.27]], 0.012, [0.01, 0.01]), pebble('#ffffff', 0, 0.25, -0.297, 0.08, 0.08, 0.03),
]
/** A smooth helmet with goggles pushed up. */
export const crashHelmet = (): Piece[] => [
  solid('#4f7fd0', block, [[0.02, 0.6, 0.4, 0, 0.1], [0.12, 0.62, 0.6, 0, 0.005], [0.29, 0.6, 0.58, 0, 0.005], [0.41, 0.44, 0.42, 0, 0.005]], 0.14, [0.012, 0.07]),
  solid(gold, block, [[0.13, 0.635, 0.615, 0, 0.005], [0.17, 0.634, 0.614, 0, 0.005]], 0.14, [0.01, 0.01]),
  ...([-1, 1] as const).flatMap((s) => [pebble('#33303d', s * 0.13, 0.235, -0.3, 0.22, 0.17, 0.08), pebble('#bfe6f2', s * 0.13, 0.235, -0.328, 0.16, 0.115, 0.05)]),
]
/** A tall hat for the grand show, gold with a band. */
export const tallHat = (): Piece[] => [
  solid(gold, block, [[0.15, 0.66, 0.64], [0.178, 0.66, 0.64]], 0.24, [0.012, 0.012]),
  solid(gold, block, [[0.165, 0.46, 0.44], [0.4, 0.45, 0.43], [0.56, 0.49, 0.47]], 0.13, [0.01, 0.03]),
  solid(coral, block, [[0.178, 0.472, 0.452], [0.25, 0.47, 0.45]], 0.135, [0.006, 0.006]),
  ...front({ hex: '#ffffff', shape: cutData(star(0.07), 0.02, 0.006) }, 0.1, 0.27, -0.235),
]
/** A turban wound in three folds, with a jewel and a feather. */
export const turban = (): Piece[] => [
  solid('#f6ead2', block, [[0.08, 0.6, 0.57], [0.17, 0.62, 0.59]], 0.16, [0.03, 0.03]),
  solid('#e8d6f0', block, [[0.16, 0.58, 0.55], [0.26, 0.58, 0.55]], 0.16, [0.03, 0.03]),
  solid('#f6ead2', block, [[0.25, 0.48, 0.46], [0.35, 0.42, 0.4]], 0.14, [0.03, 0.05]),
  pebble(gold, 0, 0.19, -0.29, 0.13, 0.13, 0.06), pebble('#5fe0d0', 0, 0.19, -0.318, 0.08, 0.08, 0.04),
  sheet('#ff7fa8', (u, v) => [(u - 0.5) * 0.12 * Math.sin(0.35 + v * 2.6), 0.24 + v * 0.3, -0.29 + v * v * 0.1], 3, 8, 0.014),
]
/** Two long ears on a band. */
export const bunnyEars = (): Piece[] => [
  solid('#f6f2ea', block, [[0.31, 0.52, 0.11], [0.375, 0.48, 0.1]], 0.045, [0.01, 0.01]),
  ...([-1, 1] as const).flatMap((s) => [
    bar('#f6f2ea', [[s * 0.11, 0.39, 0, 0.04, 0.03], [s * 0.15, 0.55, 0, 0.065, 0.034], [s * 0.18, 0.7, 0, 0.024, 0.018]], { sides: 14, ends: 0.9 }),
    bar('#f29ab0', [[s * 0.118, 0.44, -0.033, 0.018, 0.006], [s * 0.15, 0.55, -0.034, 0.034, 0.007], [s * 0.173, 0.66, -0.02, 0.012, 0.006]], { sides: 12, ends: 0.9 }),
  ]),
]
/** A band with the two little horns of a giraffe. */
export const giraffeHorns = (): Piece[] => [
  solid('#f2bc45', block, [[0.31, 0.52, 0.15], [0.38, 0.48, 0.13]], 0.055, [0.01, 0.01]),
  ...([-1, 1] as const).flatMap((s) => [bar('#f2bc45', [[s * 0.1, 0.4, 0, 0.028], [s * 0.125, 0.56, 0, 0.024]], { sides: 12, ends: 0.3 }), pebble('#8a5a2c', s * 0.128, 0.575, 0, 0.085, 0.075, 0.085)]),
]
/** Two round black ears on a band. */
export const pandaEars = (): Piece[] => [
  solid('#f6f2ea', block, [[0.31, 0.52, 0.11], [0.375, 0.48, 0.1]], 0.045, [0.01, 0.01]),
  ...([-1, 1] as const).map((s) => pebble('#2b2530', s * 0.18, 0.43, 0, 0.19, 0.18, 0.1)),
]
/** A pointed hat with a bobble on it. */
export const partyHat = (): Piece[] => [
  solid('#e0669c', block, [[0.15, 0.5, 0.48], [0.4, 0.29, 0.28], [0.64, 0.07, 0.07]], 0.12, [0.012, 0.02]), solid(cream, block, [[0.142, 0.53, 0.51], [0.19, 0.51, 0.49]], 0.13, [0.01, 0.01]),
  ...([[-0.1, 0.27, -0.2], [0.09, 0.33, -0.17], [-0.02, 0.44, -0.125]] as const).map(([x, y, z]) => pebble('#ffd45c', x, y, z, 0.07, 0.07, 0.04)), pebble(cream, 0, 0.66, 0, 0.15, 0.15, 0.15),
]
/** A rider's cap with a peak, in two colours. */
export const jockeyCap = (): Piece[] => [
  solid('#3f9f78', block, [[0.13, 0.6, 0.58, 0, 0.01], [0.28, 0.58, 0.56, 0, 0.01], [0.39, 0.4, 0.38, 0, 0.01]], 0.13, [0.012, 0.06]), solid('#ffd45c', block, [[0.14, 0.14, 0.6, 0, 0.01], [0.29, 0.14, 0.58, 0, 0.01], [0.402, 0.12, 0.39, 0, 0.01]], 0.03, [0.01, 0.03]),
  solid('#ffd45c', block, [[0.13, 0.42, 0.22, 0, -0.34], [0.155, 0.42, 0.22, 0, -0.33]], 0.09, [0.01, 0.01]),
]
/** A waistcoat over the shirt; it is a little wider than the chest. */
const waistcoat = (hex: string, edge: string): Piece[] => [
  solid(hex, block, [[-0.045, 0.43, 0.322], [0.28, 0.43, 0.318], [0.4, 0.38, 0.296], [0.45, 0.33, 0.26]], block.body, [0.012, 0.03]), solid(edge, block, [[-0.052, 0.438, 0.33], [-0.012, 0.438, 0.33]], block.body, [0.008, 0.008]),
]
const starCoat = (): Piece[] => [...waistcoat('#7a55b8', '#ffd45c'), ...([[-0.1, 0.1, 0.055], [0.09, 0.2, 0.07], [-0.08, 0.3, 0.05]] as const).flatMap(([x, y, r]) => front({ hex: '#ffd45c', shape: cutData(star(r), 0.02, 0.006) }, x, y, -0.158))]
/** What the wilful mirror tries on: four hats, four faces and four coats, each of its own colour and shape. */
export const guises: readonly (readonly (() => Piece[])[])[] = [
  [bowlerHat, tallHat, fireHelmet, partyHat],
  [
    () => [pebble('#e2442f', 0, -0.03, -0.232, 0.13, 0.13, 0.12)],
    // A moustache with its ends curled up.
    () => ([-1, 1] as const).map((s) => bar('#3a2a22', [[0, -0.075, -0.232, 0.03, 0.02], [s * 0.07, -0.095, -0.23, 0.036, 0.022], [s * 0.14, -0.075, -0.222, 0.024, 0.018], [s * 0.175, -0.03, -0.214, 0.01, 0.01]], { sides: 12, ends: 0.8 })),
    () => [...([-1, 1] as const).flatMap((s) => front({ hex: '#ffd45c', shape: cutData(star(0.125), 0.024, 0.008) }, s * 0.115, 0.035, -0.236)), solid('#ffd45c', block, [[0.025, 0.08, 0.02, 0, -0.236], [0.05, 0.08, 0.02, 0, -0.236]], 0.008, [0.006, 0.006])],
    // A long white beard.
    () => [bar('#f7f4ee', [[0, -0.1, -0.205, 0.17, 0.05], [0, -0.17, -0.225, 0.16, 0.06], [0, -0.27, -0.23, 0.11, 0.05], [0, -0.37, -0.215, 0.03, 0.026]], { sides: 18, ends: 0.7 }), ...([-1, 1] as const).map((s) => pebble('#ffffff', s * 0.055, -0.092, -0.25, 0.12, 0.05, 0.05))],
  ],
  [
    () => [...waistcoat('#d9484f', gold), ...[0.07, 0.18, 0.29].map((y) => pebble(gold, 0, y, -0.164, 0.07, 0.07, 0.04))],
    () => [...waistcoat('#2f9c95', cream), ...[0.05, 0.15, 0.25, 0.34].map((y) => solid(cream, block, [[y - 0.018, 0.434, 0.324], [y + 0.018, 0.434, 0.322]], block.body, [0.006, 0.006]))],
    starCoat,
    () => [...waistcoat('#f2b632', '#4f7fd0'), ...([[-0.12, 0.08], [0.06, 0.12], [-0.03, 0.22], [0.13, 0.25], [-0.13, 0.31], [0.04, 0.34]] as const).map(([x, y]) => pebble('#4f7fd0', x, y, -0.16, 0.075, 0.075, 0.03))],
  ],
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
  rope: {
    look: { top: 'long-sleeve', topColor: '#eef0f4', trimColor: gold, bottom: 'trousers', bottomColor: '#eef0f4', shoes: 'sneakers', shoeColor: gold },
    trimmings: {
      torso: [
        // A wide sash with its two ends, and a scatter of stars over the chest.
        solid(teal, block, [[-0.05, 0.416, 0.308], [0.07, 0.41, 0.302]], block.body, [0.012, 0.012]),
        ...([0, 1] as const).map((k) => solid(k ? teal : '#258079', block, [[-0.3 + k * 0.05, 0.075, 0.016, 0.13 + k * 0.055, -0.17], [-0.02, 0.05, 0.018, 0.13 + k * 0.02, -0.165]], 0.008, [0.01, 0.006])),
        ...([[-0.1, 0.33, 0.052], [0.05, 0.25, 0.036], [0.12, 0.36, 0.03], [-0.04, 0.16, 0.03]] as const).flatMap(([x, y, r]) => front({ hex: gold, shape: cutData(star(r), 0.02, 0.006) }, x, y, -0.146)),
        ...([-1, 1] as const).map((s) => solid(gold, block, [[0.41, 0.12, 0.2, s * 0.165, 0], [0.44, 0.11, 0.19, s * 0.16, 0]], 0.04, [0.008, 0.012])),
      ],
      cuffs: [cuff(gold, 1.02), cuff(teal, 1.05, 0.012)],
    },
  },
  spinning: {
    look: { top: 'plain-tee', topColor: '#4f7fd0', trimColor: gold, bottom: 'trousers', bottomColor: cream, shoes: 'sneakers', shoeColor: coral },
    hat: true,
    trimmings: {
      torso: [
        belt(coral),
        // Seven buttons in the colours of the seven plates, down the overlap of the jacket.
        ...Object.values(rainbow).map((hex, i) => pebble(hex, 0.12 - i * 0.034, 0.39 - i * 0.05, -0.148, 0.044, 0.044, 0.026)),
        solid(gold, block, [[0.425, 0.27, 0.25], [0.462, 0.26, 0.24]], 0.08, [0.01, 0.012]),
      ],
      head: boxCap(),
      cuffs: [cuff(gold, 1)],
    },
  },
  hats: {
    look: { top: 'long-sleeve', topColor: '#2c2440', trimColor: gold, bottom: 'trousers', bottomColor: '#2c2440', shoes: 'sneakers', shoeColor: '#46356b' },
    trimmings: {
      torso: [
        solid(cream, block, [[0.04, 0.13, 0.02, 0, -0.142], [0.36, 0.18, 0.02, 0, -0.138], [0.42, 0.14, 0.02, 0, -0.122]], 0.008, [0.006, 0.006]),
        ...bow(gold, 0.4, -0.15, 1.05),
        ...[0.11, 0.22].map((y) => pebble(coral, 0, y, -0.154, 0.03, 0.03, 0.02)),
        // The cape, lined with coral, its collar standing up behind the neck.
        solid('#6b4fa0', block, [[-0.52, 0.62, 0.03, 0, 0.27], [-0.1, 0.55, 0.03, 0, 0.215], [0.36, 0.44, 0.034, 0, 0.165], [0.44, 0.36, 0.034, 0, 0.14]], 0.014, [0.014, 0.01]),
        solid(coral, block, [[-0.5, 0.59, 0.012, 0, 0.25], [-0.1, 0.52, 0.012, 0, 0.196], [0.36, 0.41, 0.012, 0, 0.147]], 0.005, [0.006, 0.006]),
        ...([-1, 1] as const).map((s) => solid('#6b4fa0', block, [[0.4, 0.05, 0.16, s * 0.185, 0.05], [0.47, 0.04, 0.15, s * 0.195, 0.06]], 0.014, [0.01, 0.01])),
      ],
      cuffs: [cuff(cream, 1)],
    },
  },
  trapeze: {
    look: { top: 'tank', topColor: teal, trimColor: gold, bottom: 'leggings', bottomColor: '#26857f', shoes: 'sneakers', shoeColor: cream },
    trimmings: {
      torso: [
        belt(gold),
        ...front({ hex: gold, shape: cutData(star(0.085), 0.022, 0.007) }, 0, 0.27, -0.146),
        ...([-1, 1] as const).flatMap((s) => front({ hex: cream, shape: cutData(star(0.032), 0.02, 0.006) }, s * 0.12, 0.17, -0.146)),
      ],
      cuffs: [cuff(gold, 0.94)],
    },
  },
  silks: {
    look: { top: 'long-sleeve', topColor: '#e4688c', trimColor: gold, bottom: 'leggings', bottomColor: '#b8446a', shoes: 'sneakers', shoeColor: '#ffe3b0' },
    trimmings: {
      torso: [
        // A sash from the shoulder to the hip, and drops of gold along it.
        sheet('#ffe3b0', (u, v) => [0.15 - v * 0.3 + (u - 0.5) * 0.05, 0.42 - v * 0.38 + (u - 0.5) * 0.05, -0.148 - 0.004 * Math.sin(v * Math.PI)], 2, 12, 0.012),
        ...[0.2, 0.5, 0.8].map((v) => pebble(gold, 0.15 - v * 0.3, 0.42 - v * 0.38, -0.158, 0.034, 0.034, 0.02)),
        solid('#ffe3b0', block, [[-0.03, 0.414, 0.306], [0.03, 0.41, 0.302]], block.body, [0.012, 0.012]),
        solid(gold, block, [[0.43, 0.27, 0.25], [0.456, 0.262, 0.242]], 0.08, [0.008, 0.01]),
      ],
      cuffs: [cuff('#ffe3b0', 1.02), cuff(gold, 1.05, 0.012)],
    },
  },
  seesaw: {
    look: { top: 'plain-tee', topColor: '#f0bd3c', trimColor: coral, bottom: 'sports-shorts', bottomColor: '#b83f3a', shoes: 'sneakers', shoeColor: '#b83f3a' },
    trimmings: {
      torso: [
        belt(cream),
        // Two chevrons that point up, the way they fly.
        ...[0.12, 0.24].flatMap((y, i) => ([-1, 1] as const).map((s) => sheet(i ? coral : '#b83f3a', (u, v) => [s * v * 0.13, y + 0.1 - v * 0.09 + (u - 0.5) * 0.045, -0.147], 2, 6, 0.012))),
      ],
      cuffs: [cuff(coral, 1)],
    },
  },
  chest: {
    look: { top: 'long-sleeve', topColor: '#f6ead2', trimColor: gold, bottom: 'trousers', bottomColor: '#5b2a3c', shoes: 'sneakers', shoeColor: '#5b2a3c' },
    trimmings: {
      torso: [
        belt(gold),
        // A dark red waistcoat, and a key on a cord.
        solid('#8f2f3a', block, [[0.03, 0.418, 0.312], [0.26, 0.442, 0.318], [0.36, 0.41, 0.3]], block.body, [0.01, 0.02]),
        solid(cream, block, [[0.17, 0.05, 0.02, 0, -0.158], [0.36, 0.17, 0.02, 0, -0.148]], 0.008, [0.006, 0.006]),
        ...front({ hex: gold, shape: placed(ringData(0.034, 0.011, 18), 0, 0, 0, [Math.PI / 2, 0, 0]) }, 0, 0.15, -0.172),
        solid(gold, block, [[0.04, 0.018, 0.018, 0, -0.172], [0.12, 0.018, 0.018, 0, -0.172]], 0.005, [0.004, 0.004]),
        solid(gold, block, [[0.045, 0.045, 0.018, -0.014, -0.172], [0.066, 0.045, 0.018, -0.014, -0.172]], 0.004, [0.004, 0.004]),
      ],
      cuffs: [cuff(gold, 1)],
    },
  },
  globe: {
    look: { top: 'long-sleeve', topColor: '#e0584d', trimColor: cream, bottom: 'trousers', bottomColor: '#33303d', shoes: 'sneakers', shoeColor: '#33303d' },
    hat: true,
    trimmings: {
      torso: [
        belt('#33303d'),
        solid(cream, block, [[0.17, 0.446, 0.314], [0.25, 0.446, 0.314]], block.body, [0.008, 0.008]),
        ...front({ hex: gold, shape: cutData(star(0.06), 0.02, 0.006) }, 0, 0.21, -0.158),
      ],
      head: helmet(),
      cuffs: [cuff('#33303d', 1.05, 0.045)],
    },
  },
  hoops: {
    look: { top: 'plain-tee', topColor: '#8a6fd0', trimColor: gold, bottom: 'leggings', bottomColor: '#5a4596', shoes: 'sneakers', shoeColor: '#ffe3b0' },
    trimmings: {
      torso: [
        belt('#ffe3b0'),
        // Four round spots in the colours of the rings.
        ...([['#ff7fa8', 0.08, 0.2], ['#ffd45c', 0, 0.28], ['#5fe0d0', -0.08, 0.2], ['#fffaf0', 0, 0.12]] as const).map(([hex, x, y]) => pebble(hex, x, y, -0.147, 0.066, 0.066, 0.03)),
      ],
      cuffs: [cuff('#ffd45c', 1)],
    },
  },
  monkey: {
    look: { top: 'long-sleeve', topColor: '#2f9c95', trimColor: gold, bottom: 'trousers', bottomColor: cream, shoes: 'sneakers', shoeColor: '#5b3a2a' },
    trimmings: {
      torso: [
        belt('#5b3a2a'),
        // Gold cords across the chest, a button at each end.
        ...[0.12, 0.22, 0.32].flatMap((y, i) => [solid(gold, block, [[y - 0.012, 0.2 + i * 0.03, 0.02, 0, -0.146], [y + 0.012, 0.2 + i * 0.03, 0.02, 0, -0.146]], 0.006, [0.004, 0.004]), ...([-1, 1] as const).map((s) => pebble(gold, s * (0.1 + i * 0.015), y, -0.156, 0.04, 0.04, 0.03))]),
        solid(coral, block, [[0.43, 0.27, 0.25], [0.462, 0.262, 0.242]], 0.08, [0.008, 0.01]),
      ],
      cuffs: [cuff(gold, 1)],
    },
  },
  elephant: {
    look: { top: 'long-sleeve', topColor: '#3d4a7c', trimColor: gold, bottom: 'trousers', bottomColor: '#3d4a7c', shoes: 'sneakers', shoeColor: '#2a2a38' },
    hat: true,
    trimmings: {
      torso: [
        belt('#2a2a38'),
        // Two bright bands that shine in the dark.
        ...[0.12, 0.27].flatMap((y) => [solid('#ffd45c', block, [[y, 0.446, 0.314], [y + 0.05, 0.446, 0.314]], block.body, [0.006, 0.006]), solid(cream, block, [[y + 0.016, 0.45, 0.318], [y + 0.034, 0.45, 0.318]], block.body, [0.004, 0.004])]),
      ],
      head: fireHelmet(),
      cuffs: [cuff('#ffd45c', 1.02)],
    },
  },
  lady: {
    look: { top: 'long-sleeve', topColor: '#5b3f8c', trimColor: gold, bottom: 'trousers', bottomColor: '#33284f', shoes: 'sneakers', shoeColor: gold },
    hat: true,
    trimmings: {
      torso: [
        belt('#ff7fa8'),
        ...([[-0.1, 0.32], [0.08, 0.22], [-0.05, 0.12]] as const).flatMap(([x, y]) => front({ hex: gold, shape: cutData(star(0.045), 0.02, 0.006) }, x, y, -0.15)),
        // A short cape behind the shoulders, dark outside and pink within.
        sheet('#33284f', (u, v) => [(u - 0.5) * (0.42 + v * 0.22), 0.43 - v * 0.62, 0.15 + v * 0.1 + 0.02 * Math.sin(u * Math.PI * 4) * v], 14, 6, 0.014),
        sheet('#ff7fa8', (u, v) => [(u - 0.5) * (0.4 + v * 0.22), 0.42 - v * 0.6, 0.136 + v * 0.1 + 0.02 * Math.sin(u * Math.PI * 4) * v], 14, 6, 0.01),
        solid(gold, block, [[0.43, 0.3, 0.27], [0.458, 0.29, 0.26]], 0.08, [0.008, 0.01]),
      ],
      head: turban(),
      cuffs: [cuff(gold, 1)],
    },
  },
  wheel: {
    look: { top: 'plain-tee', topColor: cream, trimColor: coral, bottom: 'trousers', bottomColor: '#4a5f9c', shoes: 'sneakers', shoeColor: coral },
    trimmings: {
      torso: [
        belt('#5b3a2a'),
        // A waistcoat with a target on it, three rounds one on the other.
        solid('#5fa85a', block, [[0.03, 0.416, 0.31], [0.3, 0.442, 0.316], [0.41, 0.4, 0.29]], block.body, [0.01, 0.02]),
        ...([[0.2, cream, 0.03], [0.14, coral, 0.036], [0.07, cream, 0.042]] as const).map(([wide, hex, deep]) => pebble(hex, 0, 0.22, -0.152, wide, wide, deep)),
      ],
      cuffs: [cuff(coral, 1)],
    },
  },
  cannon: {
    look: { top: 'long-sleeve', topColor: '#eef0f4', trimColor: '#4f7fd0', bottom: 'trousers', bottomColor: '#eef0f4', shoes: 'sneakers', shoeColor: '#4f7fd0' },
    hat: true,
    trimmings: {
      torso: [
        belt('#4f7fd0'),
        ...([-1, 1] as const).map((s) => sheet('#4f7fd0', (u, v) => [s * (0.04 + v * 0.14) + (u - 0.5) * 0.05, 0.02 + v * 0.38, -0.147], 2, 6, 0.012)),
        ...front({ hex: gold, shape: cutData(star(0.075), 0.024, 0.006) }, 0, 0.27, -0.156),
      ],
      head: crashHelmet(),
      cuffs: [cuff('#4f7fd0', 1.02)],
    },
  },
  penguins: {
    look: { top: 'striped-tee', topColor: '#f6f2ea', trimColor: '#3f6fb0', bottom: 'sports-shorts', bottomColor: '#3f6fb0', shoes: 'sneakers', shoeColor: '#f6f2ea' },
    trimmings: {
      torso: [
        belt(gold),
        // A sailor's collar and its knot.
        solid('#3f6fb0', block, [[0.4, 0.42, 0.33], [0.45, 0.36, 0.31]], 0.11, [0.01, 0.014]), ...bow(coral, 0.37, -0.156, 1),
      ],
      cuffs: [cuff('#3f6fb0', 1)],
    },
  },
  seals: {
    look: { top: 'long-sleeve', topColor: '#33303d', trimColor: '#33303d', bottom: 'trousers', bottomColor: '#33303d', shoes: 'sneakers', shoeColor: '#f6f2ea' },
    trimmings: {
      torso: [
        // The white shirt between the lapels, a red sash and a bow.
        solid('#f6f2ea', block, [[0.03, 0.15, 0.02, 0, -0.145], [0.43, 0.22, 0.02, 0, -0.138]], 0.008, [0.006, 0.006]), belt(coral), ...bow(coral, 0.38, -0.158, 1.15),
        ...[0.12, 0.22].map((y) => pebble(gold, 0, y, -0.158, 0.034, 0.034, 0.02)),
      ],
      cuffs: [cuff('#f6f2ea', 1.02)],
    },
  },
  lion: {
    look: { top: 'long-sleeve', topColor: '#c23b4a', trimColor: gold, bottom: 'trousers', bottomColor: '#f6ead2', shoes: 'sneakers', shoeColor: '#4a2c1c' },
    trimmings: {
      torso: [
        belt('#4a2c1c'),
        // Three gold cords across the coat, a button on each end.
        ...[0.12, 0.23, 0.34].flatMap((y) => [solid(gold, block, [[y - 0.012, 0.24, 0.02, 0, -0.147], [y + 0.012, 0.24, 0.02, 0, -0.147]], 0.008, [0.005, 0.005]), ...([-1, 1] as const).map((s) => pebble(gold, s * 0.125, y, -0.15, 0.05, 0.05, 0.034))]),
        ...([-1, 1] as const).map((s) => pebble(gold, s * 0.2, 0.45, 0, 0.17, 0.07, 0.24)),
      ],
      cuffs: [cuff(gold, 1.04)],
    },
  },
  strong: {
    look: { top: 'plain-tee', topColor: '#f0b93a', trimColor: '#f0b93a', bottom: 'sports-shorts', bottomColor: '#f0b93a', shoes: 'sneakers', shoeColor: '#4a2c1c' },
    trimmings: {
      torso: [
        // A broad belt with a buckle, and the spots of a leopard.
        solid('#5b3a2a', block, [[-0.04, 0.42, 0.312], [0.075, 0.414, 0.306]], block.body, [0.012, 0.012]), pebble(gold, 0, 0.018, -0.158, 0.12, 0.1, 0.03),
        ...([[-0.12, 0.16], [0.08, 0.2], [-0.03, 0.29], [0.13, 0.33], [-0.14, 0.36], [0.02, 0.13]] as const).map(([x, y]) => pebble('#5b3a2a', x, y, -0.146, 0.05, 0.04, 0.02)),
      ],
      cuffs: [cuff('#5b3a2a', 1.06, 0.034)],
    },
  },
  doves: {
    look: { top: 'long-sleeve', topColor: '#2f4f86', trimColor: '#e9eef8', bottom: 'trousers', bottomColor: '#2f4f86', shoes: 'sneakers', shoeColor: '#e9eef8' },
    trimmings: {
      torso: [
        // A pale waistcoat between two lapels, and the tails of the coat behind.
        solid('#e9eef8', block, [[0.0, 0.2, 0.02, 0, -0.146], [0.3, 0.17, 0.02, 0, -0.142], [0.42, 0.12, 0.02, 0, -0.124]], 0.008, [0.006, 0.006]), ...bow('#8fd0ff', 0.4, -0.152, 1.15),
        ...[0.07, 0.17, 0.27].map((y) => pebble(gold, 0, y, -0.16, 0.034, 0.034, 0.02)),
        ...([-1, 1] as const).map((s) => solid('#26406e', block, [[-0.42, 0.13, 0.03, s * 0.1, 0.21], [0.02, 0.19, 0.034, s * 0.1, 0.158]], 0.014, [0.012, 0.01])),
      ],
      cuffs: [cuff('#e9eef8', 1.03)],
    },
  },
  mirror: {
    look: { top: 'long-sleeve', topColor: '#f6f2ea', trimColor: '#f6f2ea', bottom: 'trousers', bottomColor: '#5a4a86', shoes: 'sneakers', shoeColor: '#f6f2ea' },
    hat: true,
    trimmings: { torso: starCoat(), head: partyHat(), cuffs: [cuff('#8a6fc0', 1.02)] },
  },
  ostrich: {
    look: { top: 'long-sleeve', topColor: '#3f9f78', trimColor: gold, bottom: 'trousers', bottomColor: '#f6ead2', shoes: 'sneakers', shoeColor: '#5b3a2a' },
    hat: true,
    trimmings: {
      torso: [
        belt('#5b3a2a'), pebble(gold, 0, 0.004, -0.157, 0.09, 0.07, 0.03),
        // A yellow sash from the shoulder to the hip, and a neckerchief.
        solid('#ffd45c', block, [[0.05, 0.1, 0.022, -0.13, -0.145], [0.4, 0.1, 0.022, 0.1, -0.136]], 0.008, [0.006, 0.006]), solid(coral, block, [[0.41, 0.33, 0.29], [0.462, 0.31, 0.27]], 0.09, [0.014, 0.014]),
      ],
      head: jockeyCap(),
      cuffs: [cuff(gold, 1.02)],
    },
  },
  bubble: {
    look: { top: 'long-sleeve', topColor: '#7fc8f0', trimColor: cream, bottom: 'trousers', bottomColor: '#4f7fd0', shoes: 'sneakers', shoeColor: cream },
    trimmings: {
      torso: [
        belt('#4f7fd0'), ...bow('#ff7fa8', 0.41, -0.152, 1.3),
        // Bubbles all over the shirt.
        ...([[-0.12, 0.09, 0.085], [0.09, 0.17, 0.11], [-0.07, 0.29, 0.065], [0.13, 0.33, 0.07], [0.02, 0.06, 0.05]] as const).flatMap(([x, y, r]) => [pebble('#e6f7ff', x, y, -0.156, r, r, 0.024), pebble('#ffffff', x - r * 0.2, y + r * 0.2, -0.17, r * 0.3, r * 0.3, 0.012)]),
      ],
      cuffs: [cuff(cream, 1.03)],
    },
  },
  rabbits: {
    look: { top: 'long-sleeve', topColor: '#6a4a9c', trimColor: gold, bottom: 'trousers', bottomColor: '#3a2a55', shoes: 'sneakers', shoeColor: '#f6f2ea' },
    trimmings: {
      torso: [solid('#f6f2ea', block, [[0.0, 0.18, 0.02, 0, -0.146], [0.3, 0.15, 0.02, 0, -0.142], [0.42, 0.11, 0.02, 0, -0.124]], 0.008, [0.006, 0.006]), ...bow(coral, 0.4, -0.152, 1.2), ...[0.08, 0.2].map((y) => pebble(gold, 0, y, -0.16, 0.035, 0.035, 0.02))],
      head: bunnyEars(),
      cuffs: [cuff('#f6f2ea', 1.03)],
    },
  },
  giraffe: {
    look: { top: 'long-sleeve', topColor: '#f2bc45', trimColor: '#8a5a2c', bottom: 'trousers', bottomColor: '#8a5a2c', shoes: 'sneakers', shoeColor: '#f6ead2' },
    trimmings: {
      torso: [belt('#8a5a2c'), ...([[-0.13, 0.11, 0.09], [0.08, 0.1, 0.075], [-0.02, 0.23, 0.11], [0.13, 0.27, 0.08], [-0.12, 0.33, 0.07], [0.04, 0.37, 0.055]] as const).map(([x, y, r]) => pebble('#8a5a2c', x, y, -0.152, r, r * 0.85, 0.022))],
      head: giraffeHorns(),
      cuffs: [cuff('#8a5a2c', 1.03)],
    },
  },
  pairs: {
    look: { top: 'long-sleeve', topColor: '#2f4a8a', trimColor: gold, bottom: 'trousers', bottomColor: '#22305c', shoes: 'sneakers', shoeColor: cream },
    trimmings: { torso: [belt(gold), ...bow('#e0445c', 0.41, -0.152, 1.3), ...([[-0.11, 0.3, 0.07], [0.1, 0.18, 0.09], [-0.06, 0.1, 0.05]] as const).map(([x, y, r]) => pebble(gold, x, y, -0.156, r, r, 0.022))], cuffs: [cuff(gold, 1.03)] },
  },
  drums: {
    look: { top: 'long-sleeve', topColor: '#f6f2ea', trimColor: '#2b2530', bottom: 'trousers', bottomColor: '#2b2530', shoes: 'sneakers', shoeColor: '#2b2530' },
    trimmings: { torso: [belt('#c8503f'), pebble('#c8503f', 0, 0.27, -0.155, 0.09, 0.09, 0.025)], head: pandaEars(), cuffs: [cuff('#2b2530', 1.08, 0.06)] },
  },
  beams: {
    look: { top: 'long-sleeve', topColor: '#1f7f86', trimColor: gold, bottom: 'trousers', bottomColor: '#155a66', shoes: 'sneakers', shoeColor: gold },
    trimmings: { torso: [belt(gold), ...braces('#f2b632'), pebble('#bfe4ff', 0, 0.3, -0.157, 0.1, 0.1, 0.03)], head: partyHat(), cuffs: [cuff(gold, 1.03)] },
    hat: true,
  },
  gala: {
    look: { top: 'long-sleeve', topColor: '#fbf6ea', trimColor: gold, bottom: 'trousers', bottomColor: '#fbf6ea', shoes: 'sneakers', shoeColor: gold },
    hat: true,
    trimmings: {
      torso: [
        belt(gold), ...bow(coral, 0.38, -0.156, 1.1),
        ...([-1, 1] as const).flatMap((s) => [...[0.09, 0.19, 0.29].map((y) => pebble(gold, s * 0.075, y, -0.146, 0.046, 0.046, 0.03)), pebble(gold, s * 0.2, 0.45, 0, 0.18, 0.08, 0.26)]),
      ],
      head: tallHat(),
      cuffs: [cuff(gold, 1.06)],
    },
  },
}

/** Hair that would stand out through a hat is worn flat under it. */
const underHat: Record<string, string> = { original: 'short', spiky: 'short', 'short-curly': 'short', 'long-curly': 'long', bun: 'ponytail' }

/** This person in the clothes of an act: the face, hair, skin and build stay their own. Stage clothes have their own colours, outside the wardrobe's palette. */
export function inCostume(look: Appearance, id: ActId): Appearance {
  const own = customLook(look), hair = costumes[id].hat ? underHat[own.hair] ?? own.hair : own.hair
  return { ...own, ...costumes[id].look, hair, original: false, dress: 'none', headwear: 'none', hairAccessory: 'none', backpack: false } as Appearance
}
