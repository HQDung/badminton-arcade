// The shapes of everything at and beyond the door, ported from the approved sample
// (docs/superpowers/specs/2026-12-26-zombie-door-sample/kit.ts.txt). The models in
// assets/door are made from these, and these stand in when a file is missing.
// Every group sits at its own joint: a fruit at its middle, a limb at its shoulder.
import type { ParkPlantId } from './friends'
import { bell, gateIron, gateStones, gateVines } from './gateShapes'
import { bar, move, pebble, plate, spun } from './itemShapes'
import { cuts, solid, tile } from './blockShapes'
import { armPieces, headHeight, headPieces, legPieces, movedPieces, shade, shoulder, torsoPieces, type PersonLook, type Piece } from './peopleShapes'
import { cutData, type Spot } from './roundShapes'

const both = (make: (side: 1 | -1) => Piece[]) => [...make(-1), ...make(1)]
const golden = 2.39996
const around = (count: number, i: number) => {
  const y = 1 - 2 * (i + 0.5) / count, r = Math.sqrt(1 - y * y), a = i * golden
  return [r * Math.sin(a), y, r * Math.cos(a)] as const
}

/** An angry face on a body of radius r at height y, facing +z. */
export const face = (r: number, y: number, z: number): Piece[] => [...both((s) => [
  pebble('#fffdf4', s * 0.3 * r, y + 0.12 * r, z, 0.42 * r, 0.5 * r, 0.2 * r, undefined, 14),
  pebble('#1f2030', s * 0.25 * r, y + 0.1 * r, z + 0.09 * r, 0.19 * r, 0.27 * r, 0.1 * r, undefined, 12),
  pebble('#ffffff', s * 0.25 * r + 0.04 * r, y + 0.17 * r, z + 0.14 * r, 0.07 * r, 0.08 * r, 0.04 * r, undefined, 7),
  bar('#3a2430', [[s * 0.52 * r, y + 0.52 * r, z + 0.02 * r, 0.06 * r], [s * 0.1 * r, y + 0.32 * r, z + 0.12 * r, 0.075 * r]], { sides: 8 }),
]), bar('#5a2430', [[-0.17 * r, y - 0.3 * r, z, 0.035 * r], [0, y - 0.23 * r, z + 0.05 * r, 0.045 * r], [0.17 * r, y - 0.3 * r, z, 0.035 * r]], { sides: 6 })]

type Fruit = Exclude<ParkPlantId, 'sen'>
const spikes = (count: number, make: (x: number, y: number, z: number, i: number) => Piece, open: number) =>
  Array.from({ length: count }, (_, i) => ({ i, at: around(count, i) })).filter(({ at: [, y, z] }) => !(z > open && y > -0.47 && y < 0.61)).map(({ i, at: [x, y, z] }) => make(x, y, z, i))

/** A fruit with its middle at 0, about 0.9 wide, and the face that goes on it. */
const fruits: Record<Fruit, { body: () => Piece[]; eyes: () => Piece[] }> = {
  duaHau: {
    body: () => [pebble('#3f8f46', 0, 0, 0, 0.98, 0.9, 0.94, undefined, 26), ...Array.from({ length: 9 }, (_, i) => {
      const a = i / 9 * Math.PI * 2 + 0.35
      return bar('#1f5a34', Array.from({ length: 9 }, (_, k) => {
        const t = (k + 0.6) / 9.2 * Math.PI, w = 0.02 + 0.025 * Math.sin(t) * (k % 2 ? 1.3 : 0.7)
        return [Math.sin(t) * Math.sin(a) * 0.485, Math.cos(t) * 0.445, Math.sin(t) * Math.cos(a) * 0.465, w, 0.02] as const
      }), { sides: 6, smooth: 1 })
    }), bar('#6b7a3a', [[0, 0.42, 0, 0.035], [0.03, 0.55, 0, 0.03], [0.12, 0.6, 0.02, 0.02]])],
    eyes: () => face(0.46, 0, 0.44),
  },
  ot: {
    body: () => [bar('#e23b2e', [[0, 0.42, 0, 0.2], [0, 0.2, 0, 0.29], [0.01, -0.12, 0, 0.25], [0.08, -0.42, 0, 0.13], [0.24, -0.62, 0, 0.02]], { sides: 20, smooth: 5 }),
      pebble('#4f8f3a', 0, 0.45, 0, 0.44, 0.16, 0.44), bar('#4f8f3a', [[0, 0.46, 0, 0.05], [0.05, 0.62, 0, 0.04], [0.16, 0.7, 0, 0.03]])],
    eyes: () => face(0.38, 0.12, 0.26),
  },
  sauRieng: {
    body: () => [pebble('#a3a63c', 0, 0, 0, 0.86, 0.92, 0.84, undefined, 20),
      ...spikes(120, (x, y, z, i) => bar(i % 3 ? '#b9b84a' : '#8c9434', [[x * 0.4, y * 0.43, z * 0.39, 0.055], [x * 0.52, y * 0.56, z * 0.51, 0.006]], { sides: 6, smooth: 0, ends: 0 }), 0.62),
      bar('#7a6a34', [[0, 0.42, 0, 0.05], [0.02, 0.62, 0, 0.045]])],
    eyes: () => face(0.45, 0, 0.4),
  },
  chuoi: {
    body: () => [bar('#f3c93a', [[-0.1, 0.52, 0, 0.09], [0.06, 0.28, 0, 0.2], [0.12, -0.04, 0, 0.23], [0.02, -0.36, 0, 0.18], [-0.2, -0.56, 0, 0.05]], { sides: 18, smooth: 5 }),
      pebble('#6b4a2c', -0.12, 0.56, 0, 0.13, 0.12, 0.13), pebble('#6b4a2c', -0.22, -0.57, 0, 0.09, 0.08, 0.09)],
    eyes: () => move(face(0.34, 0.06, 0.21), 0.1, 0, 0),
  },
  chomChom: {
    body: () => [pebble('#d8363f', 0, 0, 0, 0.8, 0.8, 0.8, undefined, 20),
      ...spikes(130, (x, y, z, i) => bar(i % 3 ? '#ef5a4a' : '#e9a04a', [[x * 0.37, y * 0.37, z * 0.37, 0.024], [x * 0.49, y * 0.49 + 0.02, z * 0.49, 0.016], [x * 0.56 + 0.03, y * 0.54 + 0.05, z * 0.56, 0.007]], { sides: 5, smooth: 0, ends: 0 }), 0.6)],
    eyes: () => face(0.42, 0, 0.38),
  },
}

const greens = ['#3f8a3c', '#57a548', '#6fba52']
const leaf = (hex: string, a: number, y: number, long: number, wide: number, up = 0.3): Piece =>
  bar(hex, [[0, y, 0, 0.02, 0.02], [Math.sin(a) * long * 0.5, y + long * up, Math.cos(a) * long * 0.5, wide, 0.025], [Math.sin(a) * long, y + long * up * 0.5, Math.cos(a) * long, 0.02, 0.02]], { sides: 8, smooth: 3 })
const soil = (): Piece[] => [pebble('#5b3d2c', 0, 0.02, 0, 1.25, 0.3, 1.1, undefined, 16), pebble('#6e4b34', 0.12, 0.09, 0.1, 0.8, 0.2, 0.7, undefined, 14)]
const skirt = () => Array.from({ length: 7 }, (_, i) => leaf(greens[i % 3], i * golden, 0.12, 0.72, 0.17, 0.35))
const collar = (y: number) => Array.from({ length: 5 }, (_, i) => leaf(greens[i % 3], i * 1.26 + 0.4, y, 0.5, 0.14, 0.15))

/** Everything of a plant but its fruit, which is its head. */
const stems: Record<ParkPlantId, () => Piece[]> = {
  duaHau: () => [...soil(), ...skirt(), bar(greens[0], [[-0.6, 0.12, 0.2, 0.035], [-0.75, 0.3, 0.3, 0.03], [-0.62, 0.42, 0.34, 0.02]])],
  ot: () => [...soil(), ...skirt(), bar(greens[0], [[0, 0, 0, 0.07], [0.03, 0.5, -0.05, 0.05]]), ...Array.from({ length: 4 }, (_, i) => leaf(greens[i % 3], i * 1.57 + 0.6, 1.48, 0.45, 0.11, 0.2))],
  sauRieng: () => [...soil(), bar('#7a5a3c', [[0, 0, 0, 0.12], [0, 0.55, 0, 0.09]]), ...skirt(), ...collar(1.4)],
  chuoi: () => [...soil(), bar('#8fae4a', [[0, 0, 0, 0.19], [0, 0.8, 0, 0.14]]), ...Array.from({ length: 6 }, (_, i) => leaf(greens[i % 3], i * 1.05 + 0.5, 0.75, 1.05, 0.24, 0.75))],
  chomChom: () => [...soil(), bar('#7a5a3c', [[0, 0, 0, 0.12], [0, 0.55, 0, 0.09]]), ...skirt(), ...collar(1.4)],
  sen: () => [pebble('#3b6f74', 0, 0.02, 0, 1.3, 0.16, 1.15), ...[0, 2, 4].map((a) => pebble('#4f9a58', Math.sin(a) * 0.4, 0.12, Math.cos(a) * 0.34, 0.6, 0.05, 0.54)), bar('#5c9a4a', [[0, 0, 0, 0.05], [0, 0.6, 0, 0.045]]),
    ...[0, 1].flatMap((ring) => Array.from({ length: 8 }, (_, i) => {
      const a = i / 8 * Math.PI * 2 + ring * 0.39, r = ring ? 0.18 : 0.33
      return bar(ring ? '#ffd0dd' : '#f59ab8', [[0, 0.58, 0, 0.03], [Math.sin(a) * r, 0.72 + ring * 0.08, Math.cos(a) * r, 0.13, 0.03], [Math.sin(a) * r * 1.25, 0.98 + ring * 0.08, Math.cos(a) * r * 1.25, 0.015, 0.015]], { sides: 8, smooth: 3 })
    })), pebble('#ffd45c', 0, 0.76, 0, 0.26, 0.2, 0.26)],
}

/** Where a plant carries its fruit, and how big. A lotus is its own face. */
export const headAt: Record<ParkPlantId, { y: number; z: number; size: number }> = {
  duaHau: { y: 0.55, z: 0, size: 1 }, ot: { y: 1, z: 0, size: 0.95 }, sauRieng: { y: 0.98, z: 0.02, size: 1 },
  chuoi: { y: 0.98, z: 0.24, size: 0.92 }, chomChom: { y: 0.98, z: 0.02, size: 1 }, sen: { y: 0.74, z: 0.36, size: 1 },
}

export const zombieJoints = {
  body: [0, 0, 0], head: [0.02, headHeight - 0.02, 0.09], weed: [0.02, headHeight - 0.02, 0.09],
  armL: [-shoulder.x, shoulder.y, 0.04], armR: [shoulder.x, shoulder.y, 0.04], legL: [0, 0.8, 0], legR: [0, 0.8, 0],
} as const

/** Somebody from the other side: a square person with a weed on the head. */
export function zombieOf(shirt: string, pants: string): Record<string, Piece[]> {
  const look: PersonLook = { shirt, pants, skin: '#93b487', hair: '#4a4a3e', style: 'thin', shoes: '#4a4148' }
  const legs = legPieces(look), half = legs.length / 2, cut = cuts.block
  const leg = (pieces: Piece[]) => movedPieces(pieces, 0, -0.8, 0)
  return {
    body: [...torsoPieces(look, 0.05),
      // A torn hem and a patch.
      ...[-0.13, 0.02, 0.14].map((x, i) => solid(shade(shirt, 0.8), cut, [[0.66 - i % 2 * 0.04, 0.05, 0.02, x, 0.14], [0.76, 0.1, 0.03, x, 0.142]], 0.008)),
      solid(shade(shirt, 1.3), cut, [[0.92, 0.1, 0.02, 0.08, 0.137], [1.02, 0.1, 0.02, 0.08, 0.137]], 0.008)],
    head: [...headPieces(look), ...both((s) => [
      pebble('#fff2a0', s * 0.098, 0.004, 0.226, s > 0 ? 0.135 : 0.105, s > 0 ? 0.15 : 0.12, 0.03), pebble('#2a2a30', s * 0.098, 0, 0.243, 0.045, 0.05, 0.016),
    ]), pebble('#4c3a40', 0, -0.118, 0.215, 0.16, 0.07, 0.03), tile('#fffbe8', [0.035, -0.1, 0.234], 0.03, 0.03, 0.3, { back: true })],
    weed: [bar('#6c8f3e', [[0, 0.22, 0, 0.03], [0.03, 0.4, 0, 0.022]]), ...move([leaf('#8fae4a', 1.2, 0, 0.26, 0.08, 0.5), leaf('#6c8f3e', 4.4, 0, 0.24, 0.08, 0.5)], 0.03, 0.38, 0)],
    armL: armPieces(look, -1, 0.05, 0.1), armR: armPieces(look, 1, 0.05, 0.1),
    legL: leg(legs.slice(0, half)), legR: leg(legs.slice(half)),
  }
}

const wood = '#7a5233'
/** Where the two ends of the sling's band are tied. */
export const slingTips = { x: 0.49, y: 1.34 }
const sling = (): Piece[] => [bar(wood, [[0, -0.05, 0, 0.2], [0, 0.55, 0, 0.15]], { sides: 14 }), ...both((s) => [
  bar(wood, [[0, 0.45, 0, 0.13], [s * 0.32, 0.85, 0, 0.12], [s * 0.5, 1.45, 0, 0.1]], { sides: 14 }), pebble('#8d6240', s * 0.505, 1.47, 0, 0.23, 0.13, 0.23),
  spun('#e0584d', [[0.115, 0], [0.135, 0.03], [0.135, 0.13], [0.115, 0.16]], s * 0.485, 1.24, 0),
])]
/** The leather that holds the fruit, at its own middle. */
export const pouch = (): Piece[] => [bar('#6b3a2c', [[-0.32, 0.03, -0.32, 0.1, 0.03], [0, 0, 0, 0.16, 0.04], [0.32, 0.03, -0.32, 0.1, 0.03]])]

export const doorCoral = '#ff6b4a'
const wide = 1.02, tall = 2.25
const doorFrame = (): Piece[] => {
  const arc = Array.from({ length: 13 }, (_, i) => {
    const a = Math.PI - i / 12 * Math.PI
    return [Math.cos(a) * wide, tall + Math.sin(a) * wide * 0.8, 0, 0.13, 0.16] as const
  })
  return [bar(doorCoral, [[-wide, 0, 0, 0.13, 0.16], [-wide, tall * 0.5, 0, 0.13, 0.16], ...arc, [wide, tall * 0.5, 0, 0.13, 0.16], [wide, 0, 0, 0.13, 0.16]], { sides: 12, square: 3, smooth: 2, ends: 0 }),
    ...both((s) => [plate(shade(doorCoral, 0.78), s * wide, 0.12, 0, 0.42, 0.26, 0.46)]), plate('#d5c8b0', 0, 0.03, 0.1, 2.9, 0.1, 1.2), plate('#c6b79f', 0, 0.02, 0.35, 3.3, 0.06, 1.5)]
}
/** The lamps along the arch, lit when somebody is coming. */
export const doorLamps = (hex: string): Piece[] => [pebble(hex, 0, tall + wide * 0.8 + 0.02, 0.17, 0.3, 0.3, 0.12), ...[0, 1, 3, 4].map((i) => {
  const a = Math.PI * (0.18 + i * 0.16)
  return pebble(hex, Math.cos(a) * wide, tall + Math.sin(a) * wide * 0.8, 0.17, 0.09, 0.09, 0.05)
})]
export const doorOutline = (w = 0.93, h = tall): Spot[] => [[-w, 0.06], [w, 0.06], [w, h], ...Array.from({ length: 11 }, (_, i): Spot => {
  const a = (i + 1) / 12 * Math.PI
  return [Math.cos(a) * w, h + Math.sin(a) * w * 0.8]
}), [-w, h]]
/** The leaf at its hinge, the left edge. */
export const leafHinge = { x: -0.95, z: 0.1, open: -2.62 }
const doorLeaf = (): Piece[] => [{ hex: '#ff8a66', shape: cutData(doorOutline(0.9).map(([x, y]): Spot => [x + 0.9, y]), 0.1, 0.03, true) }, pebble('#ffd45c', 1.62, 1.12, 0.12, 0.13, 0.13, 0.12)]

const plantModel = (id: Fruit) => ({ plant: stems[id](), fruit: fruits[id].body(), eyes: fruits[id].eyes() })
export const doorShapes = {
  duaHau: plantModel('duaHau'), ot: plantModel('ot'), sauRieng: plantModel('sauRieng'), chuoi: plantModel('chuoi'), chomChom: plantModel('chomChom'),
  sen: { plant: stems.sen(), eyes: face(0.27, 0, 0) },
  zombie: zombieOf('#7a6a8f', '#4a4a58'), 'zombie-toc': zombieOf('#8f4f56', '#3f4a42'),
  sling: { frame: sling() }, door: { frame: doorFrame(), leaf: doorLeaf() },
  gate: { stone: gateStones(), iron: gateIron(), vines: gateVines() }, bell: { bell: bell() },
} satisfies Record<string, Record<string, Piece[]>> as Record<DoorModelName, Record<string, readonly Piece[]>>

export const doorModelNames = ['duaHau', 'ot', 'sauRieng', 'chuoi', 'chomChom', 'sen', 'zombie', 'zombie-toc', 'sling', 'door', 'gate', 'bell'] as const
export type DoorModelName = typeof doorModelNames[number]
export const doorGroups = Object.fromEntries(doorModelNames.map((name) => [name, Object.keys(doorShapes[name])])) as unknown as Record<DoorModelName, readonly string[]>

/** A whole plant in one piece, for a pot or a picture. */
export const plantPieces = (id: ParkPlantId, bed = true): Piece[] => {
  const { y, z, size } = headAt[id], { plant, fruit = [], eyes } = doorShapes[id]
  return [...plant.slice(bed || id === 'sen' ? 0 : 2), ...move([...fruit, ...eyes], 0, y, z, 0, size)]
}

/** A flower pot, and a shoot that is not a plant yet. */
export const pot = (): Piece[] => [spun('#b06a4a', [[0, 0], [0.32, 0], [0.42, 0.42], [0.47, 0.44], [0.47, 0.54], [0.4, 0.55], [0.38, 0.47], [0, 0.47]], 0, 0, 0, 24), pebble('#5b3d2c', 0, 0.45, 0, 0.74, 0.12, 0.74)]
export const heart = (hex: string): Piece[] => both((s) => [bar(hex, [[-s * 0.02, -0.3, 0, 0.03, 0.05], [s * 0.12, -0.12, 0, 0.17, 0.13], [s * 0.19, 0.1, 0, 0.17, 0.14], [s * 0.17, 0.22, 0, 0.06, 0.07]], { smooth: 4 })])
