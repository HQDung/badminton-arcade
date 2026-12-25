// The people of the club and the city, in one build: a real head, hair, limbs, hands and shoes.
// Every body stands on y = 0, faces +z and is about 1.75 m tall. Pure numbers.
import { across, band, block, cuts, rowAt, solid, tile, tuft, type Cut, type Row } from './blockShapes.ts'
import { placed, type Shape } from './roundShapes.ts'
import { loftData } from './squareShapes.ts'

export type Piece = { hex: string; shape: Shape }
export type HairStyle = 'short' | 'bob' | 'bun' | 'long' | 'thin'
export type PersonLook = {
  shirt: string; pants: string; skin?: string; hair?: string; shoes?: string; style?: HairStyle
  /** Fewer corners, for crowds seen from afar. */ far?: boolean
}
const ink = '#1f2030'
const both = (make: (side: 1 | -1) => Piece[]) => [...make(-1), ...make(1)]

/** Darkens or lightens a colour a little, for a hem, a lip or a sole. */
export function shade(hex: string, by: number) {
  const n = parseInt(hex.slice(1), 16)
  return '#' + [16, 8, 0].map((s) => Math.max(0, Math.min(255, Math.round(((n >> s) & 255) * by))).toString(16).padStart(2, '0')).join('')
}

const near = cuts.block, few: Cut = { ...near, turns: 1 }
const cutOf = (far?: boolean) => far ? few : near
/** The shared cuts face -z; people face +z. */
const turned = (pieces: readonly Piece[]): Piece[] => pieces.map(({ hex, shape }) => ({ hex, shape: placed(shape, 0, 0, 0, [0, Math.PI, 0]) }))
const skull: readonly Row[] = [[-0.215, 0.42, 0.395], [-0.08, 0.46, 0.43], [0.2, 0.46, 0.43]]
/** Where an eye sits on the head, for glasses. */
export const eyeSpot = { x: 0.098, y: 0.004, z: 0.222 }

/** A head round (0, 0, 0): its middle. A square block 0.46 wide, 0.5 tall with the hair. */
export function headPieces({ skin = '#e8b98f', hair = '#3a2a22', style = 'short', far }: Partial<PersonLook>): Piece[] {
  const cut = cutOf(far), light = hair, face = (y: number) => -rowAt(skull, y)[2] / 2
  const mark = (hex: string, x: number, y: number, w: number, h: number, lift = 0.003, roll = 0): Piece => tile(hex, [x, y, face(y) - lift], w, h, 0.5, { roll })
  const pieces: Piece[] = [solid(skin, cut, skull, cut.head, [0.045, 0.03])]
  // It has the round corners of the hair under it, so the two run into each other at the back and the sides.
  const crown = (w: number, back = 0.236, low = 0.095) => solid(hair, cut, [[low, w, back + 0.234, 0, back / 2 - 0.117], [0.2, w, back + 0.234, 0, back / 2 - 0.117], [0.284, w - 0.03, back + 0.2, 0, back / 2 - 0.117]], 0.03, [0.003, 0.045])
  /** The side view of the hair under the crown, drawn across the whole head. */
  const mass = (points: readonly (readonly [number, number])[], w: number) => across(hair, cut, points, w, 0.04, 0.016, [0.13, 0.05])
  if (style === 'thin') pieces.push(across(hair, cut, [[0.0, 0.1], [0.232, 0.1], [0.232, -0.14], [0.13, -0.14], [0.06, -0.02], [0.0, 0.0]], 0.494, 0.035, 0.016, [0.14, 0.02]))
  else if (style === 'bob' || style === 'long') {
    const low = style === 'bob' ? -0.235 : -0.42
    pieces.push(mass(style === 'bob' ? [[-0.09, 0.2], [0.24, 0.2], [0.25, -0.17], [0.2, low], [0.02, low], [-0.09, -0.21], [-0.12, -0.03]] : [[-0.09, 0.2], [0.24, 0.2], [0.265, -0.2], [0.24, low], [0.1, low], [0.05, -0.2], [-0.02, -0.12], [-0.12, -0.03]], 0.524), crown(0.524, 0.24))
  } else pieces.push(mass([[-0.09, 0.125], [0.236, 0.125], [0.236, -0.15], [0.205, -0.2], [0.09, -0.2], [0.045, -0.06], [-0.06, -0.012]], 0.496), crown(0.496))
  if (style === 'bun') pieces.push(block(hair, cut, [0, 0.335, 0.075], [0.2, 0.15, 0.19], 0.032), ...(far ? [] : [block(shade(hair, 0.8), cut, [0, 0.283, 0.075], [0.15, 0.03, 0.14], 0.01)]))
  // The fringe: broad straight locks, or a few swept to one side.
  if (style !== 'thin' && !far) pieces.push(...(style === 'bob' || style === 'long'
    ? [-0.165, -0.06, 0.05, 0.16].map((x, i) => tuft(i === 1 ? light : hair, cut, [[x, 0.2, -0.205, 0.115, 0.05], [x, 0.13, -0.238, 0.12, 0.05], [x - 0.012, 0.088 - i % 2 * 0.012, -0.234, 0.1, 0.03]]))
    : [[0.16, 0.13, hair], [0.05, 0.13, light], [-0.07, 0.13, hair], [-0.17, 0.1, hair]].map(([x, w, hex]) => tuft(hex as string, cut, [[+x + 0.03, 0.22, -0.2, +w, 0.05], [+x, 0.14, -0.236, +w, 0.05], [+x - 0.04, 0.092, -0.232, +w * 0.7, 0.028]]))))
  // Far off a face is two eyes; near by it is the whole of it.
  pieces.push(...both((side) => [mark('#1f2030', side * eyeSpot.x, eyeSpot.y, 0.056, 0.086)]))
  if (far) return turned(pieces)
  return turned([...pieces,
    ...both((side) => [
      mark('#ffffff', side * eyeSpot.x + 0.011, 0.025, 0.02, 0.026, 0.0065), mark('#ffffff', side * eyeSpot.x - 0.011, -0.02, 0.011, 0.013, 0.0065),
      mark('#ef8576', side * 0.155, -0.066, 0.056, 0.03, 0.0015), mark(shade(hair, 0.95), side * 0.1, 0.07, 0.07, 0.018, 0.003, side * -0.06),
      ...(style === 'bob' || style === 'long' ? [] : [block(skin, cut, [side * 0.244, -0.035, 0], [0.035, 0.085, 0.07], 0.01), block(shade(skin, 0.88), cut, [side * 0.261, -0.035, -0.004], [0.008, 0.048, 0.036], 0.003)]),
    ]),
    block(shade(skin, 0.9), cut, [0, -0.036, face(-0.036) - 0.006], [0.034, 0.03, 0.026], 0.007),
    { hex: shade(skin, 0.46), shape: loftData([[-0.042, -0.085, face(-0.085) - 0.002, 0.0068], [-0.021, -0.102, face(-0.102) - 0.002, 0.0068], [0.021, -0.102, face(-0.102) - 0.002, 0.0068], [0.042, -0.085, face(-0.085) - 0.002, 0.0068]], { smooth: 6, ends: 0.6 }) },
  ])
}

type Spot = readonly [x: number, y: number, z: number]
/** One arm from its shoulder at (0, 0, 0), hanging down. `out` leans it away from the body, `bend` lifts the forearm. */
export function armPieces({ shirt, skin = '#e8b98f', far }: PersonLook, side: 1 | -1, out = 0.13, bend = 0.12, longSleeve = false): Piece[] {
  const cut = cutOf(far), elbow: Spot = [side * Math.sin(out) * 0.27, -Math.cos(out) * 0.27, 0]
  const hand: Spot = [elbow[0] + side * 0.02, elbow[1] - Math.cos(bend) * 0.24, Math.sin(bend) * 0.24]
  /** 0 is the shoulder, 1 the elbow, 2 the wrist; before 0 it runs into the shirt. */
  const at = (t: number): Spot => t < 0 ? [side * t * 0.42, elbow[1] * t, 0] : t < 1 ? [elbow[0] * t, elbow[1] * t, 0] : [elbow[0] + (hand[0] - elbow[0]) * (t - 1), elbow[1] + (hand[1] - elbow[1]) * (t - 1), hand[2] * (t - 1)]
  const limb = (hex: string, rows: readonly (readonly [t: number, w: number, d: number])[]) => tuft(hex, cut, rows.map(([t, w, d]) => [...at(t), w, d] as const))
  const end = longSleeve ? 1.85 : 0.74
  return [
    limb(skin, [[0.4, 0.104, 0.108], [1, 0.11, 0.114], [1.8, 0.112, 0.116], [1.9, 0.124, 0.13], [2.3, 0.118, 0.124]]),
    limb(shirt, longSleeve ? [[-0.2, 0.1, 0.12], [0.02, 0.134, 0.15], [0.24, 0.15, 0.16], [1, 0.146, 0.152], [end, 0.14, 0.146]] : [[-0.2, 0.1, 0.12], [0.02, 0.134, 0.15], [0.24, 0.15, 0.16], [end, 0.152, 0.16]]),
    ...(far ? [] : [limb(shade(shirt, 0.82), [[end - 0.1, 0.158, 0.166], [end + 0.03, 0.158, 0.166]]), block(skin, cut, [at(2.05)[0] - side * 0.052, at(2.05)[1], at(2.05)[2] + 0.045], [0.034, 0.066, 0.04], 0.008, [-0.4, 0, 0])]),
  ]
}

/** Legs from the hip to the shoes. `sit` lays the thighs forward, as on a chair with its seat at the hip. */
export function legPieces({ pants, shoes = '#3c4148', far }: PersonLook, sit = false, wide = 0.095): Piece[] {
  const cut = cutOf(far)
  return both((side) => {
    const x = side * wide, foot = sit ? 0.44 : 0, y = sit ? 0.33 : 0, sole = (hex: string, low: number, high: number, grow: number, slope = 0) => ({ hex, shape: placed(solid(hex, cut, [[low, 0.172 + grow, 0.29 + grow, 0, -0.045], [high, 0.172 + grow - slope * 0.4, 0.29 + grow - slope, 0, -0.045 + slope / 2]], 0.024, [0.006, 0.016]).shape, x * 1.06, y, foot, [0, Math.PI, 0]) })
    // Trousers fall straight to a turned-up hem over the shoe.
    const cloth = sit ? tuft(pants, cut, [[x * 0.9, 0.8, -0.05, 0.176, 0.19], [x, 0.795, 0.2, 0.172, 0.184], [x, 0.77, 0.38, 0.168, 0.18], [x, 0.68, 0.45, 0.168, 0.18], [x, 0.43, 0.44, 0.168, 0.18]])
      : solid(pants, cut, [[0.1, 0.166, 0.182, x * 1.04], [0.45, 0.168, 0.192, x], [0.82, 0.186, 0.226, x * 0.95]], 0.026, [0.006, 0.02])
    return [cloth, sole(shoes, 0.03, 0.118, 0, 0.035), ...(far ? [] : [sole('#efe6d6', 0, 0.042, 0.012),
      { hex: shade(pants, 0.82), shape: placed(solid(pants, cut, [[0, 0.175, 0.192], [0.05, 0.174, 0.191]], 0.028, [0.004, 0.004]).shape, x * 1.04, y + 0.1, foot) }])]
  })
}

/** A shirt from the hips to the neck. */
export function torsoPieces({ shirt, skin = '#e8b98f', far }: PersonLook, stoop = 0): Piece[] {
  const cut = cutOf(far), rows: readonly Row[] = [[0.735, 0.42, 0.285, 0, 0], [1.0, 0.396, 0.268, 0, stoop * 0.3], [1.17, 0.38, 0.252, 0, stoop * 0.8], [1.243, 0.25, 0.19, 0, stoop]]
  return [
    solid(shirt, cut, rows, cut.body, [0.012, 0.012]), solid(skin, cut, [[1.2, 0.17, 0.15, 0, stoop], [1.36, 0.16, 0.145, 0, stoop]], cut.limb, [0, 0]),
    ...(far ? [] : [solid(shade(shirt, 0.82), cut, [[1.224, 0.225, 0.19, 0, stoop], [1.256, 0.195, 0.175, 0, stoop]], cut.limb, [0.008, 0.008]), band(shade(shirt, 0.82), cut, rows, 0.733, 0.776, 0.005, cut.body)]),
  ]
}

export const headHeight = 1.49
export const shoulder = { x: 0.19, y: 1.165 }
export const movedPieces = (pieces: readonly Piece[], x: number, y: number, z: number, turn?: readonly [number, number, number]): Piece[] =>
  pieces.map(({ hex, shape }) => ({ hex, shape: placed(shape, x, y, z, turn) }))

/** A whole person standing (or sitting) with the arms down. */
export function personPieces(look: PersonLook, { sit = false, bend = 0.16 } = {}): Piece[] {
  return [
    ...legPieces(look, sit),
    ...torsoPieces(look),
    ...both((side) => movedPieces(armPieces(look, side, 0.15, bend), side * shoulder.x, shoulder.y, 0)),
    ...movedPieces(headPieces(look), 0, headHeight, 0),
  ]
}

/** Someone in a stand, seen from afar: seated on y = 0, facing +z, a few hundred corners at most. */
export function fanPieces({ shirt, pants = '#4a5260', skin = '#dfb28c', hair = '#3a2a22' }: Partial<PersonLook> & { shirt: string }) {
  return {
    head: [
      solid(skin, few, [[-0.17, 0.34, 0.32], [0.14, 0.37, 0.35]], 0.035, [0.03, 0.03]),
      solid(hair, few, [[0.045, 0.405, 0.385, 0, -0.006], [0.215, 0.38, 0.36, 0, -0.006]], 0.035, [0.012, 0.035]),
      ...both((side) => [{ hex: ink, shape: placed(tile(ink, [side * -0.078, -0.03, -0.178], 0.046, 0.07, 0.3).shape, 0, 0, 0, [0, Math.PI, 0]) }]),
    ],
    body: [
      solid(shirt, few, [[0, 0.37, 0.25], [0.3, 0.36, 0.24], [0.46, 0.34, 0.22], [0.52, 0.2, 0.16]], 0.03, [0.01, 0.01]),
      ...both((side) => [tuft(pants, few, [[side * 0.085, 0.05, 0.02, 0.155, 0.16], [side * 0.095, 0.05, 0.33, 0.15, 0.155], [side * 0.098, -0.02, 0.39, 0.145, 0.15], [side * 0.098, -0.26, 0.39, 0.14, 0.145]])]),
    ],
    arm: (side: 1 | -1): Piece[] => [
      tuft(shirt, few, [[0, 0.03, 0, 0.12, 0.13], [side * 0.05, -0.2, 0.04, 0.128, 0.13]]),
      tuft(skin, few, [[side * 0.05, -0.16, 0.03, 0.094, 0.096], [side * 0.04, -0.25, 0.1, 0.092, 0.094], [side * 0.01, -0.28, 0.27, 0.1, 0.1]]),
    ],
  }
}

const styles: HairStyle[] = ['short', 'bob', 'short', 'bun', 'long']
/** Everyone keeps the same hair on every visit. */
export const hairStyleAt = (x: number, z: number) => styles[Math.abs(Math.round(x * 7.3 + z * 13.1)) % styles.length]
