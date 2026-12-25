// The shapes of everything on the safari island: animals, cars, goods, plants and
// buildings, as soft-edged blocks. The Forma models of the animals, cars and goods
// are written from these same lists (scripts/make-safari-forma.mjs), and the blocks
// themselves stand in until a model arrives. Pure geometry: no DOM or Babylon.
//
// Animals and cars face +z, feet and wheels on y = 0.
import { cars, type AnimalId, type CarId, type GoodId } from './safariKinds'
import type { FloraId } from './safariLand'

type Vec = readonly [number, number, number]
export type Part = {
  color: string
  at: Vec
  size: Vec
  // Turned round x, y and z, in radians.
  turn?: Vec
  // 1 and -1 are the two pairs of legs, which swing against each other.
  leg?: 1 | -1
  // One link of the elephant's trunk, hanging from its joint at 0; three make the trunk.
  trunk?: true
  // The peacock's fan, open, standing on its root at 0.
  fan?: true
  shape?: 'box' | 'post' | 'leaf' | 'roof'
  // A post's width at the top against its foot.
  top?: number
  // A leaf's direction and how far its tip hangs.
  angle?: number
  droop?: number
}
export type Shape = { positions: number[]; normals: number[]; colors: number[]; indices: number[] }

type More = Omit<Part, 'color' | 'at' | 'size'>
const part = (color: string, x: number, y: number, z: number, w: number, h: number, d: number, more: More = {}): Part =>
  ({ color, at: [x, y, z], size: [w, h, d], ...more })
type Row = readonly [string, number, number, number, number, number, number, More?]
const rows = (...list: readonly Row[]): Part[] => list.map((row) => part(...row))
const both = (color: string, x: number, y: number, z: number, w: number, h: number, d: number, more?: More): Part[] =>
  [-1, 1].map((side) => part(color, x * side, y, z, w, h, d, more))

// --- animals ---------------------------------------------------------------
type Build = {
  coat: string; limbs?: string; neck?: string; head?: string; ears?: string; nose?: string; tail?: string
  // Width, height and length of the body; height and width of a leg; the head.
  body: Vec; leg: readonly [number, number]; skull: Vec
  rise?: number; lean?: number; tailLong?: number; biped?: boolean; earless?: boolean
  extra?: Part[]
}
function beast({ coat, limbs = coat, neck = coat, head = coat, ears = limbs, nose, tail = limbs, body: [bw, bh, bl], leg: [lh, lw], skull,
  rise = 0, lean = 0, tailLong = 0, biped, earless, extra = [] }: Build): Part[] {
  const top = lh + bh
  const parts = [part(coat, 0, lh + bh / 2, 0, bw, bh, bl)]
  for (const x of [-1, 1] as const) {
    for (const z of biped ? [0] : [-1, 1]) {
      parts.push(part(limbs, x * (bw / 2 - lw / 2), lh / 2, z * (bl / 2 - lw / 2), lw, lh, lw, { leg: (x * (z || 1)) as 1 | -1 }))
    }
  }
  const hz = bl / 2 + lean
  const hy = top - bh * 0.25 + rise
  if (rise) {
    parts.push(part(neck, 0, top - bh * 0.3 + rise / 2, bl / 2 - 0.05 + lean / 2, skull[0] * 0.62, rise + bh * 0.2, skull[0] * 0.7, { turn: [Math.atan2(lean, rise), 0, 0] }))
  }
  parts.push(part(head, 0, hy, hz + skull[2] / 2 - 0.05, ...skull))
  parts.push(...both('#1d1712', skull[0] / 2, hy + skull[1] * 0.15, hz + skull[2] * 0.55, 0.05, skull[1] * 0.18, skull[2] * 0.14))
  if (!earless) parts.push(...both(ears, skull[0] * 0.42, hy + skull[1] * 0.6, hz + 0.02, skull[0] * 0.28, skull[1] * 0.35, 0.07))
  if (nose) parts.push(part(nose, 0, hy - skull[1] * 0.18, hz + skull[2] * 0.98, skull[0] * 0.8, skull[1] * 0.5, skull[2] * 0.22))
  if (tailLong) parts.push(part(tail, 0, top - tailLong / 2 - 0.05, -bl / 2 - 0.05, 0.09, tailLong, 0.09))
  return [...parts, ...extra]
}
const stripes = (color: string, count: number, w: number, h: number, long: number, y: number): Part[] =>
  Array.from({ length: count }, (_, i) => part(color, 0, y, -long / 2 + (i + 0.6) * long / count, w + 0.03, h * 0.96, long / count * 0.38))

export const animalParts: Record<AnimalId, Part[]> = {
  voi: beast({ coat: '#8d9399', body: [1.7, 1.7, 2.7], leg: [1.35, 0.55], skull: [1.15, 1.15, 0.95], earless: true, tailLong: 1, extra: rows(
    ['#7d838a', -0.95, 2.65, 1.55, 0.75, 1.15, 0.12, { turn: [0, 0.35, 0] }], ['#7d838a', 0.95, 2.65, 1.55, 0.75, 1.15, 0.12, { turn: [0, -0.35, 0] }],
    ['#8d9399', 0, -0.27, 0, 0.36, 0.68, 0.36, { trunk: true }], ['#f6efdc', -0.38, 2, 2.45, 0.12, 0.12, 0.7], ['#f6efdc', 0.38, 2, 2.45, 0.12, 0.12, 0.7]) }),
  huou: beast({ coat: '#e2a24b', limbs: '#b9783a', body: [0.8, 0.95, 1.6], leg: [2, 0.22], rise: 2.1, lean: 0.5, skull: [0.38, 0.38, 0.72], nose: '#f1cf96', tailLong: 0.8, extra: rows(
    ['#9c5a2c', 0.41, 2.6, 0.3, 0.03, 0.4, 0.4], ['#9c5a2c', -0.41, 2.5, -0.3, 0.03, 0.4, 0.4], ['#9c5a2c', 0.41, 2.45, -0.45, 0.03, 0.3, 0.3], ['#9c5a2c', -0.41, 2.6, 0.4, 0.03, 0.3, 0.3],
    ['#5b3a26', -0.1, 4.98, 1.35, 0.06, 0.28, 0.06], ['#5b3a26', 0.1, 4.98, 1.35, 0.06, 0.28, 0.06]) }),
  vang: beast({ coat: '#f4f1e8', body: [0.62, 0.7, 1.35], leg: [0.85, 0.17], rise: 0.5, lean: 0.25, skull: [0.3, 0.36, 0.66], nose: '#2a2523', tailLong: 0.6, tail: '#2a2523',
    extra: [...stripes('#2a2523', 6, 0.62, 0.7, 1.35, 1.2), part('#2a2523', 0, 1.95, 0.72, 0.1, 0.5, 0.2)] }),
  dadieu: beast({ coat: '#2c2726', limbs: '#d9a58c', neck: '#d9a58c', head: '#d9a58c', biped: true, body: [0.7, 0.62, 0.95], leg: [1.1, 0.13], rise: 1.05, lean: 0.2, earless: true, skull: [0.24, 0.24, 0.3], nose: '#e58a3c',
    extra: rows(['#f4f1e8', 0, 1.55, -0.6, 0.5, 0.4, 0.35]) }),
  sutu: beast({ coat: '#d99a45', body: [0.72, 0.68, 1.5], leg: [0.68, 0.24], skull: [0.55, 0.52, 0.55], nose: '#f2d9a6', head: '#e0a552', tailLong: 0.7, tail: '#7a4420',
    extra: rows(['#7a4420', 0, 1.24, 0.72, 1.05, 1.05, 0.34]) }),
  tegiac: beast({ coat: '#8a8580', body: [1.15, 1.05, 2.1], leg: [0.75, 0.36], skull: [0.66, 0.66, 0.95], tailLong: 0.5,
    extra: rows(['#efe6d2', 0, 2.05, 1.95, 0.16, 0.62, 0.18, { turn: [0.25, 0, 0] }], ['#efe6d2', 0, 1.95, 1.6, 0.12, 0.3, 0.14]) }),
  hama: beast({ coat: '#8b6f78', limbs: '#77606a', body: [1.25, 1.05, 2.05], leg: [0.45, 0.36], skull: [0.82, 0.72, 0.7], nose: '#a98790', tailLong: 0.25 }),
  honghac: beast({ coat: '#ff9aa2', limbs: '#e8707c', biped: true, body: [0.32, 0.34, 0.6], leg: [0.95, 0.06], rise: 0.75, lean: 0.12, earless: true, skull: [0.17, 0.18, 0.2], nose: '#2a2523' }),
  casau: beast({ coat: '#5b7342', limbs: '#4b6136', body: [0.8, 0.38, 1.9], leg: [0.24, 0.24], earless: true, skull: [0.52, 0.28, 1.15],
    extra: rows(['#5b7342', 0, 0.42, -1.6, 0.42, 0.26, 1.5], ['#46592f', 0, 0.66, 0, 0.3, 0.12, 1.7], ['#f6efdc', 0, 0.4, 1.7, 0.55, 0.06, 0.8]) }),
  khi: beast({ coat: '#8a5a35', limbs: '#7a4d2c', body: [0.36, 0.42, 0.5], leg: [0.36, 0.13], skull: [0.4, 0.38, 0.32], nose: '#e8bd94', ears: '#e8bd94',
    extra: rows(['#7a4d2c', 0, 0.85, -0.36, 0.08, 0.75, 0.08, { turn: [0.5, 0, 0] }]) }),
  ho: beast({ coat: '#e8873a', body: [0.68, 0.66, 1.6], leg: [0.66, 0.24], skull: [0.56, 0.52, 0.5], nose: '#fff3df', tailLong: 0.85, extra: stripes('#2a2523', 6, 0.68, 0.66, 1.6, 1) }),
  heovoi: beast({ coat: '#33302f', body: [0.7, 0.7, 1.35], leg: [0.5, 0.2], skull: [0.4, 0.42, 0.55],
    extra: rows(['#f1ece0', 0, 0.88, -0.32, 0.74, 0.72, 0.75], ['#33302f', 0, 0.85, 1.3, 0.18, 0.18, 0.3]) }),
  gautruc: beast({ coat: '#f7f3ea', limbs: '#25211f', body: [0.95, 0.85, 1.15], leg: [0.4, 0.34], skull: [0.74, 0.64, 0.55],
    extra: rows(['#25211f', 0, 0.9, 0.42, 0.98, 0.88, 0.32], ['#25211f', -0.2, 1.15, 1.1, 0.2, 0.2, 0.05], ['#25211f', 0.2, 1.15, 1.1, 0.2, 0.2, 0.05]) }),
  nai: beast({ coat: '#b9743f', body: [0.46, 0.52, 1.05], leg: [0.8, 0.12], rise: 0.45, lean: 0.18, skull: [0.26, 0.28, 0.46], nose: '#f1dcc0', tailLong: 0.2, tail: '#ffffff',
    extra: rows(['#7b5534', -0.18, 2.15, 0.75, 0.05, 0.55, 0.05, { turn: [0, 0, 0.35] }], ['#7b5534', 0.18, 2.15, 0.75, 0.05, 0.55, 0.05, { turn: [0, 0, -0.35] }]) }),
  canhcut: beast({ coat: '#262b33', limbs: '#f0a03a', biped: true, body: [0.42, 0.62, 0.36], leg: [0.12, 0.14], earless: true, skull: [0.32, 0.28, 0.3], nose: '#f0a03a',
    extra: rows(['#fbfaf4', 0, 0.42, 0.17, 0.32, 0.52, 0.08], ['#262b33', -0.25, 0.45, 0, 0.07, 0.45, 0.22], ['#262b33', 0.25, 0.45, 0, 0.07, 0.45, 0.22]) }),
  gautrang: beast({ coat: '#fbf8ee', limbs: '#efeadb', body: [0.95, 0.88, 1.8], leg: [0.62, 0.34], skull: [0.55, 0.52, 0.7], nose: '#3a3734' }),
  denui: beast({ coat: '#e9e2d2', body: [0.5, 0.56, 0.95], leg: [0.58, 0.15], rise: 0.2, skull: [0.3, 0.34, 0.42], tailLong: 0.18,
    extra: rows(['#5b4c3e', -0.11, 1.75, 0.4, 0.08, 0.6, 0.1, { turn: [-0.7, 0, 0] }], ['#5b4c3e', 0.11, 1.75, 0.4, 0.08, 0.6, 0.1, { turn: [-0.7, 0, 0] }]) }),
  gaunau: beast({ coat: '#6d4529', body: [0.95, 0.9, 1.65], leg: [0.58, 0.33], skull: [0.6, 0.55, 0.6], nose: '#b98b5e' }),
  lacda: beast({ coat: '#cf9a5b', body: [0.72, 0.8, 1.5], leg: [1.15, 0.2], rise: 0.75, lean: 0.55, skull: [0.34, 0.34, 0.6], nose: '#e6c08c', tailLong: 0.5,
    extra: rows(['#bd8849', 0, 2.15, -0.35, 0.5, 0.5, 0.45], ['#bd8849', 0, 2.15, 0.35, 0.5, 0.5, 0.45]) }),
  cay: beast({ coat: '#c79a68', biped: true, body: [0.2, 0.5, 0.18], leg: [0.12, 0.08], skull: [0.2, 0.18, 0.24], nose: '#4a372a', tailLong: 0.2 }),
  trau: beast({ coat: '#4b4a4d', body: [0.95, 0.92, 1.7], leg: [0.62, 0.27], skull: [0.5, 0.5, 0.66], nose: '#6b686b', tailLong: 0.7,
    extra: rows(['#cfc6b4', -0.55, 1.75, 0.9, 0.7, 0.12, 0.14, { turn: [0, 0, -0.25] }], ['#cfc6b4', 0.55, 1.75, 0.9, 0.7, 0.12, 0.14, { turn: [0, 0, 0.25] }]) }),
  cuu: beast({ coat: '#fbf5e6', limbs: '#3a332f', head: '#3a332f', body: [0.75, 0.7, 1], leg: [0.36, 0.14], skull: [0.32, 0.36, 0.4] }),
  saola: beast({ coat: '#7d5233', limbs: '#4c3325', body: [0.5, 0.56, 1.1], leg: [0.72, 0.14], rise: 0.35, lean: 0.2, skull: [0.27, 0.3, 0.46], nose: '#f4ead8', tailLong: 0.25, tail: '#f4ead8', extra: rows(
    ['#2b211c', -0.08, 2.02, 0.62, 0.05, 0.85, 0.05, { turn: [-0.55, 0, 0] }], ['#2b211c', 0.08, 2.02, 0.62, 0.05, 0.85, 0.05, { turn: [-0.55, 0, 0] }],
    ['#f4ead8', 0.145, 1.53, 0.98, 0.02, 0.05, 0.22], ['#f4ead8', -0.145, 1.53, 0.98, 0.02, 0.05, 0.22]) }),
  vooc: beast({ coat: '#8d9095', limbs: '#a8432c', head: '#e9b27a', body: [0.36, 0.44, 0.48], leg: [0.4, 0.13], skull: [0.36, 0.36, 0.28], ears: '#3a3738', extra: rows(
    ['#f7f4ea', 0, 0.86, 0.5, 0.3, 0.16, 0.1], ['#3a3738', 0, 1.13, 0.3, 0.38, 0.12, 0.26], ['#f7f4ea', 0, 0.9, -0.4, 0.07, 0.95, 0.07, { turn: [0.5, 0, 0] }]) }),
  tete: beast({ coat: '#9b7449', limbs: '#7b5a39', head: '#b99468', body: [0.5, 0.42, 0.8], leg: [0.2, 0.16], skull: [0.24, 0.22, 0.42], earless: true, extra: rows(
    ['#b38a58', 0, 0.62, 0.22, 0.44, 0.06, 0.24], ['#b38a58', 0, 0.64, -0.06, 0.44, 0.06, 0.24], ['#b38a58', 0, 0.62, -0.32, 0.4, 0.06, 0.2], ['#8a6640', 0, 0.3, -0.72, 0.34, 0.18, 0.7], ['#b38a58', 0, 0.41, -0.7, 0.26, 0.05, 0.5]) }),
  gaudo: beast({ coat: '#c4552a', limbs: '#33231f', head: '#d8693a', ears: '#fff3e2', nose: '#fff3e2', body: [0.46, 0.42, 0.74], leg: [0.26, 0.17], skull: [0.44, 0.36, 0.32], extra: rows(
    ['#c4552a', 0, 0.55, -0.62, 0.24, 0.24, 0.56], ['#f0a566', 0, 0.55, -0.56, 0.26, 0.26, 0.12], ['#f0a566', 0, 0.55, -0.8, 0.25, 0.25, 0.1]) }),
  hotrang: beast({ coat: '#fbf8f1', ears: '#8b7568', tail: '#8b7568', body: [0.68, 0.66, 1.6], leg: [0.66, 0.24], skull: [0.56, 0.52, 0.5], nose: '#f3b7b0', tailLong: 0.85, extra: stripes('#8b7568', 5, 0.68, 0.66, 1.6, 1) }),
  cong: beast({ coat: '#1f62b8', limbs: '#8d7a62', neck: '#2476cf', head: '#2476cf', biped: true, body: [0.36, 0.36, 0.62], leg: [0.42, 0.07], rise: 0.5, lean: 0.12, earless: true, skull: [0.17, 0.18, 0.2], nose: '#d9cdb4', extra: rows(
    ['#7fe0d0', 0, 1.36, 0.42, 0.04, 0.2, 0.14], ['#1f8f6a', 0, 0.55, -0.75, 0.26, 0.12, 1],
    ['#1f8f6a', 0, 0.62, 0, 0.5, 1.2, 0.06, { fan: true }], ['#1f8f6a', 0.42, 0.5, 0.01, 0.4, 1.15, 0.06, { fan: true, turn: [0, 0, -0.55] }], ['#1f8f6a', -0.42, 0.5, 0.01, 0.4, 1.15, 0.06, { fan: true, turn: [0, 0, 0.55] }],
    ['#2aa87a', 0.62, 0.22, 0.02, 0.34, 1, 0.06, { fan: true, turn: [0, 0, -1.1] }], ['#2aa87a', -0.62, 0.22, 0.02, 0.34, 1, 0.06, { fan: true, turn: [0, 0, 1.1] }],
    ['#f2c14a', 0, 1.02, 0.05, 0.2, 0.2, 0.05, { fan: true }], ['#f2c14a', 0.64, 0.82, 0.05, 0.18, 0.18, 0.05, { fan: true }], ['#f2c14a', -0.64, 0.82, 0.05, 0.18, 0.18, 0.05, { fan: true }], ['#f2c14a', 0.94, 0.36, 0.05, 0.17, 0.17, 0.05, { fan: true }], ['#f2c14a', -0.94, 0.36, 0.05, 0.17, 0.17, 0.05, { fan: true }],
    ['#2350c9', 0, 1.02, 0.08, 0.1, 0.1, 0.04, { fan: true }], ['#2350c9', 0.64, 0.82, 0.08, 0.09, 0.09, 0.04, { fan: true }], ['#2350c9', -0.64, 0.82, 0.08, 0.09, 0.09, 0.04, { fan: true }]) }),
  chuottui: beast({ coat: '#b97845', limbs: '#a4663a', biped: true, body: [0.52, 0.86, 0.5], leg: [0.42, 0.18], rise: 0.22, lean: 0.06, skull: [0.27, 0.28, 0.42], nose: '#e8c49b', extra: rows(
    ['#e8c49b', 0, 0.8, 0.23, 0.34, 0.6, 0.08], ['#a4663a', 0, 0.36, -0.62, 0.2, 0.2, 0.95, { turn: [0.25, 0, 0] }], ['#a4663a', -0.2, 0.98, 0.36, 0.1, 0.1, 0.34], ['#a4663a', 0.2, 0.98, 0.36, 0.1, 0.1, 0.34],
    ['#a4663a', -0.09, 1.78, 0.28, 0.09, 0.3, 0.06], ['#a4663a', 0.09, 1.78, 0.28, 0.09, 0.3, 0.06]) }),
  ruabien: beast({ coat: '#3f7f63', limbs: '#6fa27a', head: '#6fa27a', body: [1, 0.36, 1.15], leg: [0.12, 0.3], skull: [0.3, 0.26, 0.36], earless: true, extra: rows(
    ['#57987a', 0, 0.52, 0, 0.7, 0.16, 0.8], ['#e9dfb6', 0, 0.16, 0, 0.86, 0.1, 1], ['#6fa27a', -0.72, 0.2, 0.36, 0.62, 0.08, 0.3], ['#6fa27a', 0.72, 0.2, 0.36, 0.62, 0.08, 0.3]) }),
  haicau: beast({ coat: '#76808c', limbs: '#5d6672', body: [0.62, 0.52, 1.2], leg: [0.14, 0.24], rise: 0.28, lean: 0.1, skull: [0.4, 0.38, 0.4], nose: '#c9cfd6', earless: true, extra: rows(
    ['#5d6672', 0, 0.3, -0.85, 0.36, 0.2, 0.6], ['#5d6672', -0.2, 0.26, -1.2, 0.26, 0.08, 0.3], ['#5d6672', 0.2, 0.26, -1.2, 0.26, 0.08, 0.3], ['#c9cfd6', 0, 0.3, 0.2, 0.5, 0.24, 0.7]) }),
  rongdat: beast({ coat: '#77684f', limbs: '#5f523e', body: [0.62, 0.42, 1.6], leg: [0.32, 0.22], skull: [0.36, 0.28, 0.72], earless: true, extra: rows(
    ['#6c5e47', 0, 0.46, -1.45, 0.32, 0.26, 1.4], ['#5f523e', 0, 0.77, 0, 0.16, 0.08, 1.4], ['#e8604a', 0, 0.56, 1.72, 0.07, 0.03, 0.4]) }),
  ruadat: beast({ coat: '#5c5442', limbs: '#8b8168', head: '#8b8168', body: [1.05, 0.56, 1.3], leg: [0.34, 0.3], rise: 0.12, lean: 0.12, skull: [0.27, 0.26, 0.36], earless: true, extra: rows(
    ['#716750', 0, 0.98, 0, 0.8, 0.26, 0.98], ['#83785f', 0, 1.14, 0, 0.46, 0.14, 0.56], ['#4b4435', 0, 0.42, 0, 1.12, 0.12, 1.36]) }),
  okapi: beast({ coat: '#6b3826', limbs: '#f3ece0', neck: '#6b3826', head: '#6b3826', body: [0.6, 0.7, 1.3], leg: [0.95, 0.18], rise: 0.75, lean: 0.4, skull: [0.32, 0.34, 0.6], nose: '#2a2320', tailLong: 0.5, extra: rows(
    ...[-1, 1].flatMap((x) => [-1, 1].flatMap((z) => [0.75, 0.5].map((y): Row => ['#33211b', x * 0.21, y, z * 0.56, 0.2, 0.1, 0.2, { leg: (x * z) as 1 | -1 }]))),
    ['#f3ece0', 0, 1.16, -0.58, 0.62, 0.08, 0.2], ['#f3ece0', 0, 1.36, -0.58, 0.62, 0.08, 0.2]) }),
  baotuyet: beast({ coat: '#d9dce0', body: [0.6, 0.56, 1.4], leg: [0.5, 0.24], skull: [0.46, 0.44, 0.42], nose: '#ffffff', extra: rows(
    ['#d9dce0', 0, 0.78, -1.15, 0.2, 0.2, 1, { turn: [-0.35, 0, 0] }], ['#5b6068', 0.3, 0.92, 0.3, 0.03, 0.16, 0.2], ['#5b6068', -0.3, 0.84, 0.1, 0.03, 0.16, 0.2], ['#5b6068', 0.3, 0.8, -0.2, 0.03, 0.16, 0.2], ['#5b6068', -0.3, 0.92, -0.4, 0.03, 0.16, 0.2],
    ['#5b6068', 0.12, 1.07, 0.2, 0.18, 0.03, 0.18], ['#5b6068', -0.12, 1.07, -0.2, 0.18, 0.03, 0.18], ['#5b6068', 0, 0.98, -1.56, 0.22, 0.22, 0.14, { turn: [-0.35, 0, 0] }]) }),
}
// The parts of an animal that move as one: its body, the two leg pairs and, for some,
// a link of the trunk or a fan.
export const animalGroups = ['body', 'one', 'two', 'trunk', 'fan'] as const
export const groupParts = (id: AnimalId, group: typeof animalGroups[number]): Part[] =>
  animalParts[id].filter(({ leg, trunk, fan }) => group === 'trunk' ? trunk : group === 'fan' ? fan : !trunk && !fan && leg === (group === 'body' ? undefined : group === 'one' ? 1 : -1))
export const groupsOf = (id: AnimalId) => animalGroups.filter((group) => groupParts(id, group).length)
// The leg pairs hang from here.
export const hipOf = (id: AnimalId): number => Math.max(...animalParts[id].filter(({ leg }) => leg).map(({ size }) => size[1])) + 0.05
export const heightOf = (id: AnimalId): number => Math.max(...animalParts[id].filter(({ fan }) => !fan).map(({ at, size }) => at[1] + size[1] / 2))
export const softnessOf = (id: AnimalId): number => Math.min(0.4, animalParts[id][0].size[0] * 0.29)

// --- cars ------------------------------------------------------------------
const bar = '#3a332d'
const glass = '#23323a'
const dark = '#2b2624'
function jeep(paint: string): Part[] {
  return [
    ...rows([paint, 0, 0.95, -0.1, 1.9, 0.7, 3.9], [paint, 0, 1.35, 1.35, 1.8, 0.3, 1.1], ['#f6efdc', 0, 1, 1.88, 1.5, 0.3, 0.08], [dark, 0, 0.6, 1.95, 1.9, 0.24, 0.2],
      ['#6b4a33', 0, 1.35, 0.35, 1.5, 0.3, 0.6], ['#6b4a33', 0, 1.7, 0.05, 1.5, 0.6, 0.16], ['#6b4a33', 0, 1.35, -1, 1.5, 0.3, 0.6], ['#6b4a33', 0, 1.7, -1.35, 1.5, 0.6, 0.16], ['#ffe9bf', 0, 2.75, -0.5, 2, 0.12, 2.9]),
    ...[0, 1, 2, 3].map((i) => part('#2f5d3a', 0, 2.83, -1.65 + i * 0.75, 2, 0.06, 0.34)),
    ...[0.85, -0.5, -1.9].flatMap((z) => both(bar, 0.92, 2, z, 0.08, 1.5, 0.08)), ...both(bar, 0.92, 1.9, -0.5, 0.06, 0.06, 2.8),
    ...both('#ffe9bf', 0.6, 1.1, 1.92, 0.26, 0.26, 0.08), ...both(paint, 0.98, 0.98, 1.25, 0.3, 0.2, 1.25), ...both(paint, 0.98, 0.98, -1.3, 0.3, 0.2, 1.25),
  ]
}
const buggy = '#d8492f'
const white = '#f4f1e8'
const teal = '#3fa7a0'
export const jeepPaint = '#e0a23c'
export const parkedJeepPaint = '#7c8f5a'
export const carParts: Record<CarId | 'parked', Part[]> = {
  jeep: jeep(jeepPaint),
  parked: jeep(parkedJeepPaint),
  buggy: [
    ...rows([buggy, 0, 0.8, -0.1, 1.5, 0.42, 3.2], [buggy, 0, 1.02, 1.15, 1.1, 0.3, 1.3, { turn: [0.18, 0, 0] }], [dark, 0, 1.15, -0.25, 1.3, 0.35, 0.7], [dark, 0, 1.55, -0.6, 1.3, 0.75, 0.2],
      ['#f6d36b', 0, 2, -1.85, 2, 0.12, 0.55, { turn: [-0.2, 0, 0] }], ['#5a534d', 0, 1.1, -1.45, 0.9, 0.55, 0.7], ['#ffe9bf', 0, 1.08, 1.85, 0.9, 0.14, 0.1]),
    ...both(bar, 0.68, 1.65, 0.35, 0.1, 1.3, 0.1, { turn: [-0.35, 0, 0] }), ...both(bar, 0.68, 1.6, -0.85, 0.1, 1.35, 0.1), ...both(bar, 0.68, 2.24, -0.3, 0.1, 0.1, 1.25),
    ...rows([bar, 0, 2.24, 0.28, 1.4, 0.1, 0.1], [bar, 0, 2.24, -0.88, 1.4, 0.1, 0.1]), ...both('#b9b2a6', 0.32, 1.35, -1.9, 0.16, 0.16, 0.7, { turn: [0.5, 0, 0] }),
    ...both(buggy, 0.93, 1.05, -1.25, 0.34, 0.18, 1), ...both('#fff3c4', 0.45, 1.12, 1.74, 0.24, 0.24, 0.1),
  ],
  truck: [
    ...rows([white, 0, 1.55, -0.35, 2.15, 1.6, 3.6], [white, 0, 1.25, 1.6, 2, 1, 0.95], [dark, 0, 0.68, 0, 2.2, 0.3, 4.3], [white, 0, 2.75, -0.45, 1.95, 0.9, 3], [glass, 0, 2.72, 1.07, 1.65, 0.55, 0.06], [dark, 0, 3.24, -0.45, 1.7, 0.12, 2.6]),
    ...Array.from({ length: 6 }, (_, i) => part('#2a2523', 0, 1.62, -1.95 + i * 0.58, 2.19, 1.35, 0.2)), ...both(glass, 0.985, 2.72, -0.4, 0.06, 0.5, 2.4),
    ...Array.from({ length: 5 }, (_, i) => both(dark, 1.02, 2.72, -1.4 + i * 0.5, 0.05, 0.55, 0.07)).flat(), ...rows(['#5a534d', 0, 1.1, 2.2, 2.1, 0.2, 0.16], ['#5a534d', 0, 1.55, 2.2, 1.8, 0.14, 0.14]),
    ...both('#5a534d', 0.65, 1.25, 2.2, 0.14, 0.9, 0.16), ...both('#fff3c4', 0.72, 1.4, 2.09, 0.3, 0.3, 0.08),
  ],
  volt: [
    ...rows([teal, 0, 0.95, 0, 1.86, 0.62, 3.9], [teal, 0, 1.35, 1.1, 1.6, 0.3, 1.3, { turn: [0.12, 0, 0] }], ['#dff3ef', 0, 0.72, 0, 1.92, 0.16, 3.95], [glass, 0, 1.75, -0.45, 1.5, 0.75, 2.1], [teal, 0, 2.2, -0.45, 1.55, 0.16, 2], ['#f6d36b', 0, 1.02, 1.97, 1.5, 0.1, 0.06]),
    ...both('#dff3ef', 0.6, 1.12, 1.96, 0.34, 0.14, 0.06), ...both('#f6d36b', 0.945, 0.98, 0, 0.03, 0.12, 2.6),
    ...[0, 1, 2].map((i) => part('#c98a4a', 0, 2.38 + i * 0.13, -0.45, 0.62 - i * 0.12, 0.09, 0.62 - i * 0.12)), part('#ffe25e', 0, 2.86, -0.45, 0.34, 0.34, 0.34),
  ],
}
export const carSoftness = (id: CarId | 'parked') => id === 'volt' ? 0.22 : 0.15
export const driverSeat = { y: 0.72, z: 0.35 }
export const carRoof = (id: CarId) => cars[id].roof

// --- goods -----------------------------------------------------------------
export const goodParts: Record<GoodId, Part[]> = {
  fruit: rows(['#e0453a', 0, 0.18, 0, 0.4, 0.36, 0.4], ['#5b8a3a', 0, 0.42, 0, 0.12, 0.14, 0.12]),
  fish: rows(['#7fb6c9', 0, 0.16, 0, 0.2, 0.26, 0.55], ['#a9d3de', 0, 0.12, 0.05, 0.21, 0.14, 0.4], ['#5f97ab', 0, 0.18, -0.36, 0.06, 0.32, 0.2], ['#1d1712', 0.11, 0.2, 0.18, 0.02, 0.05, 0.05], ['#1d1712', -0.11, 0.2, 0.18, 0.02, 0.05, 0.05]),
  air: rows(['#d8492f', 0, 0.35, 0, 0.4, 0.7, 0.4], [dark, 0, 0.76, 0, 0.2, 0.14, 0.2], ['#f6d36b', 0, 0.88, 0.2, 0.24, 0.24, 0.4], ['#f6d36b', 0, 0.88, 0.48, 0.5, 0.5, 0.16]),
  zebra: [
    ...rows(['#d8492f', 0, 0.12, 0, 1, 0.24, 1.4], [white, 0, 1.25, 0, 0.85, 0.85, 1.35], [white, 0, 1.85, 0.75, 0.42, 0.9, 0.42], [white, 0, 2.2, 1, 0.44, 0.42, 0.7], ['#2a2523', 0, 2.12, 1.33, 0.36, 0.3, 0.16], ['#ff8fa0', 0, 1.5, -0.72, 0.14, 0.14, 0.16]),
    ...stripes('#2a2523', 5, 0.85, 0.85, 1.35, 1.25), ...both('#1d1712', 0.23, 2.28, 1.05, 0.03, 0.12, 0.12), ...both(white, 0.28, 0.55, -0.4, 0.28, 0.7, 0.28), ...both(white, 0.28, 0.55, 0.4, 0.28, 0.7, 0.28),
  ],
  shoes: [-0.22, 0.22].flatMap((x) => rows(['#ffffff', x, 0.06, 0, 0.3, 0.12, 0.85], ['#3f7bb8', x, 0.22, -0.08, 0.28, 0.22, 0.62], ['#3f7bb8', x, 0.38, -0.26, 0.26, 0.26, 0.28], ['#f6d36b', x, 0.24, 0.06, 0.3, 0.06, 0.3])),
}
export const goodSoftness = (id: GoodId) => id === 'zebra' ? 0.28 : 0.12

// --- plants and rocks --------------------------------------------------------
const leaves = (colors: readonly string[], count: number, y: number, long: number, wide: number, rise: number, droop: number, from = 0): Part[] =>
  Array.from({ length: count }, (_, i) => part(colors[i % colors.length], 0, y, 0, long, rise, wide, { shape: 'leaf', droop, angle: from + i / count * 2 * Math.PI }))
export const floraParts: Record<FloraId, Part[]> = {
  acacia: rows(['#6f4d31', 0, 1.7, 0, 0.36, 3.4, 0.36], ['#6f4d31', 0.62, 2.9, 0, 0.2, 1.7, 0.2, { turn: [0, 0, -0.8] }], ['#6f4d31', -0.5, 3, 0.2, 0.17, 1.4, 0.17, { turn: [0, 0, 0.75] }],
    ['#7f9139', 0, 3.8, 0, 4.2, 0.6, 3.4], ['#8f9f42', 0.5, 4.2, 0.3, 3, 0.55, 2.6], ['#9dac4c', -1.1, 4, -0.5, 2, 0.5, 1.8]),
  co: [...leaves(['#e8cb74', '#d2ab4e', '#c89d43'], 6, 0, 0.42, 0.1, 0.95, 0.35), ...leaves(['#e8cb74'], 3, 0, 0.2, 0.09, 0.95, 0.2, 0.5)],
  // Grey boulders in the grass.
  ghe: [...rows(['#8d8b86', 0, 0.42, 0, 1.5, 0.95, 1.2, { turn: [0, 0.3, 0.08] }], ['#a5a39d', 0.72, 0.28, 0.42, 0.8, 0.62, 0.72, { turn: [0, -0.4, 0] }], ['#7b7974', -0.7, 0.2, 0.4, 0.6, 0.44, 0.55, { turn: [0, 0.6, 0] }]),
    ...leaves(['#c9a84a', '#b0963f'], 5, 0, 0.95, 0.1, 0.55, 0.3)],
  lau: [...leaves(['#5d8a3c', '#7ba34a'], 5, 0, 0.4, 0.11, 1.7, 0.5), ...rows(['#5d8a3c', 0, 0.6, 0, 0.05, 1.3, 0.05], ['#7a4d2c', 0, 1.3, 0, 0.13, 0.34, 0.13])],
  xrong: rows(['#4f8a4c', 0, 1.2, 0, 0.52, 2.4, 0.52, { top: 0.86 }], ['#5a9756', 0.5, 1.25, 0, 0.7, 0.3, 0.3], ['#5a9756', 0.78, 1.7, 0, 0.32, 1, 0.32, { top: 0.86 }],
    ['#5a9756', -0.42, 0.95, 0, 0.55, 0.28, 0.28], ['#5a9756', -0.64, 1.3, 0, 0.29, 0.8, 0.29, { top: 0.86 }], ['#f07f8f', 0, 2.48, 0, 0.3, 0.2, 0.3]),
  // Sandstone in clear bands, wider above than at its worn foot.
  da: rows(['#a8623a', 0, 0.35, 0, 1.9, 0.7, 1.5], ['#e2b07c', 0, 0.85, 0, 2.15, 0.34, 1.75], ['#bf7645', 0.05, 1.25, 0, 2, 0.5, 1.6], ['#e8bd8b', 0, 1.64, 0.02, 2.3, 0.3, 1.85], ['#b56c40', 0.15, 2.05, 0.04, 1.6, 0.56, 1.3], ['#e2b07c', 0.1, 2.46, 0.05, 1.8, 0.28, 1.45],
    ['#bf7645', 1.35, 0.2, 0.7, 0.6, 0.4, 0.55], ['#a8623a', -1.2, 0.16, -0.75, 0.45, 0.32, 0.45]),
  duoc: rows(['#5c4633', 0, 1.7, 0, 0.32, 2.4, 0.32], ['#5c4633', 0.5, 0.5, 0, 0.14, 1.4, 0.14, { turn: [0, 0, 0.6] }], ['#5c4633', -0.5, 0.5, 0.1, 0.14, 1.4, 0.14, { turn: [0, 0, -0.6] }],
    ['#5c4633', 0, 0.5, 0.5, 0.14, 1.4, 0.14, { turn: [-0.6, 0, 0] }], ['#4c6e34', 0, 3.3, 0, 2.5, 1.3, 2.3], ['#5f8440', 0.5, 4, 0.2, 1.5, 0.9, 1.5], ['#567a3a', -0.9, 3.7, -0.4, 1.2, 0.9, 1.2]),
  rung: rows(['#5a3f2a', 0, 2.8, 0, 0.56, 5.6, 0.56], ['#2c662f', 0, 5.6, 0, 3.6, 1.9, 3.4], ['#3b7d38', 0.5, 7, 0.3, 2.5, 1.5, 2.5], ['#4c9245', -1.3, 5, 0.8, 1.7, 1.3, 1.6], ['#35722f', 1.4, 5.1, -0.8, 1.6, 1.2, 1.6]),
  duongxi: [...leaves(['#4f9a45', '#62ad52'], 7, 0.05, 0.95, 0.26, 0.9, 0.75), ...leaves(['#74bb5e'], 3, 0.05, 0.5, 0.2, 0.9, 0.4, 0.4)],
  tre: [...rows(['#a4bd58', 0, 3, 0, 0.17, 6, 0.17], ['#8fae4a', 0.5, 2.7, 0.3, 0.17, 5.4, 0.17, { turn: [0, 0, -0.06] }], ['#a4bd58', -0.4, 2.5, 0.4, 0.17, 5, 0.17, { turn: [0, 0, 0.07] }], ['#6d9c3d', 0, 5.6, 0.2, 1.3, 1, 1.2]),
    ...leaves(['#7fae4a', '#6d9c3d', '#8fbf55'], 7, 5.3, 1.5, 0.3, 0.5, 0.95), ...leaves(['#7fae4a', '#8fbf55'], 5, 4.3, 1.2, 0.26, 0.4, 0.75, 0.4)],
  thong: rows(['#5a4331', 0, 0.7, 0, 0.36, 1.4, 0.36], ['#3f6b58', 0, 1.8, 0, 2.6, 1, 2.6], ['#f7fafb', 0, 2.35, 0, 2.3, 0.16, 2.3], ['#3f6b58', 0, 2.9, 0, 1.8, 1, 1.8], ['#f7fafb', 0, 3.45, 0, 1.6, 0.16, 1.6], ['#3f6b58', 0, 3.9, 0, 1, 0.9, 1], ['#f7fafb', 0, 4.4, 0, 0.8, 0.16, 0.8]),
  bang: rows(['#bfe6f0', 0, 0.8, 0, 1.6, 1.6, 1.3, { turn: [0, 0.4, 0.12] }], ['#e4f6fa', 0.5, 1.4, 0.2, 0.7, 1.8, 0.7, { turn: [0.1, 0.2, -0.2] }]),
  tangda: rows(['#867b6f', 0, 0.8, 0, 2, 1.6, 1.7, { turn: [0, 0.3, 0] }], ['#a1968a', 0.4, 1.7, 0, 1.1, 0.9, 1]),
  cau: [...rows(['#8a6a48', 0, 2.6, 0, 0.28, 5.2, 0.28], ['#a98a5e', 0, 5.15, 0, 0.34, 0.4, 0.34]), ...leaves(['#5e9a3f', '#6dab49'], 8, 5.3, 2, 0.5, 1.1, 1.75), ...leaves(['#7dbb57'], 4, 5.35, 1.3, 0.4, 1.3, 1, 0.4)],
  mo: rows(['#4a4336', 0, 2.4, 0, 0.7, 4.8, 0.7], ['#6f9a58', 0.06, 1.4, 0.05, 0.78, 1.1, 0.78], ['#4a4336', 0.8, 3.7, 0, 0.26, 2, 0.26, { turn: [0, 0, -0.9] }],
    ['#4f7f57', 0, 5.1, 0, 3.4, 1.2, 3], ['#649468', 1.4, 4.6, 0.3, 1.8, 0.9, 1.7], ['#7fae7c', -0.6, 5.9, 0.2, 2, 0.9, 1.9], ['#8fb587', -1.3, 4.1, 0.9, 0.1, 1.3, 0.1], ['#8fb587', 1.7, 3.7, -0.4, 0.1, 1.2, 0.1]),
  baobab: rows(['#a5745a', 0, 2.2, 0, 2.1, 4.4, 2, { top: 0.72 }], ['#a5745a', 0.9, 4.7, 0, 0.4, 1.7, 0.4, { turn: [0, 0, -0.7] }], ['#a5745a', -0.9, 4.7, 0.2, 0.4, 1.7, 0.4, { turn: [0, 0, 0.7] }],
    ['#7f9450', 1.6, 5.4, 0, 1.9, 0.6, 1.7], ['#90a45a', -1.6, 5.4, 0.2, 1.9, 0.6, 1.7], ['#869b54', 0, 5.7, -0.5, 1.6, 0.6, 1.5]),
  hoa: [...leaves(['#5fa83f', '#76bb4c'], 5, 0, 0.42, 0.12, 0.5, 0.35),
    ...[['#ff7fae', 0, 0.78, 0], ['#ffffff', 0.34, 0.6, 0.18], ['#ffd34d', -0.3, 0.66, 0.24], ['#ff5d6c', 0.06, 0.56, -0.36]].flatMap(([color, x, y, z]) => (
      rows(['#5fa83f', x as number, (y as number) / 2, z as number, 0.05, y as number, 0.05], [color as string, x as number, y as number, z as number, 0.32, 0.12, 0.32], ['#ffe9a0', x as number, (y as number) + 0.08, z as number, 0.13, 0.08, 0.13])))],
  oaihuong: [...leaves(['#7fa06a', '#6c935c'], 5, 0, 0.4, 0.09, 0.55, 0.3), ...[[0, 0.95, 0], [0.24, 0.8, 0.12], [-0.22, 0.84, 0.14], [0.05, 0.76, -0.26], [-0.18, 0.72, -0.2]].map(([x, y, z], i) => part(i % 2 ? '#a77be6' : '#8a5fd3', x, y, z, 0.13, 0.5, 0.13))],
  anhdao: rows(['#6b4a3a', 0, 1.4, 0, 0.36, 2.8, 0.36], ['#6b4a3a', 0.6, 2.7, 0, 0.18, 1.4, 0.18, { turn: [0, 0, -0.8] }], ['#ffb3cf', 0, 3.5, 0, 3, 1.2, 2.7], ['#ffc9dd', 0.7, 4.3, 0.3, 1.9, 0.9, 1.8], ['#ff9dc0', -1, 3.9, -0.4, 1.6, 0.9, 1.5]),
  bui: leaves(['#c9b264', '#b39c50', '#d8c67c'], 8, 0, 0.45, 0.08, 0.6, 0.45),
  nam: rows(['#d9d2ee', 0, 1.2, 0, 0.42, 2.4, 0.42], ['#3fd8e6', 0, 2.6, 0, 2, 0.6, 2], ['#8df3f2', 0, 3, 0, 1.3, 0.4, 1.3], ['#d9d2ee', 0.9, 0.5, 0.4, 0.2, 1, 0.2], ['#c069f0', 0.9, 1.1, 0.4, 0.9, 0.34, 0.9], ['#f2b7ff', 0.9, 1.32, 0.4, 0.5, 0.2, 0.5]),
  vo: rows(['#f39a7c', 0, 0.1, 0, 0.62, 0.14, 0.16], ['#f39a7c', 0, 0.1, 0, 0.16, 0.14, 0.62], ['#fff1df', 0.6, 0.12, 0.4, 0.26, 0.2, 0.22]),
  bazan: rows(['#3b3539', 0, 1.1, 0, 0.9, 2.2, 0.9], ['#4a4247', 0.8, 0.8, 0.2, 0.8, 1.6, 0.8], ['#322c30', -0.7, 0.6, 0.4, 0.8, 1.2, 0.8], ['#ff7a3a', 0.4, 0.12, 0.55, 0.7, 0.1, 0.12]),
  chay: rows(['#2b2527', 0, 1.6, 0, 0.32, 3.2, 0.32], ['#2b2527', 0.4, 2.5, 0, 0.14, 1.2, 0.14, { turn: [0, 0, -0.8] }], ['#2b2527', -0.35, 2, 0.1, 0.13, 1, 0.13, { turn: [0, 0, 0.8] }], ['#ff8a45', 0, 0.35, 0.17, 0.1, 0.4, 0.03]),
}
// Half the width and the height a plant takes up, for the see-through effect.
export const floraBounds = (id: FloraId): readonly [number, number] => floraParts[id].reduce<[number, number]>(([wide, high], { at, size, shape }) => (
  shape === 'leaf' ? [Math.max(wide, size[0] * 0.8), Math.max(high, at[1] + size[1] * 0.6)]
    : [Math.max(wide, Math.max(Math.abs(at[0]) + size[0] / 2, Math.abs(at[2]) + size[2] / 2)), Math.max(high, at[1] + size[1] / 2)]
), [0, 0])
// Too low to hide anyone.
export const lowFlora: readonly FloraId[] = ['co', 'lau', 'duongxi', 'bui', 'vo', 'hoa', 'oaihuong']

// --- buildings, each round its own origin -------------------------------------
const wood = '#7a5233'
const thatch = '#d9b25c'
export const hutParts: Part[] = [
  ...[-1, 1].flatMap((x) => [-1, 1].map((z) => part(wood, x * 1.7, 2.2, z * 1.7, 0.26, 6.6, 0.26, { shape: 'post' }))),
  ...rows(['#a87447', 0, 2.6, 0, 4.2, 0.22, 4.2], [thatch, 0, 6.2, 0, 6, 1.7, 6, { shape: 'roof' }], ['#c79358', 0, 3.5, 2, 4, 0.14, 0.14], ['#c79358', 2, 3.5, 0, 0.14, 0.14, 4], ['#c79358', -2, 3.5, 0, 0.14, 0.14, 4], ['#a87447', 0, 1.2, -3, 1, 0.16, 4, { turn: [-0.75, 0, 0] }]),
]
export const gateParts: Part[] = [
  ...[-1, 1].flatMap((s) => rows(['#8d8378', 0, 0.6, s * 5.4, 1.8, 1.2, 1.8], [wood, 0, 3.6, s * 5.4, 0.9, 6, 0.9, { shape: 'post' }], ['#f6efdc', 0.2, 5.4, s * 3.9, 0.3, 0.36, 2.4, { turn: [s * 0.5, 0, 0] }], [thatch, 0, 7.1, s * 5.4, 2.6, 1.1, 2.6, { shape: 'roof' }])),
  ...rows([wood, 0, 6.2, 0, 0.7, 0.8, 12.6], ['#c4512d', 0.42, 6.2, 0, 0.12, 1.5, 7.6], ['#ffe9bf', 0.5, 6.2, 0, 0.08, 1.1, 7]),
  ...([[0, 6, 0.5], [-0.42, 6.45, 0.22], [-0.14, 6.6, 0.22], [0.14, 6.6, 0.22], [0.42, 6.45, 0.22]] as const).map(([z, y, s]) => part('#c4512d', 0.58, y, z, 0.1, s, s)),
]
// The counter faces +z.
export const boothParts: Part[] = rows(['#c4512d', 0, 1.1, 0, 4, 2.2, 3], ['#ffe9bf', 0, 2.7, 0, 3.8, 1, 2.8], ['#2b2117', -0.3, 2.7, 1.36, 2.4, 0.9, 0.12], ['#ffe9bf', 0, 2, 1.7, 3.4, 0.14, 0.7], [thatch, 0, 4, 0, 5.8, 1.5, 5, { shape: 'roof' }],
  ['#ffe9bf', 0, 5.2, 0.2, 2.6, 0.9, 0.16], ['#c4512d', 0, 5.05, 0.3, 0.34, 0.3, 0.08], ['#c4512d', -0.28, 5.32, 0.3, 0.15, 0.15, 0.08], ['#c4512d', -0.1, 5.42, 0.3, 0.15, 0.15, 0.08], ['#c4512d', 0.1, 5.42, 0.3, 0.15, 0.15, 0.08], ['#c4512d', 0.28, 5.32, 0.3, 0.15, 0.15, 0.08],
  ['#e0a552', 0.4, 2.55, 1.1, 0.5, 0.5, 0.4])
export const lionRockParts: Part[] = rows(['#a08a70', 0, 1.4, 0, 8, 2.8, 6], ['#b39c80', -1, 3.4, 0.4, 5, 1.6, 4], ['#c4ad90', 2, 4.6, 0, 6, 0.7, 3])

// --- turning parts into triangles ----------------------------------------------
const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
type Raw = { p: number[]; n: number[]; i: number[] }
const signs = [-1, 1] as const
const axes = [[1, 2], [2, 0], [0, 1]] as const

// Flat faces, with the bevels shaded smoothly between them.
function block(w: number, h: number, d: number, soft: number): Raw {
  const p: number[] = []
  const n: number[] = []
  const i: number[] = []
  const half = [w / 2, h / 2, d / 2]
  const id = (s: readonly number[], axis: number) => ((s[0] > 0 ? 1 : 0) + (s[1] > 0 ? 2 : 0) + (s[2] > 0 ? 4 : 0)) * 3 + axis
  for (let corner = 0; corner < 8; corner++) {
    const s = [corner & 1 ? 1 : -1, corner & 2 ? 1 : -1, corner & 4 ? 1 : -1]
    for (let axis = 0; axis < 3; axis++) {
      for (let k = 0; k < 3; k++) {
        p.push(s[k] * (half[k] - (k === axis ? 0 : soft)))
        n.push(k === axis ? s[k] : 0)
      }
    }
  }
  // Every face looks away from the middle. Babylon's front faces wind against their normal.
  const face = (a: number, b: number, c: number) => {
    const [A, B, C] = [a, b, c].map((v) => p.slice(v * 3, v * 3 + 3))
    const u = B.map((x, k) => x - A[k])
    const v = C.map((x, k) => x - A[k])
    const out = (u[1] * v[2] - u[2] * v[1]) * (A[0] + B[0] + C[0]) + (u[2] * v[0] - u[0] * v[2]) * (A[1] + B[1] + C[1]) + (u[0] * v[1] - u[1] * v[0]) * (A[2] + B[2] + C[2])
    if (out > 0) i.push(a, c, b)
    else i.push(a, b, c)
  }
  for (let axis = 0; axis < 3; axis++) {
    const [j, k] = axes[axis]
    const at = (e: number, a: number, b: number) => {
      const s = [0, 0, 0]
      s[axis] = e
      s[j] = a
      s[k] = b
      return s
    }
    for (const e of signs) {
      const v = [at(e, -1, -1), at(e, 1, -1), at(e, 1, 1), at(e, -1, 1)].map((s) => id(s, axis))
      face(v[0], v[1], v[2])
      face(v[0], v[2], v[3])
    }
    if (!soft) continue
    for (const a of signs) {
      for (const b of signs) {
        const [low, high] = signs.map((e) => [id(at(e, a, b), j), id(at(e, a, b), k)])
        face(low[0], low[1], high[1])
        face(low[0], high[1], high[0])
      }
    }
  }
  if (soft) for (let corner = 0; corner < 8; corner++) face(corner * 3, corner * 3 + 1, corner * 3 + 2)
  return { p, n, i }
}
function post(w: number, h: number, top: number): Raw {
  const p: number[] = []
  const n: number[] = []
  const i: number[] = []
  const sides = 10
  for (let s = 0; s < sides; s++) {
    const a = (s + 0.5) / sides * 2 * Math.PI
    const x = Math.cos(a)
    const z = Math.sin(a)
    p.push(x * w / 2, -h / 2, z * w / 2, x * w / 2 * top, h / 2, z * w / 2 * top)
    n.push(x, 0, z, x, 0, z)
  }
  for (let s = 0; s < sides; s++) {
    const a = s * 2
    const b = (s + 1) % sides * 2
    i.push(a, b, a + 1, b, b + 1, a + 1)
  }
  const cap = p.length / 3
  for (let s = 0; s < sides; s++) {
    p.push(p[s * 6 + 3], h / 2, p[s * 6 + 5])
    n.push(0, 1, 0)
  }
  for (let s = 1; s < sides - 1; s++) i.push(cap, cap + s, cap + s + 1)
  return { p, n, i }
}
// A pointed leaf that rises and then hangs, seen from both sides.
function leaf(long: number, wide: number, rise: number, droop: number, angle: number): Raw {
  const p: number[] = []
  const n: number[] = []
  const i: number[] = []
  const c = Math.cos(angle)
  const s = Math.sin(angle)
  for (const side of [1, -1]) {
    const from = p.length / 3
    for (const [k, g] of [[0, 0.15], [0.35, 1], [0.7, 0.75], [1, 0]]) {
      for (const e of signs) {
        const x = long * k
        const z = e * wide / 2 * g
        p.push(x * c - z * s, rise * k - droop * k * k, x * s + z * c)
        n.push(0, 1, 0)
      }
    }
    for (let q = 0; q < 3; q++) {
      const a = from + q * 2
      const b = a + 2
      if (side > 0) i.push(a, b, a + 1, a + 1, b, b + 1)
      else i.push(a, a + 1, b, a + 1, b + 1, b)
    }
  }
  return { p, n, i }
}
// A hipped thatch roof whose corners sweep up.
function roof(w: number, h: number, d: number): Raw {
  const p: number[] = []
  const n: number[] = []
  const i: number[] = []
  const mix = (a: number, b: number, k: number) => a + (b - a) * k
  const y = (u: number, t: number) => -h / 2 + h * (0.5 * t + 0.5 * t * t) + h * 0.42 * Math.abs(u) ** 5 * (1 - t) ** 2
  for (const e of signs) {
    for (const side of [0, 1]) {
      const at = (u: number, t: number) => side ? [e * mix(w, w * 0.42, t) / 2, y(u, t), u * mix(d, 0.12, t) / 2] : [u * mix(w, w * 0.42, t) / 2, y(u, t), e * mix(d, 0.12, t) / 2]
      for (let a = 0; a < 8; a++) {
        for (let b = 0; b < 4; b++) {
          const q = [at(a / 4 - 1, b / 4), at((a + 1) / 4 - 1, b / 4), at((a + 1) / 4 - 1, (b + 1) / 4), at(a / 4 - 1, (b + 1) / 4)]
          const u = q[1].map((x, k) => x - q[0][k])
          const v = q[3].map((x, k) => x - q[0][k])
          let m = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]
          const long = Math.hypot(...m) || 1
          const up = m[1] < 0 ? -1 : 1
          m = m.map((x) => x / long * up)
          for (const o of signs) {
            const from = p.length / 3
            for (const point of q) {
              p.push(...point)
              n.push(...m)
            }
            if (up * o > 0) i.push(from, from + 2, from + 1, from, from + 3, from + 2)
            else i.push(from, from + 1, from + 2, from, from + 2, from + 3)
          }
        }
      }
    }
  }
  return { p, n, i }
}

// How far apart the groups of a Forma model stand along x.
export const modelSpread = 12
export const softEdge = ({ size: [w, h, d] }: Part, soft: number) => Math.min(soft, Math.min(w, h, d) * 0.36)
// `posts` draws every tall square block as a tapered post, as plants want.
export function buildShape(parts: readonly Part[], soft = 0.07, posts = false): Shape {
  const shape: Shape = { positions: [], normals: [], colors: [], indices: [] }
  for (const piece of parts) {
    const { color, at, size: [w, h, d], turn = [0, 0, 0] } = piece
    const as = piece.shape ?? (posts && w === d && h > w * 2.2 ? 'post' : 'box')
    const raw = as === 'post' ? post(w * 1.12, h, piece.top ?? 0.72) : as === 'leaf' ? leaf(w, d, h, piece.droop ?? 0, piece.angle ?? 0) : as === 'roof' ? roof(w, h, d) : block(w, h, d, softEdge(piece, soft))
    const [cx, sx, cy, sy, cz, sz] = turn.flatMap((a) => [Math.cos(a), Math.sin(a)])
    const spin = (x: number, y: number, z: number): Vec => {
      const ax = x * cz - y * sz
      const ay = x * sz + y * cz
      const bx = ax * cy + z * sy
      const bz = -ax * sy + z * cy
      return [bx, ay * cx - bz * sx, ay * sx + bz * cx]
    }
    const from = shape.positions.length / 3
    const paint = rgb(color)
    for (let k = 0; k < raw.p.length; k += 3) {
      const [x, y, z] = spin(raw.p[k], raw.p[k + 1], raw.p[k + 2])
      shape.positions.push(x + at[0], y + at[1], z + at[2])
      shape.normals.push(...spin(raw.n[k], raw.n[k + 1], raw.n[k + 2]))
      shape.colors.push(paint[0], paint[1], paint[2], 1)
    }
    for (const index of raw.i) shape.indices.push(from + index)
  }
  return shape
}
