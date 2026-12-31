// Baked low-draw-call square, joined character meshes for Wheelchair Race racers
// (player from Character Studio Appearance + 5 named Binh Minh elders).
import type { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial'
import { Color3 } from '@babylonjs/core/Maths/math.color'
import { Mesh } from '@babylonjs/core/Meshes/mesh'
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData'
import type { Scene } from '@babylonjs/core/scene'
import { clubLook, type Appearance } from '../../../../characterAppearance'
import { across, band, block, cuts, solid, tile, tuft, type Piece, type Row } from '../../../../blockShapes'
import { shade } from '../../../../peopleShapes'
import type { RacerModelKey } from './raceModels'

export type HeadgearKey = Extract<
  RacerModelKey,
  'elderCap' | 'elderNonLa' | 'elderBun' | 'elderBeret' | 'elderBandana'
> | 'none'

export type RacerLook = {
  jersey: string
  trim: string
  ink: string
  number: '1' | '2' | '3' | '4' | '5' | '6'
  skin: string
  hairColor: string
  hairStyle: 'short' | 'spiky' | 'bob' | 'long' | 'bun' | 'bald'
  eyeColor: string
  pantsColor: string
  shoeColor: string
  glasses: 'none' | 'round' | 'sunglasses'
  moustache: boolean
  beard: boolean
  earrings: boolean
  headgear: HeadgearKey
  scarf: boolean
}

export const ELDER_LOOKS: Record<string, RacerLook> = {
  'cu-tu': {
    jersey: '#ff745b',
    trim: '#fff3d6',
    ink: '#b5482c',
    number: '2',
    skin: '#e0a97e',
    hairColor: '#d7dbe2',
    hairStyle: 'short',
    eyeColor: '#2c2228',
    pantsColor: '#364454',
    shoeColor: '#5c4636',
    glasses: 'round',
    moustache: true,
    beard: false,
    earrings: false,
    headgear: 'elderBeret',
    scarf: false,
  },
  'ba-nam': {
    jersey: '#499ff5',
    trim: '#fff3d6',
    ink: '#2f66a8',
    number: '3',
    skin: '#f2c39d',
    hairColor: '#e2e5ec',
    hairStyle: 'bun',
    eyeColor: '#2e2530',
    pantsColor: '#2d3b4e',
    shoeColor: '#d9d4c7',
    glasses: 'none',
    moustache: false,
    beard: false,
    earrings: true,
    headgear: 'elderBun',
    scarf: false,
  },
  'ong-sau': {
    jersey: '#f5b841',
    trim: '#fff6de',
    ink: '#8f5f00',
    number: '4',
    skin: '#d99e70',
    hairColor: '#cfd4dc',
    hairStyle: 'bob',
    eyeColor: '#2e2220',
    pantsColor: '#3c3430',
    shoeColor: '#6f4e37',
    glasses: 'none',
    moustache: false,
    beard: false,
    earrings: false,
    headgear: 'elderNonLa',
    scarf: true,
  },
  'co-bay': {
    jersey: '#c06ef3',
    trim: '#fff2ff',
    ink: '#6b2e99',
    number: '5',
    skin: '#e7b188',
    hairColor: '#989ca6',
    hairStyle: 'short',
    eyeColor: '#2b2433',
    pantsColor: '#2b3242',
    shoeColor: '#f0ece2',
    glasses: 'sunglasses',
    moustache: false,
    beard: false,
    earrings: false,
    headgear: 'elderCap',
    scarf: true,
  },
  'chu-tam': {
    jersey: '#43c59e',
    trim: '#eafff5',
    ink: '#1d6e55',
    number: '6',
    skin: '#cf9264',
    hairColor: '#d8dce3',
    hairStyle: 'spiky',
    eyeColor: '#24292e',
    pantsColor: '#2c3d3f',
    shoeColor: '#ece7da',
    glasses: 'none',
    moustache: false,
    beard: false,
    earrings: false,
    headgear: 'elderBandana',
    scarf: false,
  },
}

export function lookFromAppearance(
  appearance?: Partial<Appearance>,
  fallbackJersey = '#cbe86b',
  fallbackInk = '#4c7a12',
): RacerLook {
  if (!appearance || appearance.original) {
    return {
      jersey: fallbackJersey,
      trim: '#fff6dd',
      ink: fallbackInk,
      number: '1',
      skin: '#f2c49b',
      hairColor: '#3c2c2e',
      hairStyle: 'short',
      eyeColor: '#28222a',
      pantsColor: '#2a3748',
      shoeColor: '#f6f3ea',
      glasses: 'none',
      moustache: false,
      beard: false,
      earrings: false,
      headgear: 'elderCap',
      scarf: false,
    }
  }
  const clubShirt = appearance.top === 'original' && appearance.topColor === clubLook.topColor
  const jersey = appearance.dress && appearance.dress !== 'none'
    ? (appearance.dressColor ?? fallbackJersey)
    : clubShirt ? fallbackJersey : (appearance.topColor ?? fallbackJersey)
  const hairRaw = appearance.hair ?? 'short'
  const hairStyle: RacerLook['hairStyle'] =
    hairRaw === 'bald' ? 'bald'
      : hairRaw === 'spiky' ? 'spiky'
        : hairRaw === 'bun' ? 'bun'
          : hairRaw === 'bob' ? 'bob'
            : hairRaw.startsWith('long') || hairRaw === 'braids' || hairRaw === 'pigtails' || hairRaw === 'ponytail' ? 'long'
              : 'short'
  const eyewear = appearance.eyewear ?? 'none'
  const glasses: RacerLook['glasses'] =
    eyewear === 'sunglasses' ? 'sunglasses' : eyewear === 'glasses' ? 'round' : 'none'
  const hw = appearance.headwear ?? 'none'
  const headgear: HeadgearKey =
    hw === 'cap' ? 'elderCap'
      : hw === 'sports-headband' || hw === 'original' ? 'elderBandana'
        : 'none'
  return {
    jersey,
    trim: appearance.trimColor ?? '#fff6dd',
    ink: fallbackInk,
    number: '1',
    skin: appearance.skin ?? '#f2c49b',
    hairColor: appearance.hairColor ?? '#3c2c2e',
    hairStyle,
    eyeColor: appearance.eyeColor ?? '#28222a',
    pantsColor: appearance.bottomColor ?? '#2a3748',
    shoeColor: appearance.shoeColor ?? '#f6f3ea',
    glasses,
    moustache: appearance.moustache === true,
    beard: appearance.beard === true,
    earrings: appearance.hairAccessory === 'earrings',
    headgear,
    scarf: false,
  }
}

const DIGITS: Record<string, readonly string[]> = {
  '1': ['010', '110', '010', '010', '111'],
  '2': ['111', '001', '111', '100', '111'],
  '3': ['111', '001', '111', '001', '111'],
  '4': ['101', '101', '111', '001', '001'],
  '5': ['111', '100', '111', '001', '111'],
  '6': ['111', '100', '111', '101', '111'],
  G: ['111', '100', '101', '101', '111'],
}

const cut = cuts.block
const both = (make: (side: 1 | -1) => Piece[]) => [...make(-1), ...make(1)]

function buildBakedMesh(scene: Scene, name: string, pieces: readonly Piece[], material: StandardMaterial): Mesh {
  const positions: number[] = []
  const normals: number[] = []
  const colors: number[] = []
  const indices: number[] = []

  for (const { hex, shape } of pieces) {
    const c = Color3.FromHexString(hex)
    const base = positions.length / 3
    for (let i = 0; i < shape.positions.length; i += 3) {
      positions.push(shape.positions[i], shape.positions[i + 1], shape.positions[i + 2])
      normals.push(shape.normals[i], shape.normals[i + 1], shape.normals[i + 2])
      colors.push(c.r, c.g, c.b, 1)
    }
    for (const index of shape.indices) indices.push(base + index)
  }

  const out = new Mesh(name, scene)
  const vd = new VertexData()
  vd.positions = positions
  vd.normals = normals
  vd.colors = colors
  vd.indices = indices
  vd.applyToMesh(out)
  out.material = material
  out.isPickable = false
  return out
}

/** The strokes of a 5 x 3 glyph at depth `z`, each run of cells one bar. */
function glyphPieces(glyph: readonly string[], z: number, grow: number, thick: number, hex: string): Piece[] {
  const pieces: Piece[] = []
  // Seen from behind (chase camera), +X is screen-left, so columns run the other way to keep digits upright.
  const bar = (c0: number, c1: number, r0: number, r1: number) => pieces.push(block(hex, cut,
    [(1 - (c0 + c1) / 2) * 0.044, 0.24 + (2 - (r0 + r1) / 2) * 0.041, z], [(c1 - c0) * 0.044 + 0.038 + grow, (r1 - r0) * 0.041 + 0.036 + grow, thick], 0.004))
  for (let r = 0; r < 5; r++) for (let c = 0; c < 3; c++) {
    if (glyph[r][c] !== '1') continue
    if (glyph[r][c - 1] !== '1' && glyph[r][c + 1] === '1') bar(c, glyph[r][c + 2] === '1' ? c + 2 : c + 1, r, r)
    if (glyph[r - 1]?.[c] !== '1') {
      let low = r
      while (glyph[low + 1]?.[c] === '1') low++
      if (low > r) bar(c, c, r, low)
    }
  }
  return pieces
}

// Square and in one piece, with every detail of the first voxel racers (docs/LOOK.md, People).
export function racerTorsoPieces(look: RacerLook, racingKit = false): Piece[] {
  const rows: Row[] = [[0.01, 0.36, 0.22, 0, 0.03], [0.2, 0.385, 0.232, 0, 0.03], [0.35, 0.4, 0.232, 0, 0.03], [0.418, 0.27, 0.19, 0, 0.03]]
  return [
    solid(look.jersey, cut, rows, 0.026, [0.012, 0.012]),
    band(shade(look.jersey, 0.82), cut, rows, 0.008, 0.07, 0.004, 0.026),
    // Collar, neck and the trim over both shoulders.
    solid(shade(look.skin, 0.84), cut, [[0.38, 0.13, 0.125, 0, 0.035], [0.48, 0.13, 0.125, 0, 0.04]], 0.02, [0, 0]),
    solid(look.trim, cut, [[0.392, 0.215, 0.19, 0, 0.03], [0.44, 0.185, 0.17, 0, 0.033]], 0.024, [0.008, 0.01]),
    ...both((side) => [block(look.trim, cut, [side * 0.193, 0.3, 0.05], [0.028, 0.16, 0.15], 0.01)]),
    ...(racingKit ? raceJerseyMark(look.number) : [
      block(look.trim, cut, [0, 0.24, -0.09], [0.284, 0.254, 0.02], 0.008),
      block('#fbfaf4', cut, [0, 0.24, -0.097], [0.258, 0.228, 0.022], 0.008),
      ...glyphPieces(DIGITS[look.number], -0.11, 0, 0.012, look.ink),
    ]),
  ]
}

function raceJerseyMark(number: RacerLook['number']): Piece[] {
  const mark = (x: number, y: number, width: number, height: number, roll = 0, color = '#e2e7ea') =>
    block(color, cut, [x, y, -0.087], [width, height, 0.012], 0.005, [0, 0, roll])
  switch (number) {
    case '1': return both(side => [mark(side * 0.065, 0.31, 0.15, 0.05, side * 0.52)])
    case '2': return [mark(0, 0.31, 0.29, 0.058)]
    case '3': return both(side => [mark(side * 0.13, 0.32, 0.064, 0.085)])
    case '4': return [mark(0, 0.31, 0.32, 0.11, 0, '#29313b')]
    case '5': return [mark(0, 0.23, 0.32, 0.074, 0.57)]
    case '6': return [mark(0, 0.22, 0.092, 0.29)]
  }
}

const helmetCrowns = [
  [0.87, 0.375, 0.34, 0.032], [0.84, 0.40, 0.35, 0.025],
  [0.94, 0.36, 0.33, 0.025], [0.92, 0.43, 0.37, 0.027],
  [0.87, 0.36, 0.44, -0.052], [0.84, 0.41, 0.38, 0.005],
] as const

function helmetPieces(look: RacerLook, accent: string): Piece[] {
  const [top, width, depth, rear] = helmetCrowns[Number(look.number) - 1]
  const rows: Row[] = [
    [0.695, width * 0.90, depth * 0.91, 0, 0.035],
    [0.754, width, depth, 0, rear + 0.018],
    [top, look.number === '4' ? 0.065 : width * 0.7, depth * 0.68, 0, rear + 0.02],
  ]
  const bandZ = rear + 0.018 - depth / 2
  const mark = (x: number, width: number, height: number, angle = 0) =>
    block(accent, cut, [x, 0.754, bandZ], [width, height, 0.022], 0.008, [0, 0, angle])
  const markings = [
    [mark(0, 0.062, 0.096)],
    [mark(-0.085, 0.145, 0.076)],
    [mark(-0.08, 0.052, 0.092), mark(0.08, 0.052, 0.092)],
    [],
    [mark(0, 0.22, 0.058, 0.58)],
    [mark(0, 0.26, 0.046)],
  ]
  return [
    solid(look.jersey, cut, rows, 0.04, [0.01, 0.036]),
    ...markings[Number(look.number) - 1],
  ]
}

const tireMarks = [[0.40], [0.72, 0.72], [0.33, 0.33], [Math.PI], [0.26, 0.26], [0.22, 0.22, 0.22]]

export function buildRacerTireMarks(scene: Scene, look: RacerLook, material: StandardMaterial): Mesh {
  const arcs = tireMarks[Number(look.number) - 1]
  const pieces: Piece[] = []
  for (let i = 0; i < arcs.length; i++) {
    const length = arcs[i]
    const center = i * Math.PI * 2 / arcs.length
    const steps = Math.ceil(length / 0.19)
    const rows: [number, number, number, number, number][] = []
    for (let step = 0; step <= steps; step++) {
      const a = center + length * (step / steps - 0.5)
      rows.push([0.028, Math.cos(a) * 0.313, Math.sin(a) * 0.313, 0.006, 0.013])
    }
    pieces.push(tuft(shade(look.jersey, 0.75), cut, rows))
  }
  return buildBakedMesh(scene, `racer tire paint ${look.number}`, pieces, material)
}

export function racerHeadPieces(look: RacerLook): Piece[] {
  const { skin, hairColor: hair } = look, dark = shade(hair, 0.85), light = shade(hair, 1.14), front = 0.187
  const mark = (hex: string, x: number, y: number, w: number, h: number, lift: number, round = 0.45, roll = 0) => tile(hex, [x, y, front + lift], w, h, round, { back: true, roll })
  const pieces: Piece[] = [
    solid(skin, cut, [[0.443, 0.272, 0.248, 0, 0.055], [0.52, 0.302, 0.272, 0, 0.05], [0.74, 0.302, 0.272, 0, 0.05]], 0.028, [0.026, 0.02]),
    // Nose and smile.
    block(shade(skin, 0.86), cut, [0, 0.558, front + 0.008], [0.036, 0.034, 0.028], 0.008),
    tuft('#9d534d', cut, [[-0.042, 0.516, front + 0.001, 0.014, 0.012], [-0.02, 0.503, front + 0.001, 0.014, 0.012], [0.02, 0.503, front + 0.001, 0.014, 0.012], [0.042, 0.516, front + 0.001, 0.014, 0.012]]),
    ...both((side) => [
      block(skin, cut, [side * 0.161, 0.58, 0.045], [0.034, 0.08, 0.062], 0.01),
      block(shade(skin, 0.86), cut, [side * 0.178, 0.58, 0.045], [0.006, 0.046, 0.034], 0.003),
      // Whites, coloured eyes, two glints, brows and rosy cheeks.
      mark('#fff8ef', side * 0.075, 0.605, 0.058, 0.064, 0.001), mark(look.eyeColor, side * 0.072, 0.603, 0.04, 0.054, 0.004),
      mark('#ffffff', side * 0.072 - 0.008, 0.618, 0.015, 0.017, 0.0065), mark('#ffffff', side * 0.072 + 0.009, 0.59, 0.008, 0.009, 0.0065),
      block(hair, cut, [side * 0.076, 0.655, front + 0.002], [0.068, 0.018, 0.016], 0.005, [0, 0, side * -0.08]),
      mark('#e48d88', side * 0.108, 0.545, 0.044, 0.024, 0.0005),
    ]),
  ]

  // Hair in one mass, seen from both the chase view and the front flyover.
  if (look.hairStyle !== 'bald') {
    const low = look.hairStyle === 'long' ? 0.385 : look.hairStyle === 'bob' ? 0.475 : 0.545
    const fore = look.hairStyle === 'long' || look.hairStyle === 'bob' ? 0.1 : 0.075, side = look.hairStyle === 'long' || look.hairStyle === 'bob' ? low + 0.02 : 0.61
    pieces.push(
      across(dark, cut, [[0.13, 0.72], [-0.098, 0.72], [-0.112, low + 0.03], [-0.09, low], [-0.02, low], [0.0, side], [fore, side], [0.13, 0.67]], 0.336, 0.024, 0.012, [0, 0.68]),
      solid(hair, cut, [[0.695, 0.342, 0.31, 0, 0.042], [0.75, 0.342, 0.31, 0, 0.042], [0.785, 0.318, 0.286, 0, 0.04]], 0.028, [0.008, 0.024]),
      ...([[-0.115, 0.095, hair], [-0.03, 0.09, light], [0.055, 0.09, hair], [0.13, 0.07, hair]] as const).map(([x, w, hex]) =>
        tuft(hex, cut, [[x - 0.012, 0.742, 0.176, w, 0.036], [x, 0.7, 0.2, w, 0.034], [x + 0.016, 0.672, 0.196, w * 0.72, 0.018]])),
    )
    if (look.hairStyle === 'spiky') pieces.push(...([[-0.09, 0.05, 1], [0.0, 0.07, 1], [0.09, 0.05, 1], [-0.05, -0.05, 0], [0.055, -0.05, 0]] as const).map(([x, z, lit]) =>
      tuft(lit ? hair : dark, cut, [[x, 0.77, z, 0.075, 0.075], [x * 1.12, 0.81, z - 0.006, 0.055, 0.055], [x * 1.28, 0.85, z - 0.016, 0.018, 0.018]])))
  }

  if (look.glasses === 'round') pieces.push(
    // A square frame round each eye, so the eyes stay in sight.
    ...both((side) => [
      ...both((k) => [block('#3a424c', cut, [side * 0.075, 0.605 + k * 0.042, front + 0.014], [0.092, 0.01, 0.014], 0.004), block('#3a424c', cut, [side * 0.075 + k * 0.041, 0.605, front + 0.014], [0.01, 0.092, 0.014], 0.004)]),
      block('#3a424c', cut, [side * 0.158, 0.612, 0.13], [0.01, 0.014, 0.13], 0.004),
    ]),
    block('#3a424c', cut, [0, 0.612, front + 0.014], [0.066, 0.013, 0.013], 0.004),
  )
  else if (look.glasses === 'sunglasses') pieces.push(
    ...both((side) => [
      block('#151b24', cut, [side * 0.076, 0.606, front + 0.013], [0.1, 0.066, 0.018], 0.007),
      tile('#5b6b80', [side * 0.076 - 0.018, 0.62, front + 0.0235], 0.03, 0.012, 0.6, { back: true, roll: 0.5, thick: 0.004 }),
      block('#151b24', cut, [side * 0.158, 0.618, 0.13], [0.01, 0.018, 0.13], 0.004),
    ]),
    block('#151b24', cut, [0, 0.62, front + 0.013], [0.07, 0.018, 0.016], 0.005),
  )

  if (look.moustache) pieces.push(...both((side) => [tuft(hair, cut, [[side * 0.004, 0.534, front + 0.012, 0.032, 0.022], [side * 0.045, 0.528, front + 0.01, 0.03, 0.022], [side * 0.078, 0.514, front + 0.004, 0.014, 0.014]])]))
  if (look.beard) pieces.push(solid(hair, cut, [[0.425, 0.12, 0.05, 0, 0.18], [0.47, 0.2, 0.07, 0, 0.17], [0.495, 0.22, 0.06, 0, 0.165]], 0.014, [0.012, 0.01]))
  if (look.earrings) pieces.push(...both((side) => [block('#fff4d2', cut, [side * 0.172, 0.527, 0.05], [0.03, 0.032, 0.03], 0.01)]))
  return pieces
}

export function racerLegPieces(look: RacerLook, kneeling = false): Piece[] {
  if (kneeling) return both(side => {
    const x = side * 0.10
    return [
      tuft(look.pantsColor, cut, [[x, 0.51, -0.04, 0.14, 0.13], [x, 0.49, 0.18, 0.136, 0.125], [x, 0.425, 0.32, 0.12, 0.12], [x, 0.413, 0.21, 0.105, 0.092], [x, 0.411, 0.05, 0.09, 0.08]]),
      block(look.shoeColor, cut, [x, 0.415, -0.015], [0.101, 0.084, 0.14], 0.018),
    ]
  })
  return both((side) => {
    const x = side * 0.105, shoe = (hex: string, low: number, high: number, grow: number) => solid(hex, cut, [[low, 0.122 + grow, 0.212 + grow, x, 0.36], [high, 0.118 + grow, 0.196 + grow, x, 0.352]], 0.02, [0.005, grow ? 0.004 : 0.016])
    return [
      // One trouser leg over the seat's edge and down to a turned-up hem.
      tuft(look.pantsColor, cut, [[x, 0.56, 0.02, 0.138, 0.118], [x, 0.562, 0.24, 0.136, 0.118], [x, 0.53, 0.315, 0.128, 0.124], [x, 0.44, 0.326, 0.12, 0.122], [x, 0.29, 0.325, 0.118, 0.12]]),
      solid(shade(look.pantsColor, 0.82), cut, [[0.275, 0.13, 0.132, x, 0.325], [0.312, 0.129, 0.131, x, 0.325]], 0.02, [0.004, 0.004]),
      shoe(look.shoeColor, 0.2, 0.284, 0), shoe('#f7f5ee', 0.182, 0.21, 0.01),
    ]
  })
}

/** An arm in three parts, hung from the shoulder, the elbow and the wrist. `side` is where the body is not. */
export const racerArm = {
  // The shoulder reaches into the jersey, so no gap shows between arm and body.
  sleeve: (side: number, jersey: string): Piece[] => [
    tuft(jersey, cut, [[-side * 0.062, 0.064, 0, 0.15, 0.12], [-side * 0.04, 0.03, 0, 0.19, 0.138], [-side * 0.022, -0.06, 0, 0.174, 0.134], [0, -0.225, 0, 0.12, 0.126]]),
    tuft(shade(jersey, 0.82), cut, [[0, -0.2, 0, 0.127, 0.133], [0, -0.232, 0, 0.127, 0.133]]),
  ],
  forearm: (skin: string): Piece[] => [tuft(skin, cut, [[0, 0.03, 0, 0.092, 0.096], [0, -0.06, 0, 0.09, 0.094], [0, -0.195, 0, 0.08, 0.084]])],
  glove: (side: number, palm = '#253447'): Piece[] => [
    tuft('#1b2735', cut, [[0, -0.16, 0, 0.096, 0.1], [0, -0.186, 0, 0.096, 0.1]]),
    tuft(palm, cut, [[0, -0.18, 0, 0.088, 0.094], [0, -0.21, 0.002, 0.1, 0.104], [0, -0.28, 0.01, 0.092, 0.09]]),
    block(palm, cut, [-side * 0.05, -0.225, 0.03], [0.032, 0.056, 0.036], 0.008, [-0.4, 0, 0]),
  ],
}

export function buildRacerCharacterMeshes(
  scene: Scene,
  id: string,
  look: RacerLook,
  sharedMat: StandardMaterial,
  racingKit = false,
  accent = look.trim,
): { torsoMesh: Mesh; headMesh: Mesh; legsMesh: Mesh } {
  return {
    torsoMesh: buildBakedMesh(scene, `racer_${id}_torso`, racerTorsoPieces(look, racingKit), sharedMat),
    headMesh: buildBakedMesh(scene, `racer_${id}_head`, racingKit ? [...racerHeadPieces(look), ...helmetPieces(look, accent)] : racerHeadPieces(look), sharedMat),
    legsMesh: buildBakedMesh(scene, `racer_${id}_legs`, racerLegPieces(look, true), sharedMat),
  }
}

export function buildRacerNumberMesh(
  scene: Scene,
  id: string,
  number: RacerLook['number'],
  plateMaterial: StandardMaterial,
  digitMaterial: StandardMaterial,
): Mesh {
  const plate = buildBakedMesh(scene, `racer_${id}_plate`, [
    block('#ffffff', cut, [0, 0.24, -0.104], [0.284, 0.254, 0.024], 0.012),
  ], plateMaterial)
  const border = [
    ...both(side => [
      block('#ffffff', cut, [side * 0.124, 0.24, -0.12], [0.012, 0.215, 0.008], 0.004),
      block('#ffffff', cut, [0, 0.24 + side * 0.106, -0.12], [0.245, 0.012, 0.008], 0.004),
    ]),
  ]
  const digits = buildBakedMesh(scene, `racer_${id}_number`,
    [...border, ...glyphPieces(DIGITS[number], -0.133, 0.002, 0.016, '#ffffff')], digitMaterial)
  digits.parent = plate
  return plate
}

// Time Trial ghost identifier: a luminous "G" badge on the ghost's back, so
// the translucent replay reads apart from every racer number at a glance.
export function buildGhostIdentifierMesh(scene: Scene, id: string, material: StandardMaterial): Mesh {
  return buildGlyphMesh(scene, `racer_${id}_ghost_id`, DIGITS.G, material)
}

function buildGlyphMesh(scene: Scene, name: string, glyph: readonly string[], material: StandardMaterial): Mesh {
  return buildBakedMesh(scene, name, glyphPieces(glyph, -0.119, 0.002, 0.016, '#ffffff'), material)
}
