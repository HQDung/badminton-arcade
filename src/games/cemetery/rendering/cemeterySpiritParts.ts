// The quiet spirits as soft-edged blocks, in metres at rest: feet at y = 0,
// front toward +z. Each has a silhouette of its own, so even as a black shape
// none is taken for another. One layout for the Forma sources in
// assets/cemetery, the stand-ins and the book. No Babylon or DOM imports.
import type { SpiritId } from '../gameplay/cemeterySpirits'

export const spiritGroups = ['body', 'arms', 'head'] as const
export type SpiritGroup = (typeof spiritGroups)[number]

// group, colour, centre x y z, width height depth, edge softening.
export type SpiritPart = readonly [SpiritGroup, string, number, number, number, number, number, number, number]
export type SpiritModel = {
  colors: Readonly<Record<string, string>>
  // Where the arms and the head turn.
  pivots: Readonly<Record<SpiritGroup, readonly [number, number, number]>>
  parts: readonly SpiritPart[]
}

const sides = [-1, 1] as const
const block = (group: SpiritGroup, color: string, x: number, y: number, z: number, w: number, h: number, d: number, soft = 0.06): SpiritPart =>
  [group, color, x, y, z, w, h, d, Math.min(soft, Math.min(w, h, d) * 0.3)]
const stack = (n: number, make: (i: number) => SpiritPart): SpiritPart[] => Array.from({ length: n }, (_, i) => make(i))

export const spiritModels: Record<SpiritId, SpiritModel> = {
  // The ferryman: bent under a very wide hat, a pole twice his height, standing on his boat.
  do: {
    colors: { robe: '#5b6472', hat: '#b09a6c', skin: '#93a3a0', beard: '#d4dad2', wood: '#5a4636' },
    pivots: { body: [0, 0, 0], arms: [0, 1.12, 0.1], head: [0, 1.28, 0.16] },
    parts: [
      block('body', 'wood', 0, 0.1, 0, 0.86, 0.2, 2.1),
      ...sides.map((s) => block('body', 'wood', 0, 0.22, s * 1.16, 0.5, 0.2, 0.3)),
      block('body', 'robe', 0, 0.45, 0, 0.62, 0.5, 0.46), block('body', 'robe', 0, 0.82, 0.04, 0.48, 0.34, 0.36),
      block('body', 'robe', 0, 1.1, 0.12, 0.54, 0.3, 0.4),
      ...sides.map((s) => block('arms', 'robe', s * 0.34, 0.94, 0.24, 0.14, 0.38, 0.16)),
      block('arms', 'wood', 0.42, 1.3, 0.34, 0.07, 2.5, 0.07, 0.02),
      block('head', 'skin', 0, 1.4, 0.22, 0.3, 0.3, 0.28), block('head', 'beard', 0, 1.2, 0.36, 0.14, 0.26, 0.06),
      ...stack(4, (i) => block('head', 'hat', 0, 1.56 + i * 0.07, 0.22, 1.18 - i * 0.3, 0.09, 1.18 - i * 0.3, 0.03)),
    ],
  },
  // The bell keeper: short, very broad, head sunk between the shoulders, a striking log in his arms.
  chuong: {
    colors: { robe: '#7a5236', trim: '#c29a52', skin: '#9fadaa', wood: '#4a3426', beard: '#ddddd2' },
    pivots: { body: [0, 0, 0], arms: [0, 1.05, 0], head: [0, 1.12, 0.12] },
    parts: [
      ...sides.map((s) => block('body', 'robe', s * 0.26, 0.2, 0, 0.3, 0.4, 0.34)),
      block('body', 'robe', 0, 0.62, 0, 0.92, 0.5, 0.6, 0.12), block('body', 'trim', 0, 0.42, 0, 0.96, 0.1, 0.64),
      block('body', 'robe', 0, 1.02, -0.04, 1.3, 0.38, 0.62, 0.14),
      ...sides.flatMap((s) => [block('arms', 'robe', s * 0.76, 0.76, 0.06, 0.28, 0.62, 0.3), block('arms', 'skin', s * 0.76, 0.36, 0.14, 0.26, 0.24, 0.28)]),
      block('arms', 'wood', 0, 0.38, 0.42, 1.9, 0.2, 0.2), block('arms', 'trim', 0.98, 0.38, 0.42, 0.12, 0.26, 0.26),
      block('head', 'skin', 0, 1.3, 0.14, 0.38, 0.32, 0.34), block('head', 'beard', 0, 1.1, 0.34, 0.3, 0.2, 0.08),
      ...sides.map((s) => block('head', 'beard', s * 0.12, 1.36, 0.32, 0.12, 0.05, 0.04, 0.01)),
    ],
  },
  // A paper effigy: flat as a card, arms straight out, painted cheeks and streamers.
  giay: {
    colors: { paper: '#eee6d2', red: '#cf432d', ink: '#17181c', gold: '#d3a54d' },
    pivots: { body: [0, 0, 0], arms: [0, 1.3, 0], head: [0, 1.5, 0] },
    parts: [
      ...sides.map((s) => block('body', 'paper', s * 0.14, 0.32, 0, 0.16, 0.64, 0.06, 0.01)),
      block('body', 'paper', 0, 0.82, 0, 0.62, 0.4, 0.06, 0.01), block('body', 'paper', 0, 1.22, 0, 0.42, 0.42, 0.07, 0.01),
      block('body', 'red', 0, 1.02, 0.01, 0.52, 0.09, 0.08, 0.01), block('body', 'gold', 0, 0.7, 0.04, 0.12, 0.6, 0.02, 0),
      ...sides.flatMap((s) => [
        block('arms', 'paper', s * 0.58, 1.3, 0, 0.74, 0.18, 0.05, 0.01),
        block('arms', 'red', s * 0.9, 1.05, 0, 0.07, 0.4, 0.03, 0),
        block('arms', 'gold', s * 0.74, 1.1, 0, 0.05, 0.28, 0.03, 0),
      ]),
      block('head', 'paper', 0, 1.74, 0, 0.46, 0.46, 0.08, 0.02), block('head', 'ink', 0, 2.02, 0, 0.5, 0.12, 0.09, 0.02),
      block('head', 'red', 0, 2.14, 0, 0.14, 0.14, 0.08, 0.02),
      ...sides.flatMap((s) => [
        block('head', 'ink', s * 0.1, 1.79, 0.045, 0.07, 0.03, 0.02, 0),
        block('head', 'red', s * 0.15, 1.68, 0.045, 0.09, 0.09, 0.02, 0),
      ]),
      block('head', 'red', 0, 1.6, 0.045, 0.08, 0.05, 0.02, 0),
    ],
  },
  // The tall hat: a stick of shadow under a black cone, arms reaching the ground.
  non: {
    colors: { shade: '#1b2236', hat: '#0e121e', eye: '#cfe3ff' },
    pivots: { body: [0, 0, 0], arms: [0, 2.05, 0], head: [0, 2.2, 0] },
    parts: [
      ...sides.map((s) => block('body', 'shade', s * 0.09, 0.62, 0, 0.09, 1.24, 0.1)),
      block('body', 'shade', 0, 1.44, 0, 0.26, 0.44, 0.18), block('body', 'shade', 0, 1.86, 0, 0.34, 0.44, 0.2),
      ...sides.flatMap((s) => [block('arms', 'shade', s * 0.25, 1.5, 0, 0.07, 1.1, 0.08), block('arms', 'shade', s * 0.29, 0.66, 0.03, 0.06, 0.66, 0.07), block('arms', 'shade', s * 0.3, 0.26, 0.05, 0.14, 0.18, 0.06)]),
      block('head', 'shade', 0, 2.3, 0, 0.22, 0.36, 0.22),
      ...sides.map((s) => block('head', 'eye', s * 0.055, 2.32, 0.115, 0.045, 0.02, 0.02, 0)),
      ...stack(4, (i) => block('head', 'hat', 0, 2.48 + i * 0.09, 0, 1.0 - i * 0.26, 0.1, 1.0 - i * 0.26, 0.03)),
    ],
  },
  // The one in the well: on all fours, arms far longer than the legs, hair to the ground.
  gieng: {
    colors: { skin: '#8fb0b4', cloth: '#2c4c56', hair: '#0b1a20', eye: '#dff6ff' },
    pivots: { body: [0, 0, 0], arms: [0, 0.78, 0.2], head: [0, 0.82, 0.46] },
    parts: [
      block('body', 'cloth', 0, 0.66, -0.12, 0.5, 0.3, 0.72, 0.12), block('body', 'cloth', 0, 0.8, 0.22, 0.6, 0.3, 0.34, 0.1),
      ...sides.flatMap((s) => [block('body', 'cloth', s * 0.34, 0.5, -0.44, 0.16, 0.5, 0.18), block('body', 'skin', s * 0.4, 0.16, -0.62, 0.14, 0.32, 0.34)]),
      ...sides.flatMap((s) => [
        block('arms', 'skin', s * 0.5, 0.82, 0.3, 0.44, 0.12, 0.14), block('arms', 'skin', s * 0.78, 0.5, 0.52, 0.11, 0.66, 0.12),
        block('arms', 'skin', s * 0.82, 0.1, 0.72, 0.28, 0.12, 0.34),
        ...[-0.09, 0, 0.09].map((dx) => block('arms', 'skin', s * 0.82 + dx, 0.05, 0.98, 0.055, 0.08, 0.24, 0.02)),
      ]),
      block('head', 'skin', 0, 0.82, 0.56, 0.3, 0.32, 0.28), block('head', 'hair', 0, 1.0, 0.52, 0.38, 0.12, 0.36),
      ...sides.map((s) => block('head', 'hair', s * 0.17, 0.5, 0.62, 0.1, 0.9, 0.14)),
      block('head', 'hair', 0.04, 0.55, 0.72, 0.09, 0.8, 0.04), block('head', 'eye', -0.07, 0.86, 0.705, 0.05, 0.05, 0.02, 0),
    ],
  },
  // The fireflies: no body at all, only motes that together read as a person.
  domdom: {
    colors: { glow: '#e6ff8c', faint: '#b7d96a' },
    pivots: { body: [0, 0, 0], arms: [0, 1.25, 0], head: [0, 1.65, 0] },
    parts: [
      ...stack(30, (i) => block('body', i % 3 ? 'glow' : 'faint', Math.round(Math.sin(i * 2.4) * (10 + i * 0.7)) / 100, 0.18 + i * 0.043, Math.round(Math.cos(i * 3.7) * 18) / 100, 0.075, 0.075, 0.075, 0.02)),
      ...stack(14, (i) => block('arms', i % 2 ? 'glow' : 'faint', (i % 2 ? 1 : -1) * (0.3 + Math.floor(i / 2) * 0.09), 1.28 - Math.floor(i / 2) * 0.07, Math.round(Math.sin(i * 1.9) * 10) / 100, 0.065, 0.065, 0.065, 0.02)),
      ...stack(12, (i) => block('head', 'glow', Math.round(Math.cos(i * (Math.PI / 6)) * 21) / 100, Math.round(175 + Math.sin(i * (Math.PI / 6)) * 21) / 100, 0, 0.06, 0.06, 0.06, 0.018)),
    ],
  },
  // The white dress: no feet, a skirt that trails off behind, sleeves past her knees, hair to her waist.
  trang: {
    colors: { dress: '#e6ecf0', fold: '#b9c6d2', skin: '#c3d0d2', hair: '#12161f', eye: '#dff6ff' },
    pivots: { body: [0, 0, 0], arms: [0, 1.62, 0], head: [0, 1.72, 0] },
    parts: [
      ...stack(5, (i) => block('body', i & 1 ? 'fold' : 'dress', 0, 0.3 + i * 0.2, -0.62 + i * 0.13, 0.66 - i * 0.07, 0.24, 0.62 - i * 0.06, 0.08)),
      ...stack(4, (i) => block('body', 'fold', (i % 2 ? 0.14 : -0.12), 0.2 + (i % 3) * 0.05, -1.0 - i * 0.22, 0.34 - i * 0.06, 0.12, 0.3, 0.04)),
      block('body', 'dress', 0, 1.24, -0.02, 0.34, 0.32, 0.26, 0.08), block('body', 'dress', 0, 1.52, 0, 0.44, 0.32, 0.28, 0.1),
      block('body', 'dress', 0, 1.0, 0.13, 0.26, 0.9, 0.04, 0.01),
      ...sides.flatMap((s) => [
        block('arms', 'dress', s * 0.29, 1.4, 0.04, 0.15, 0.5, 0.18), block('arms', 'dress', s * 0.33, 0.98, 0.1, 0.24, 0.5, 0.2),
        block('arms', 'fold', s * 0.35, 0.62, 0.12, 0.3, 0.26, 0.1, 0.02),
      ]),
      block('head', 'skin', 0, 1.88, 0.02, 0.28, 0.34, 0.26), block('head', 'hair', 0, 2.06, -0.02, 0.36, 0.12, 0.34),
      block('head', 'hair', 0, 1.5, -0.17, 0.38, 1.0, 0.1), ...sides.map((s) => block('head', 'hair', s * 0.17, 1.6, 0.08, 0.08, 0.86, 0.16)),
      ...sides.map((s) => block('head', 'eye', s * 0.06, 1.9, 0.155, 0.045, 0.02, 0.02, 0)),
    ],
  },
  // The visitor's own shadow: flat, drawn out like one at dusk, racket held off to one side.
  bong: {
    colors: { shade: '#1d2540', edge: '#33406a' },
    pivots: { body: [0, 0, 0], arms: [0, 1.95, 0], head: [0, 2.15, 0] },
    parts: [
      ...sides.map((s) => block('body', 'shade', s * 0.22, 0.55, 0, 0.2, 1.1, 0.07, 0.02)), ...sides.map((s) => block('body', 'edge', s * 0.28, 0.06, 0.05, 0.3, 0.12, 0.16, 0.02)),
      block('body', 'shade', 0, 1.3, 0, 0.6, 0.46, 0.08, 0.02), block('body', 'shade', 0, 1.78, 0, 0.74, 0.54, 0.09, 0.02),
      block('arms', 'shade', -0.52, 1.5, 0, 0.18, 0.95, 0.07, 0.02), block('arms', 'shade', 0.66, 1.92, 0, 0.62, 0.17, 0.07, 0.02),
      block('arms', 'edge', 1.0, 2.2, 0, 0.06, 0.66, 0.05, 0.01),
      ...sides.map((s) => block('arms', 'edge', 1.0 + s * 0.2, 2.82, 0, 0.05, 0.5, 0.05, 0.01)), ...[2.56, 3.08].map((y) => block('arms', 'edge', 1.0, y, 0, 0.4, 0.05, 0.05, 0.01)),
      block('arms', 'edge', 1.0, 2.82, 0, 0.02, 0.5, 0.02, 0), block('arms', 'edge', 1.0, 2.82, 0, 0.38, 0.02, 0.02, 0),
      block('head', 'shade', 0, 2.4, 0, 0.56, 0.56, 0.09, 0.02), block('head', 'edge', 0, 2.56, 0.05, 0.6, 0.08, 0.05, 0.01), block('head', 'shade', 0.04, 2.78, 0, 0.1, 0.24, 0.07, 0.01),
    ],
  },
  // The hiding child: knee-high, a great round head with two buns, a paper pinwheel held up.
  em: {
    colors: { dress: '#b8433c', trim: '#e0bd6a', skin: '#b7c4bf', hair: '#1a1c24', stick: '#8a6a48', paper: '#e8e0cc', eye: '#dff6ff' },
    pivots: { body: [0, 0, 0], arms: [0, 0.5, 0], head: [0, 0.56, 0] },
    parts: [
      ...sides.map((s) => block('body', 'skin', s * 0.09, 0.08, 0, 0.1, 0.16, 0.12)), block('body', 'dress', 0, 0.26, 0, 0.44, 0.24, 0.34, 0.06),
      block('body', 'dress', 0, 0.45, 0, 0.32, 0.2, 0.26), block('body', 'trim', 0, 0.17, 0, 0.47, 0.05, 0.37, 0.01),
      block('arms', 'dress', -0.21, 0.38, 0.03, 0.1, 0.24, 0.12), block('arms', 'dress', 0.24, 0.52, 0.08, 0.2, 0.1, 0.12), block('arms', 'skin', 0.36, 0.54, 0.1, 0.09, 0.1, 0.1),
      block('arms', 'stick', 0.37, 0.92, 0.12, 0.03, 0.84, 0.03, 0),
      ...([[0.1, 0.1, 'paper'], [0.1, -0.1, 'dress'], [-0.1, -0.1, 'paper'], [-0.1, 0.1, 'dress']] as const).map(([dx, dy, c]) => block('arms', c, 0.37 + dx, 1.34 + dy, 0.15, 0.17, 0.17, 0.025, 0.005)),
      block('arms', 'trim', 0.37, 1.34, 0.175, 0.06, 0.06, 0.03, 0),
      block('head', 'skin', 0, 0.76, 0, 0.46, 0.4, 0.4, 0.1), block('head', 'hair', 0, 0.96, -0.03, 0.5, 0.14, 0.44), block('head', 'hair', 0, 0.8, -0.19, 0.48, 0.34, 0.08), block('head', 'hair', 0, 0.9, 0.2, 0.3, 0.08, 0.04, 0.01),
      ...sides.flatMap((s) => [block('head', 'hair', s * 0.24, 1.08, -0.02, 0.18, 0.18, 0.18, 0.05), block('head', 'dress', s * 0.24, 0.98, 0, 0.12, 0.05, 0.14, 0.01), block('head', 'eye', s * 0.1, 0.77, 0.205, 0.06, 0.07, 0.02, 0)]),
    ],
  },
  // The incense seller: small and stooped under a shoulder pole, a full basket at either end.
  nhang: {
    colors: { blouse: '#6a4a5c', skirt: '#2e2a36', scarf: '#8c8174', skin: '#a9b2a8', wood: '#6a4c34', basket: '#a58450', stick: '#b03c30', ember: '#ff8a48' },
    pivots: { body: [0, 0, 0], arms: [0, 1.12, 0], head: [0, 1.18, 0.1] },
    parts: [
      block('body', 'skirt', 0, 0.32, 0, 0.44, 0.64, 0.36, 0.08), block('body', 'blouse', 0, 0.8, 0.03, 0.46, 0.42, 0.34, 0.08), block('body', 'blouse', 0, 1.04, 0.08, 0.5, 0.2, 0.34, 0.08),
      block('arms', 'wood', 0, 1.24, 0, 2.3, 0.07, 0.1, 0.02), block('arms', 'blouse', 0.3, 1.1, 0.12, 0.16, 0.3, 0.16), block('arms', 'blouse', -0.3, 0.88, 0.1, 0.13, 0.4, 0.15),
      ...sides.flatMap((s) => [
        ...sides.map((q) => block('arms', 'wood', s * 1.05 + q * 0.2, 0.86, 0, 0.025, 0.72, 0.025, 0)),
        block('arms', 'basket', s * 1.05, 0.34, 0, 0.62, 0.22, 0.62, 0.06), block('arms', 'basket', s * 1.05, 0.48, 0, 0.72, 0.08, 0.72, 0.02),
        ...stack(6, (i) => block('arms', 'stick', s * 1.05 - 0.2 + i * 0.08, 0.68, (i % 3) * 0.12 - 0.12, 0.045, 0.4, 0.045, 0)),
        ...stack(3, (i) => block('arms', 'ember', s * 1.05 - 0.2 + i * 0.16, 0.9, ((i * 2) % 3) * 0.12 - 0.12, 0.05, 0.04, 0.05, 0)),
      ]),
      block('head', 'skin', 0, 1.34, 0.14, 0.28, 0.28, 0.26), block('head', 'scarf', 0, 1.47, 0.11, 0.36, 0.14, 0.34), block('head', 'scarf', 0, 1.3, -0.02, 0.34, 0.32, 0.08),
      ...sides.map((s) => block('head', 'scarf', s * 0.16, 1.26, 0.14, 0.06, 0.3, 0.24, 0.02)),
    ],
  },
  // The old scholar: seated behind a low desk, brush raised, his scroll run out over the ground.
  thay: {
    colors: { robe: '#2f4a5c', trim: '#7f9aa4', turban: '#16202c', skin: '#a3b1ad', beard: '#dfe4dc', wood: '#5b3d2a', paper: '#e9dfc4', ink: '#1a1c22' },
    pivots: { body: [0, 0, 0], arms: [0, 0.86, 0], head: [0, 0.98, 0] },
    parts: [
      block('body', 'robe', 0, 0.16, 0, 1.16, 0.32, 0.7, 0.12), block('body', 'robe', 0, 0.56, -0.04, 0.6, 0.56, 0.42, 0.12), block('body', 'trim', 0, 0.62, 0.17, 0.1, 0.42, 0.03, 0.01),
      block('body', 'wood', 0, 0.42, 0.68, 1.3, 0.07, 0.5, 0.02), ...sides.map((s) => block('body', 'wood', s * 0.55, 0.2, 0.68, 0.08, 0.4, 0.4, 0.02)),
      block('body', 'paper', 0, 0.465, 0.7, 0.42, 0.02, 0.52, 0), block('body', 'paper', 0, 0.24, 0.965, 0.42, 0.45, 0.02, 0), block('body', 'paper', 0, 0.03, 1.5, 0.42, 0.02, 1.08, 0),
      ...stack(9, (i) => block('body', 'ink', i % 2 ? 0.09 : -0.09, 0.048, 1.12 + i * 0.1, 0.1, 0.012, 0.06, 0)), block('body', 'ink', 0.46, 0.5, 0.66, 0.16, 0.08, 0.2, 0.02),
      block('arms', 'robe', -0.36, 0.66, 0.24, 0.2, 0.2, 0.54, 0.06), block('arms', 'robe', 0.38, 0.76, 0.2, 0.22, 0.26, 0.46, 0.06), block('arms', 'skin', 0.36, 0.8, 0.48, 0.12, 0.12, 0.12),
      block('arms', 'wood', 0.34, 0.86, 0.52, 0.035, 0.46, 0.035, 0), block('arms', 'ink', 0.34, 0.6, 0.52, 0.05, 0.1, 0.05, 0.01),
      block('head', 'skin', 0, 1.12, 0.02, 0.3, 0.34, 0.28), block('head', 'beard', 0, 0.86, 0.15, 0.16, 0.36, 0.06, 0.02), ...sides.map((s) => block('head', 'beard', s * 0.08, 1.17, 0.165, 0.1, 0.03, 0.02, 0)),
      ...stack(3, (i) => block('head', 'turban', 0, 1.3 + i * 0.07, 0, 0.46 - i * 0.05, 0.08, 0.44 - i * 0.05, 0.03)),
    ],
  },
  // The lantern walk: four small hooded figures in file, the first under a great carp.
  ruoc: {
    colors: { cloak: '#3a4668', hood: '#53618a', stick: '#7a5a3c', lamp: '#ffb04a', red: '#ff6a42', eye: '#ffe9b8' },
    pivots: { body: [0, 0, 0], arms: [0, 1.2, 0], head: [0, 0.8, 0] },
    parts: [
      ...[1.8, 0.6, -0.6, -1.8].flatMap((z, i) => [
        block('body', 'cloak', 0, 0.34, z, 0.46 - i * 0.03, 0.62, 0.42, 0.1), block('body', 'cloak', 0, 0.72, z, 0.36, 0.26, 0.32, 0.08),
        block('head', 'hood', 0, 0.98, z, 0.34, 0.32, 0.34, 0.08), block('head', 'hood', 0, 1.2, z - 0.04, 0.18, 0.16, 0.18, 0.04),
        ...sides.map((s) => block('head', 'eye', s * 0.07, 0.98, z + 0.175, 0.05, 0.05, 0.02, 0)),
        block('arms', 'stick', 0.26, 1.05, z + 0.16, 0.035, i ? 1.3 : 1.7, 0.035, 0),
      ]),
      ...[0.6, -0.6, -1.8].flatMap((z, i) => [block('arms', i % 2 ? 'lamp' : 'red', 0.26, 1.78, z + 0.16, 0.34, 0.32, 0.34, 0.09), block('arms', 'stick', 0.26, 1.97, z + 0.16, 0.18, 0.05, 0.18, 0.01)]),
      block('arms', 'red', 0.26, 2.15, 1.96, 0.34, 0.5, 0.9, 0.12), block('arms', 'lamp', 0.26, 2.12, 2.46, 0.28, 0.36, 0.24, 0.08), ...sides.map((s) => block('arms', 'eye', 0.26 + s * 0.15, 2.2, 2.46, 0.04, 0.1, 0.1, 0)),
      ...sides.map((s) => block('arms', 'lamp', 0.26, 2.15 + s * 0.2, 1.36, 0.06, 0.34, 0.34, 0.02)), block('arms', 'lamp', 0.26, 2.48, 1.96, 0.05, 0.2, 0.5, 0.01),
    ],
  },
}
