// The six ghosts as soft-edged blocks, in metres at rest: feet at y = 0, front
// toward +z. One layout for the Forma sources in assets/cemetery and for the
// stand-ins used until a GLB arrives. Pure data: no Babylon or DOM imports.
import type { GhostId } from '../gameplay/cemeteryGhosts'

// Each part moves with its group; a group's pivot is where it turns or grows.
export const ghostGroups = [
  'body', 'arms', 'jaw', 'mouth', 'top', 'mouthtop', 'eyes', 'smile', 'tongue', 'disguise', 'pole',
] as const
export type GhostGroup = (typeof ghostGroups)[number]
// In the Forma sources and GLBs the groups stand this far apart along x, so the
// union keeps the faces that only show once a part moves. Loading closes them up.
export const ghostSpread = 2.5

export type GhostPivots = Readonly<Record<GhostGroup, readonly [number, number, number]>>

// group, colour, centre x y z, width height depth, edge softening.
export type GhostPart = readonly [GhostGroup, string, number, number, number, number, number, number, number]
export type GhostModel = { colors: Readonly<Record<string, string>>; pivots: GhostPivots; parts: readonly GhostPart[] }

const pivots: GhostPivots = {
  body: [0, 0, 0], arms: [0, 0.62, 0], jaw: [0, 0.6, 0], mouth: [0, 0.6, 0], top: [0, 0.85, -0.44],
  mouthtop: [0, 0.85, -0.44], eyes: [0, 1.07, 0.5], smile: [0, 0.96, 0.5], tongue: [0, 0.84, 0.3],
  disguise: [0, 0, 0], pole: [0, 0, 0],
}
const lampPivots: GhostPivots = { ...pivots, top: [0, 1.7, 0], mouthtop: [0, 1.7, 0], eyes: [0, 2.14, 0.46], smile: [0, 1.99, 0.46] }

const sides = [-1, 1] as const
const block = (group: GhostGroup, color: string, x: number, y: number, z: number, w: number, h: number, d: number, soft = 0.07): GhostPart =>
  [group, color, x, y, z, w, h, d, Math.min(soft, Math.min(w, h, d) * 0.3)]

// The body and hinged head every ghost but the lamp shares.
function sheet(): GhostPart[] {
  const parts: GhostPart[] = []
  for (let i = 0; i < 8; i++) {
    const angle = (i / 8) * Math.PI * 2
    parts.push(block('body', i % 2 ? 'shade' : 'skin', Math.round(Math.cos(angle) * 34) / 100, 0.17, Math.round(Math.sin(angle) * 34) / 100, 0.3, 0.34, 0.3))
  }
  parts.push(block('body', 'skin', 0, 0.45, 0, 0.9, 0.42, 0.9, 0.12))
  for (const side of sides) parts.push(block('arms', 'skin', side * 0.54, 0.55, 0.2, 0.2, 0.2, 0.36))
  parts.push(block('jaw', 'skin', 0, 0.7, 0, 0.96, 0.3, 0.92, 0.11))
  parts.push(block('mouth', 'mouth', 0, 0.855, 0.02, 0.8, 0.02, 0.76, 0))
  for (const x of [-0.3, -0.1, 0.1, 0.3]) parts.push(block('mouth', 'tooth', x, 0.89, 0.4, 0.11, 0.09, 0.09, 0.02))
  parts.push(block('top', 'skin', 0, 1.05, 0, 1, 0.38, 0.96, 0.13))
  parts.push(block('top', 'skin', 0, 1.31, 0, 0.84, 0.18, 0.8, 0.07))
  parts.push(block('top', 'skin', 0, 1.43, -0.02, 0.58, 0.1, 0.54, 0.04))
  for (const side of sides) parts.push(block('top', 'blush', side * 0.37, 0.93, 0.48, 0.13, 0.07, 0.03, 0))
  parts.push(block('mouthtop', 'mouth', 0, 0.85, 0.02, 0.8, 0.02, 0.76, 0))
  for (const x of [-0.2, 0, 0.2]) parts.push(block('mouthtop', 'tooth', x, 0.8, 0.42, 0.12, 0.1, 0.09, 0.02))
  for (const side of sides) {
    parts.push(block('eyes', 'ink', side * 0.22, 1.07, 0.49, 0.15, 0.23, 0.04, 0.012))
    parts.push(block('eyes', 'shine', side * 0.22 - 0.03, 1.13, 0.515, 0.055, 0.075, 0.015, 0))
  }
  parts.push(block('smile', 'ink', 0, 0.96, 0.49, 0.14, 0.04, 0.03, 0))
  return parts
}

const face = { mouth: '#7d2740', tooth: '#fffaf0', blush: '#ff9c9c', ink: '#17222b', shine: '#ffffff' }
const colors = (skin: string, shade: string, extra: Record<string, string> = {}) => ({ skin, shade, ...face, ...extra })
const bow = (y: number): GhostPart[] => [
  ...sides.map((side) => block('top', 'ribbon', side * 0.17, y, 0.3, 0.28, 0.2, 0.14, 0.05)),
  block('top', 'knot', 0, y, 0.33, 0.14, 0.14, 0.14, 0.04),
]
const racket: GhostPart[] = [
  block('arms', 'frame', 0.66, 0.66, 0.42, 0.05, 0.3, 0.05, 0),
  block('arms', 'frame', 0.66, 0.83, 0.42, 0.3, 0.05, 0.05, 0),
  block('arms', 'frame', 0.66, 1.25, 0.42, 0.3, 0.05, 0.05, 0),
  ...sides.map((side) => block('arms', 'frame', 0.66 + side * 0.17, 1.04, 0.42, 0.05, 0.38, 0.05, 0)),
  block('arms', 'string', 0.66, 1.04, 0.42, 0.3, 0.38, 0.012, 0),
]

export const ghostModels: Record<GhostId, GhostModel> = {
  // White, with a curl on top: the one that stretches and gulps.
  phong: {
    colors: colors('#f3efe2', '#cfd6cf'), pivots,
    parts: [...sheet(), block('top', 'shade', 0.16, 1.54, 0, 0.13, 0.16, 0.13, 0.04), block('top', 'shade', 0.25, 1.61, 0, 0.13, 0.1, 0.13, 0.03)],
  },
  // Small and peachy, with a bow: it rides on heads.
  dinh: { colors: colors('#ffb49a', '#ee8f78', { ribbon: '#e0483e', knot: '#fff0c4' }), pivots, parts: [...sheet(), ...bow(1.56)] },
  // Lilac, headband and racket, and the gravestone it turns into.
  nhai: {
    colors: colors('#b9a6ee', '#8f7bd0', { ribbon: '#e0483e', frame: '#35c9c0', string: '#e8f7f3', stone: '#b3bfbc', carved: '#93a19e', moss: '#6a9a6c' }),
    pivots,
    parts: [
      ...sheet(), block('top', 'ribbon', 0, 1.21, 0, 1.03, 0.1, 0.99, 0.03), ...racket,
      block('disguise', 'moss', 0, 0.08, 0, 1.36, 0.16, 0.8, 0.04),
      block('disguise', 'stone', 0, 0.68, 0, 1.04, 1.08, 0.42, 0.1),
      block('disguise', 'stone', 0, 1.31, 0, 0.74, 0.22, 0.42, 0.08),
      block('disguise', 'carved', 0, 0.76, 0.21, 0.6, 0.72, 0.04, 0),
      ...sides.map((side) => block('disguise', 'ink', side * 0.17, 0.92, 0.235, 0.1, 0.17, 0.02, 0)),
    ],
  },
  // Mint, two ears and a very long tongue.
  luoi: {
    colors: colors('#8fe0bd', '#5fbd99', { tongue: '#ff8a9c' }), pivots,
    parts: [
      ...sheet(), ...sides.map((side) => block('top', 'shade', side * 0.3, 1.55, 0, 0.18, 0.26, 0.16, 0.05)),
      block('tongue', 'tongue', 0, 0.84, 0.8, 0.34, 0.09, 1, 0.03),
    ],
  },
  // Yellow with a sprout; underground it is a moving mound with two eyes.
  chui: {
    colors: colors('#f2cf6b', '#d6a640', { leaf: '#7fd39f', stem: '#5fb184', earth: '#a87b55', peek: '#fff6dc' }), pivots,
    parts: [
      ...sheet(), block('top', 'stem', 0, 1.6, 0, 0.07, 0.26, 0.07, 0.02),
      ...sides.map((side) => block('top', 'leaf', side * 0.14, 1.72 + side * 0.02, 0, 0.26, 0.07, 0.17, 0.02)),
      block('disguise', 'earth', 0, 0.17, 0, 1.2, 0.34, 0.98, 0.12),
      block('disguise', 'earth', 0.1, 0.12, -0.55, 0.9, 0.24, 0.6, 0.08),
      block('disguise', 'earth', -0.1, 0.08, -1, 0.7, 0.16, 0.45, 0.05),
      ...sides.map((side) => block('disguise', 'peek', side * 0.19, 0.42, 0.27, 0.17, 0.2, 0.12, 0.03)),
      ...sides.map((side) => block('disguise', 'ink', side * 0.19, 0.43, 0.34, 0.08, 0.11, 0.02, 0)),
    ],
  },
  // A silk lantern on a pole, which is really a face.
  den: {
    colors: colors('#ffb864', '#ff8f6b', { pole: '#35424d', wood: '#5b3a2d', tile: '#6e352c', brass: '#dcb052' }),
    pivots: lampPivots,
    parts: [
      block('pole', 'pole', 0, 0.09, 0, 0.5, 0.18, 0.5, 0.05), block('pole', 'pole', 0, 0.9, 0, 0.12, 1.56, 0.12, 0.02),
      block('pole', 'brass', 0, 1.45, 0, 0.22, 0.12, 0.22, 0.03),
      block('top', 'wood', 0, 1.74, 0, 0.5, 0.1, 0.5, 0.02), block('top', 'skin', 0, 2.1, 0, 0.9, 0.62, 0.9, 0.18),
      block('top', 'wood', 0, 2.46, 0, 0.5, 0.1, 0.5, 0.02), block('top', 'tile', 0, 2.57, 0, 0.66, 0.12, 0.66, 0.03),
      block('top', 'brass', 0, 2.7, 0, 0.12, 0.14, 0.12, 0.03),
      ...sides.map((side) => block('top', 'shade', side * 0.29, 2.04, 0.46, 0.14, 0.07, 0.02, 0)),
      ...sides.map((side) => block('eyes', 'ink', side * 0.16, 2.14, 0.46, 0.11, 0.18, 0.03, 0.01)),
      ...sides.map((side) => block('eyes', 'shine', side * 0.16 - 0.02, 2.19, 0.48, 0.04, 0.055, 0.01, 0)),
      block('smile', 'ink', 0, 1.99, 0.46, 0.18, 0.05, 0.02, 0),
      block('mouthtop', 'mouth', 0, 1.96, 0.46, 0.3, 0.18, 0.02, 0),
    ],
  },
}
